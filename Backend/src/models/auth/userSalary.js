const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const { statusField } = require('../common/statusField');

const UserSalary = sequelize.define('user_salary', {
    salary_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    salary_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    employee_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    employee_name: {
        type: DataTypes.STRING(150),
        allowNull: false
    },
    salary_type: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: 'Month wise'
    },
    advance_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    place: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    wages: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    over_time: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    salary: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    sub_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },
    ...statusField()
}, {
    tableName: 'user_salary'
});

module.exports = UserSalary;
