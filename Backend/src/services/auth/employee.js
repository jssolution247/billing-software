const { Employee } = require('../../models');
const { hashPassword } = require('../../utils/password');
const { STATUS, activeWhere } = require('../../utils/status');

async function listEmployees() {
    const rows = await Employee.findAll({
        where: activeWhere(),
        order: [['employee_id', 'DESC']]
    });

    return rows.map((row) => {
        const plain = row.get({ plain: true });
        return {
            employee_id: plain.employee_id,
            title: plain.title || '',
            employee_name: plain.employee_name,
            date_of_birth: plain.date_of_birth || null,
            mobile_number: plain.mobile_number || '',
            blood_group: plain.blood_group || '',
            licence: plain.licence || '',
            id_proof: plain.id_proof || '',
            role_name: plain.role_name || '',
            salary: Number(plain.salary || 0),
            status: plain.status,
            created_at: plain.created_at
        };
    });
}

async function getEmployeeById(employeeId) {
    const employee = await Employee.findOne({
        where: activeWhere({ employee_id: Number(employeeId) })
    });

    if (!employee) {
        return null;
    }

    const plain = employee.get({ plain: true });
    return {
        employee_id: plain.employee_id,
        title: plain.title || '',
        employee_name: plain.employee_name,
        date_of_birth: plain.date_of_birth || null,
        mobile_number: plain.mobile_number || '',
        blood_group: plain.blood_group || '',
        licence: plain.licence || '',
        id_proof: plain.id_proof || '',
        role_name: plain.role_name || '',
        salary: Number(plain.salary || 0),
        status: plain.status,
        created_at: plain.created_at
    };
}

async function createEmployee(body) {
    const {
        title,
        employee_name,
        date_of_birth,
        mobile_number,
        blood_group,
        licence,
        id_proof,
        role_name,
        salary,
        password,
        confirmPassword
    } = body;

    const trimmedName = String(employee_name || '').trim();
    if (!trimmedName) {
        throw new Error('Employee name is required.');
    }

    const salaryAmount = Number(salary || 0);
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
        throw new Error('Salary must be a valid non-negative amount.');
    }

    const rawPassword = String(password || '');
    const rawConfirm = String(confirmPassword || '');
    if ((rawPassword || rawConfirm) && rawPassword !== rawConfirm) {
        throw new Error('Password and Confirm Password do not match.');
    }

    return Employee.create({
        title: String(title || '').trim() || null,
        employee_name: trimmedName,
        date_of_birth: date_of_birth || null,
        mobile_number: String(mobile_number || '').trim() || null,
        blood_group: String(blood_group || '').trim() || null,
        licence: String(licence || '').trim() || null,
        id_proof: String(id_proof || '').trim() || null,
        role_name: String(role_name || '').trim() || null,
        salary: salaryAmount,
        password_hash: rawPassword ? await hashPassword(rawPassword) : null,
        status: STATUS.ACTIVE
    });
}

async function updateEmployee(employeeId, body) {
    const employee = await Employee.findOne({
        where: activeWhere({ employee_id: Number(employeeId) })
    });

    if (!employee) {
        throw new Error('Employee not found.');
    }

    const {
        title,
        employee_name,
        date_of_birth,
        mobile_number,
        blood_group,
        licence,
        id_proof,
        role_name,
        salary,
        password,
        confirmPassword
    } = body;

    const trimmedName = String(employee_name || '').trim();
    if (!trimmedName) {
        throw new Error('Employee name is required.');
    }

    const salaryAmount = Number(salary || 0);
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
        throw new Error('Salary must be a valid non-negative amount.');
    }

    const rawPassword = String(password || '');
    const rawConfirm = String(confirmPassword || '');
    if ((rawPassword || rawConfirm) && rawPassword !== rawConfirm) {
        throw new Error('Password and Confirm Password do not match.');
    }

    const updates = {
        title: String(title || '').trim() || null,
        employee_name: trimmedName,
        date_of_birth: date_of_birth || null,
        mobile_number: String(mobile_number || '').trim() || null,
        blood_group: String(blood_group || '').trim() || null,
        licence: String(licence || '').trim() || null,
        id_proof: String(id_proof || '').trim() || null,
        role_name: String(role_name || '').trim() || null,
        salary: salaryAmount
    };

    if (rawPassword) {
        updates.password_hash = await hashPassword(rawPassword);
    }

    await employee.update(updates);

    return getEmployeeById(employeeId);
}

async function deleteEmployee(employeeId) {
    const employee = await Employee.findOne({
        where: activeWhere({ employee_id: Number(employeeId) })
    });

    if (!employee) {
        throw new Error('Employee not found.');
    }

    await employee.update({ status: STATUS.DELETED });
    return true;
}

module.exports = {
    listEmployees,
    getEmployeeById,
    createEmployee,
    updateEmployee,
    deleteEmployee
};
