'use strict';

const _ = require('lodash');
const ideasRepository = require('./repository');
const { PUBLIC_ATTRIBUTES } = require('./repository');
const {
    validateUid,
    validateTitle,
    validateDetails,
    validateStatus,
    validateConversionType,
} = require('./validation');
const projectsRepository = require('../projects/repository');
const projectsService = require('../projects/service');
const taskRepository = require('../tasks/repository');
const { buildTaskAttributes } = require('../tasks/core/builders');
const { destroyTaskRows } = require('../tasks/operations/deletion');
const entitlements = require('../../services/entitlementsService');
const { assertCan } = require('../../services/rolesService');
const { getSafeTimezone } = require('../../utils/timezone-utils');
const { ConflictError, NotFoundError } = require('../../shared/errors');

// The longest name the Project model accepts
const PROJECT_NAME_MAX_LENGTH = 150;

const serialize = (idea) => _.pick(idea, PUBLIC_ATTRIBUTES);

// A title too long for a project name is cut there and kept whole in the
// description, so nothing that was typed is lost.
function projectFields({ title, details }) {
    if (title.length <= PROJECT_NAME_MAX_LENGTH) {
        return { name: title, description: details };
    }
    return {
        name: `${title.slice(0, PROJECT_NAME_MAX_LENGTH - 3).trim()}...`,
        description: [title, details].filter(Boolean).join('\n\n'),
    };
}

async function createProject(userId, idea, timezone, transaction) {
    await assertCan(userId, 'create_projects');
    return projectsService.create(
        userId,
        { ...projectFields(idea), status: 'planned' },
        timezone,
        { transaction }
    );
}

async function createTask(userId, idea, timezone, transaction) {
    await entitlements.assertCanCreate(userId, 'task');
    return taskRepository.create(
        buildTaskAttributes(
            { name: idea.title, note: idea.details },
            userId,
            getSafeTimezone(timezone)
        ),
        { transaction }
    );
}

class IdeasService {
    async getAll(userId) {
        return ideasRepository.findAllOnBoard(userId);
    }

    async findOnBoard(userId, uid) {
        validateUid(uid);
        const idea = await ideasRepository.findOnBoard(userId, uid);
        if (!idea) throw new NotFoundError('Idea not found.');
        return idea;
    }

    async create(userId, { title, details } = {}) {
        const idea = await ideasRepository.create({
            user_id: userId,
            title: validateTitle(title),
            details: validateDetails(details),
        });
        return serialize(idea);
    }

    async update(userId, uid, { title, details, status } = {}) {
        const idea = await this.findOnBoard(userId, uid);
        const updates = {};
        if (title !== undefined) updates.title = validateTitle(title);
        if (details !== undefined) updates.details = validateDetails(details);
        if (status !== undefined) updates.status = validateStatus(status);
        await ideasRepository.update(idea, updates);
        return serialize(idea);
    }

    async delete(userId, uid) {
        await ideasRepository.destroy(await this.findOnBoard(userId, uid));
    }

    // Creating the project or task and taking the idea off the board commit
    // together or not at all.
    async convert(userId, uid, type, timezone) {
        validateUid(uid);
        validateConversionType(type);

        return ideasRepository.transaction(async (transaction) => {
            const idea = await ideasRepository.findForUpdate(
                userId,
                uid,
                transaction
            );
            if (!idea || idea.converted_type) {
                throw new NotFoundError('Idea not found.');
            }

            const build = type === 'project' ? createProject : createTask;
            const created = await build(userId, idea, timezone, transaction);
            await ideasRepository.update(
                idea,
                { converted_type: type, converted_uid: created.uid },
                { transaction }
            );
            return { type, uid: created.uid, name: created.name };
        });
    }

    // Removes the project or task again and puts the idea back in its
    // column. One that has been worked on since is left alone.
    async undoConversion(userId, uid) {
        validateUid(uid);

        return ideasRepository.transaction(async (transaction) => {
            const idea = await ideasRepository.findForUpdate(
                userId,
                uid,
                transaction
            );
            if (!idea) throw new NotFoundError('Idea not found.');
            if (!idea.converted_type) return serialize(idea);

            const type = idea.converted_type;
            const converted = await ideasRepository.findConverted(
                userId,
                idea,
                transaction
            );
            if (
                converted &&
                (await ideasRepository.isConvertedInUse(
                    type,
                    converted,
                    transaction
                ))
            ) {
                throw new ConflictError(
                    `The ${type} has changed since, so it was kept.`
                );
            }

            await ideasRepository.update(
                idea,
                { converted_type: null, converted_uid: null },
                { transaction }
            );
            if (converted && type === 'project') {
                await projectsRepository.deleteProjectContents(
                    converted,
                    userId,
                    transaction
                );
            } else if (converted) {
                await destroyTaskRows(converted, { transaction });
            }
            return serialize(idea);
        });
    }
}

module.exports = new IdeasService();
