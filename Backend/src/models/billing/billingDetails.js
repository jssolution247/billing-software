const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const { statusField } = require('../common/statusField');

const BillingDetails = sequelize.define('billing_details', {
    bill_detail_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    bill_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    item_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    quantity: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    unit_price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    net_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    cgst_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    sgst_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    total_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true
    },
    weight_kg: {
  type: DataTypes.DECIMAL(12, 3),
  allowNull: false,
  defaultValue: 0,
},
    uom: {
        type: DataTypes.STRING(20),
        allowNull: true
    },
    ...statusField()
}, {
    tableName: 'billing_details'
});

module.exports = BillingDetails;
