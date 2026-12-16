const sequelize = require('../config/database');
const { Customer, CustomerContactDetails } = require('./customer');
const { ItemMaster, ItemMasterPrice } = require('./item');
const { Billing, BillingDetails } = require('./billing');
const { BillingPayment } = require('./payment');
const { Role, RolePermission } = require('./role');
const { User } = require('./auth');
const Employee = require('./auth/employee');
const UserSalary = require('./auth/userSalary');
const CompanyMaster = require('./companyMaster');
const { Expense, ExpenseCategory } = require('./expense');

Customer.hasOne(CustomerContactDetails, {
    foreignKey: 'customer_id',
    as: 'contact'
});
CustomerContactDetails.belongsTo(Customer, {
    foreignKey: 'customer_id',
    as: 'customer'
});

ItemMaster.hasMany(ItemMasterPrice, {
    foreignKey: 'item_id',
    as: 'tiers'
});
ItemMasterPrice.belongsTo(ItemMaster, {
    foreignKey: 'item_id',
    as: 'item'
});

Billing.belongsTo(Customer, {
    foreignKey: 'customer_id',
    as: 'customer'
});
Customer.hasMany(Billing, {
    foreignKey: 'customer_id',
    as: 'bills'
});

Billing.belongsTo(Customer, {
    foreignKey: 'from_customer_id',
    as: 'fromCustomer',
    constraints: false
});
Billing.belongsTo(Customer, {
    foreignKey: 'to_customer_id',
    as: 'toCustomer',
    constraints: false
});

Billing.hasMany(BillingDetails, {
    foreignKey: 'bill_id',
    as: 'details'
});
BillingDetails.belongsTo(Billing, {
    foreignKey: 'bill_id',
    as: 'bill'
});
BillingDetails.belongsTo(ItemMaster, {
    foreignKey: 'item_id',
    as: 'item'
});

Billing.hasMany(BillingPayment, {
    foreignKey: 'bill_id',
    as: 'payments'
});
BillingPayment.belongsTo(Billing, {
    foreignKey: 'bill_id',
    as: 'bill'
});

ExpenseCategory.hasMany(Expense, {
    foreignKey: 'category_id',
    as: 'expenses'
});

Expense.belongsTo(ExpenseCategory, {
    foreignKey: 'category_id',
    as: 'category'
});

Role.hasMany(User, {
    foreignKey: 'role_id',
    as: 'users'
});
User.belongsTo(Role, {
    foreignKey: 'role_id',
    as: 'role'
});

Role.hasMany(RolePermission, {
    foreignKey: 'role_id',
    as: 'permissions'
});
RolePermission.belongsTo(Role, {
    foreignKey: 'role_id',
    as: 'role'
});

User.hasMany(UserSalary, {
    foreignKey: 'user_id',
    as: 'salaries'
});
UserSalary.belongsTo(User, {
    foreignKey: 'user_id',
    as: 'employee'
});
Employee.hasMany(UserSalary, {
    foreignKey: 'employee_id',
    as: 'salaries'
});
UserSalary.belongsTo(Employee, {
    foreignKey: 'employee_id',
    as: 'employeeRecord'
});

module.exports = {
    sequelize,
    Customer,
    CustomerContactDetails,
    CompanyMaster,
    ItemMaster,
    ItemMasterPrice,
    Billing,
    BillingDetails,
    BillingPayment,
    Role,
    RolePermission,
    User,
    Employee,
    UserSalary,
    Expense,
    ExpenseCategory
};
