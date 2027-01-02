'use strict';

const { Idea } = require('../../models');
const { ValidationError } = require('../../shared/errors');
const { isValidUid } = require('../../utils/slug-utils');

const CONVERSION_TYPES = ['project', 'task'];

function validateUid(uid) {
    if (!isValidUid(uid)) {
        throw new ValidationError('Invalid UID');
    }
}

function validateTitle(title) {
    if (typeof title !== 'string' || !title.trim()) {
        throw new ValidationError('Idea title is required');
    }
    return title.trim();
}

function validateDetails(details) {
    if (details === undefined || details === null) return null;
    if (typeof details !== 'string') {
        throw new ValidationError('Details must be text');
    }
    return details.trim() || null;
}

function validateStatus(status) {
    if (!Idea.STATUSES.includes(status)) {
        throw new ValidationError(
            `Status must be one of: ${Idea.STATUSES.join(', ')}`
        );
    }
    return status;
}

function validateConversionType(type) {
    if (!CONVERSION_TYPES.includes(type)) {
        throw new ValidationError(
            `Type must be one of: ${CONVERSION_TYPES.join(', ')}`
        );
    }
    return type;
}

module.exports = {
    validateUid,
    validateTitle,
    validateDetails,
    validateStatus,
    validateConversionType,
};
