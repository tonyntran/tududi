'use strict';

const { safeCreateTable, safeAddIndex } = require('../utils/migration-utils');

module.exports = {
    async up(queryInterface, Sequelize) {
        await safeCreateTable(queryInterface, 'ideas', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            uid: {
                type: Sequelize.STRING,
                allowNull: false,
                unique: true,
            },
            title: { type: Sequelize.TEXT, allowNull: false },
            details: { type: Sequelize.TEXT, allowNull: true },
            status: {
                type: Sequelize.STRING,
                allowNull: false,
                defaultValue: 'new',
            },
            converted_type: { type: Sequelize.STRING, allowNull: true },
            converted_uid: { type: Sequelize.STRING, allowNull: true },
            user_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false },
        });

        await safeAddIndex(queryInterface, 'ideas', ['user_id']);
    },

    async down(queryInterface) {
        await queryInterface.dropTable('ideas');
    },
};
