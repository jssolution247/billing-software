const { DataTypes } = require('sequelize');

async function ensureBillingColumns(sequelize) {
    const queryInterface = sequelize.getQueryInterface();
    const table = await queryInterface.describeTable('billing');

    if (!table.local_loading_charges) {
        if (table.extra_charges) {
            await queryInterface.renameColumn('billing', 'extra_charges', 'local_loading_charges');
        } else {
            await queryInterface.addColumn('billing', 'local_loading_charges', {
                type: DataTypes.DECIMAL(10, 2),
                allowNull: false,
                defaultValue: 0,
            });
        }
    }

    if (!table.discount) {
        await queryInterface.addColumn('billing', 'discount', {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0,
        });
    }

    if (!table.from_customer_id) {
        await queryInterface.addColumn('billing', 'from_customer_id', {
            type: DataTypes.INTEGER,
            allowNull: true,
        });
    }

    if (!table.to_customer_id) {
        await queryInterface.addColumn('billing', 'to_customer_id', {
            type: DataTypes.INTEGER,
            allowNull: true,
        });
    }

    if (!table.invoice_number) {
        await queryInterface.addColumn('billing', 'invoice_number', {
            type: DataTypes.STRING(50),
            allowNull: true,
        });
    }

    const detailsTable = await queryInterface.describeTable('billing_details');
    if (!detailsTable.uom) {
        await queryInterface.addColumn('billing_details', 'uom', {
            type: DataTypes.STRING(20),
            allowNull: true,
        });
    }

    const paymentTable = await queryInterface.describeTable('billing_payment');
    if (!paymentTable.note) {
        await queryInterface.addColumn('billing_payment', 'note', {
            type: DataTypes.STRING(500),
            allowNull: true,
        });
    }

    const usersTable = await queryInterface.describeTable('users');
    const userColumns = [
        ['title', { type: DataTypes.STRING(10), allowNull: true }],
        ['date_of_birth', { type: DataTypes.DATEONLY, allowNull: true }],
        ['mobile_number', { type: DataTypes.STRING(20), allowNull: true }],
        ['blood_group', { type: DataTypes.STRING(10), allowNull: true }],
        ['licence', { type: DataTypes.STRING(100), allowNull: true }],
        ['id_proof', { type: DataTypes.STRING(100), allowNull: true }],
        ['salary', { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 }],
    ];

    for (const [colName, colDef] of userColumns) {
        if (!usersTable[colName]) {
            await queryInterface.addColumn('users', colName, colDef);
        }
    }

    if (sequelize.models.employees) {
        await sequelize.models.employees.sync();
        const employeesTable = await queryInterface.describeTable('employees');
        if (!employeesTable.password_hash) {
            await queryInterface.addColumn('employees', 'password_hash', {
                type: DataTypes.STRING(255),
                allowNull: true,
            });
        }
    }

    if (sequelize.models.user_salary) {
        await sequelize.models.user_salary.sync();
        const salaryTable = await queryInterface.describeTable('user_salary');
        if (!salaryTable.employee_id) {
            await queryInterface.addColumn('user_salary', 'employee_id', {
                type: DataTypes.INTEGER,
                allowNull: true,
            });
        }
        if (!salaryTable.employee_name) {
            await queryInterface.addColumn('user_salary', 'employee_name', {
                type: DataTypes.STRING(150),
                allowNull: true,
            });
        }
        if (salaryTable.user_id && !salaryTable.user_id.allowNull) {
            await queryInterface.changeColumn('user_salary', 'user_id', {
                type: DataTypes.INTEGER,
                allowNull: true,
            });
        }
    }
}

module.exports = ensureBillingColumns;
