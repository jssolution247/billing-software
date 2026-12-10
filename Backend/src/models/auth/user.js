const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const { statusField } = require('../common/statusField');

const User = sequelize.define('users', {
    user_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    title: {
        type: DataTypes.STRING(10),
        allowNull: true
    },
    username: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    email: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    date_of_birth: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    mobile_number: {
        type: DataTypes.STRING(20),
        allowNull: true
    },
    blood_group: {
        type: DataTypes.STRING(10),
        allowNull: true
    },
    licence: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    id_proof: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    salary: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    password_hash: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    role_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    ...statusField()
}, {
    tableName: 'users'
});

module.exports = User;
