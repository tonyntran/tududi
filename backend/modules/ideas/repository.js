'use strict';

const BaseRepository = require('../../shared/database/BaseRepository');
const {
    Comment,
    Idea,
    Note,
    Project,
    ProjectAttachment,
    Task,
    TaskAttachment,
    sequelize,
} = require('../../models');

const PUBLIC_ATTRIBUTES = [
    'uid',
    'title',
    'details',
    'status',
    'created_at',
    'updated_at',
];

const CONVERTED_MODELS = { project: Project, task: Task };

class IdeasRepository extends BaseRepository {
    constructor() {
        super(Idea);
    }

    transaction(callback) {
        return sequelize.transaction(callback);
    }

    async findAllOnBoard(userId) {
        return this.model.findAll({
            where: { user_id: userId, converted_type: null },
            attributes: PUBLIC_ATTRIBUTES,
            order: [
                ['created_at', 'DESC'],
                ['id', 'DESC'],
            ],
        });
    }

    async findOnBoard(userId, uid) {
        return this.findOne({ uid, user_id: userId, converted_type: null });
    }

    // Locks the row until the transaction ends, so a second click waits and
    // then sees what the first one did.
    async findForUpdate(userId, uid, transaction) {
        return this.findOne(
            { uid, user_id: userId },
            { transaction, lock: transaction.LOCK.UPDATE }
        );
    }

    async findConverted(userId, idea, transaction) {
        return CONVERTED_MODELS[idea.converted_type].findOne({
            where: { uid: idea.converted_uid, user_id: userId },
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
    }

    // True once the project or task was edited or had anything added to it.
    async isConvertedInUse(type, row, transaction) {
        if (row.updated_at.getTime() !== row.created_at.getTime()) return true;
        const children =
            type === 'project'
                ? [
                      [Task, { project_id: row.id }],
                      [Note, { project_id: row.id }],
                      [ProjectAttachment, { project_id: row.id }],
                  ]
                : [
                      [Task, { parent_task_id: row.id }],
                      [TaskAttachment, { task_id: row.id }],
                      [Comment, { task_id: row.id }],
                  ];
        for (const [Model, where] of children) {
            if ((await Model.count({ where, transaction })) > 0) return true;
        }
        return false;
    }
}

module.exports = new IdeasRepository();
module.exports.PUBLIC_ATTRIBUTES = PUBLIC_ATTRIBUTES;
