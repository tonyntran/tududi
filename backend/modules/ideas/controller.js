'use strict';

const ideasService = require('./service');
const { getAuthenticatedUserId } = require('../../utils/request-utils');
const { UnauthorizedError } = require('../../shared/errors');

function requireUserId(req) {
    const userId = getAuthenticatedUserId(req);
    if (!userId) throw new UnauthorizedError('Authentication required');
    return userId;
}

const ideasController = {
    async list(req, res, next) {
        try {
            res.json({ ideas: await ideasService.getAll(requireUserId(req)) });
        } catch (error) {
            next(error);
        }
    },

    async create(req, res, next) {
        try {
            const idea = await ideasService.create(
                requireUserId(req),
                req.body
            );
            res.status(201).json(idea);
        } catch (error) {
            next(error);
        }
    },

    async update(req, res, next) {
        try {
            res.json(
                await ideasService.update(
                    requireUserId(req),
                    req.params.uid,
                    req.body
                )
            );
        } catch (error) {
            next(error);
        }
    },

    async delete(req, res, next) {
        try {
            await ideasService.delete(requireUserId(req), req.params.uid);
            res.json({ message: 'Idea successfully deleted' });
        } catch (error) {
            next(error);
        }
    },

    async convert(req, res, next) {
        try {
            const created = await ideasService.convert(
                requireUserId(req),
                req.params.uid,
                req.body?.type,
                req.currentUser?.timezone
            );
            res.status(201).json(created);
        } catch (error) {
            next(error);
        }
    },

    async undoConversion(req, res, next) {
        try {
            res.json(
                await ideasService.undoConversion(
                    requireUserId(req),
                    req.params.uid
                )
            );
        } catch (error) {
            next(error);
        }
    },
};

module.exports = ideasController;
