const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const { statusField } = require('../common/statusField');

const BillingPayment = sequelize.define('billing_payment', {
    payment_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    bill_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    amount_paid: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    payment_method: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    payment_date: {
        type: DataTypes.DATE,
        allowNull: true
    },
    transaction_reference: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    note: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    ...statusField()
}, {
    tableName: 'billing_payment'
});

module.exports = BillingPayment;
