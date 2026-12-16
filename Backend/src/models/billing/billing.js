const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const { statusField } = require('../common/statusField');

const Billing = sequelize.define('billing', {
    bill_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    customer_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    from_customer_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    to_customer_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    bill_date: {
        type: DataTypes.DATE,
        allowNull: true
    },
    sub_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    cgst_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    sgst_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    grand_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    bill_type: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    payment_status: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    local_loading_charges: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
    },
    discount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
    },
bill_number: {
    type: DataTypes.STRING(20),
    allowNull: true,
    unique: true,
},
invoice_number: {
    type: DataTypes.STRING(50),
    allowNull: true,
},
deleted_by: {
    type: DataTypes.INTEGER,
    allowNull: true
},
deleted_at: {
    type: DataTypes.DATE,
    allowNull: true
},
    ...statusField()
}, {
    tableName: 'billing'
});

module.exports = Billing;
