const { DataTypes } = require('sequelize');
const { uid } = require('../utils/uid');

const IDEA_STATUSES = ['new', 'exploring', 'parked'];

module.exports = (sequelize) => {
    const Idea = sequelize.define(
        'Idea',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            uid: {
                type: DataTypes.STRING,
                allowNull: false,
                unique: true,
                defaultValue: uid,
            },
            title: {
                type: DataTypes.TEXT,
                allowNull: false,
            },
            details: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            // The board column
            status: {
                type: DataTypes.STRING,
                allowNull: false,
                defaultValue: 'new',
                validate: {
                    isIn: [IDEA_STATUSES],
                },
            },
            // Set while the idea lives on as a project or task. It is off the
            // board then, and kept so the conversion can be undone.
            converted_type: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            converted_uid: {
                type: DataTypes.STRING,
                allowNull: true,
            },
            user_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
        },
        {
            tableName: 'ideas',
            indexes: [
                {
                    fields: ['user_id'],
                },
            ],
        }
    );

    Idea.STATUSES = IDEA_STATUSES;

    return Idea;
};
