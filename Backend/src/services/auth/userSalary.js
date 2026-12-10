const { UserSalary, User, Employee } = require('../../models');
const { STATUS, activeWhere } = require('../../utils/status');

async function listSalaries() {
    const rows = await UserSalary.findAll({
        where: activeWhere(),
        include: [
            {
                model: User,
                as: 'employee',
                required: false,
                attributes: ['user_id', 'username', 'title']
            },
            {
                model: Employee,
                as: 'employeeRecord',
                required: false,
                attributes: ['employee_id', 'employee_name', 'title']
            }
        ],
        order: [['salary_date', 'DESC'], ['salary_id', 'DESC']]
    });

    return rows.map((row) => {
        const plain = row.get({ plain: true });
        return {
            salary_id: plain.salary_id,
            salary_date: plain.salary_date,
            user_id: plain.user_id,
            employee_id: plain.employee_id,
            employee_name: plain.employee_name || plain.employeeRecord?.employee_name || plain.employee?.username || '-',
            salary_type: plain.salary_type,
            advance_amount: Number(plain.advance_amount || 0),
            place: plain.place || '',
            wages: Number(plain.wages || 0),
            over_time: Number(plain.over_time || 0),
            salary: Number(plain.salary || 0),
            sub_total: Number(plain.sub_total || 0),
            created_at: plain.created_at
        };
    });
}

async function createSalary(body) {
    const {
        salary_date,
        user_id,
        employee_id,
        employee_name,
        salary_type = 'Month wise',
        advance_amount = 0,
        place = '',
        wages = 0,
        over_time = 0,
        salary = 0
    } = body;

    let resolvedUserId = null;
    let resolvedEmployeeId = null;
    let resolvedEmployeeName = String(employee_name || '').trim();

    if (employee_id) {
        const empId = Number(employee_id);
        if (!Number.isInteger(empId) || empId <= 0) {
            throw new Error('Invalid employee selected.');
        }

        const empRecord = await Employee.findOne({
            where: activeWhere({ employee_id: empId })
        });
        if (empRecord) {
            resolvedEmployeeId = empRecord.employee_id;
            if (!resolvedEmployeeName) {
                resolvedEmployeeName = empRecord.employee_name;
            }
        }
    }

    if (user_id) {
        const userId = Number(user_id);
        if (!Number.isInteger(userId) || userId <= 0) {
            throw new Error('Invalid user selected.');
        }

        const employee = await User.findOne({
            where: activeWhere({ user_id: userId })
        });
        if (employee) {
            resolvedUserId = employee.user_id;
            if (!resolvedEmployeeName) {
                resolvedEmployeeName = employee.username;
            }
        }
    }

    if (!resolvedEmployeeName) {
        throw new Error('Employee name is required.');
    }

    const advanceVal = Number(advance_amount) || 0;
    const wagesVal = Number(wages) || 0;
    const overTimeVal = Number(over_time) || 0;
    const salaryVal = Number(salary) || 0;

    if ([advanceVal, wagesVal, overTimeVal, salaryVal].some((v) => !Number.isFinite(v) || v < 0)) {
        throw new Error('Amounts must be valid non-negative numbers.');
    }

    const subTotal = Number((salaryVal - advanceVal + wagesVal + overTimeVal).toFixed(2));

    const created = await UserSalary.create({
        salary_date: salary_date || new Date().toISOString().slice(0, 10),
        user_id: resolvedUserId,
        employee_id: resolvedEmployeeId,
        employee_name: resolvedEmployeeName,
        salary_type: String(salary_type || 'Month wise').trim(),
        advance_amount: advanceVal,
        place: String(place || '').trim(),
        wages: wagesVal,
        over_time: overTimeVal,
        salary: salaryVal,
        sub_total: subTotal,
        status: STATUS.ACTIVE
    });

    return {
        salary_id: created.salary_id,
        salary_date: created.salary_date,
        user_id: created.user_id,
        employee_id: created.employee_id,
        employee_name: created.employee_name,
        salary_type: created.salary_type,
        advance_amount: Number(created.advance_amount),
        place: created.place,
        wages: Number(created.wages),
        over_time: Number(created.over_time),
        salary: Number(created.salary),
        sub_total: Number(created.sub_total)
    };
}

async function updateSalary(salaryId, body) {
    const record = await UserSalary.findOne({
        where: activeWhere({ salary_id: Number(salaryId) })
    });

    if (!record) {
        throw new Error('Salary record not found.');
    }

    const {
        salary_date,
        user_id,
        employee_id,
        employee_name,
        salary_type = 'Month wise',
        advance_amount = 0,
        place = '',
        wages = 0,
        over_time = 0,
        salary = 0
    } = body;

    let resolvedUserId = null;
    let resolvedEmployeeId = null;
    let resolvedEmployeeName = String(employee_name || '').trim();

    if (employee_id) {
        const empId = Number(employee_id);
        if (!Number.isInteger(empId) || empId <= 0) {
            throw new Error('Invalid employee selected.');
        }

        const empRecord = await Employee.findOne({
            where: activeWhere({ employee_id: empId })
        });
        if (empRecord) {
            resolvedEmployeeId = empRecord.employee_id;
            if (!resolvedEmployeeName) {
                resolvedEmployeeName = empRecord.employee_name;
            }
        }
    }

    if (user_id) {
        const userId = Number(user_id);
        if (!Number.isInteger(userId) || userId <= 0) {
            throw new Error('Invalid user selected.');
        }

        const employee = await User.findOne({
            where: activeWhere({ user_id: userId })
        });
        if (employee) {
            resolvedUserId = employee.user_id;
            if (!resolvedEmployeeName) {
                resolvedEmployeeName = employee.username;
            }
        }
    }

    if (!resolvedEmployeeName) {
        throw new Error('Employee name is required.');
    }

    const advanceVal = Number(advance_amount) || 0;
    const wagesVal = Number(wages) || 0;
    const overTimeVal = Number(over_time) || 0;
    const salaryVal = Number(salary) || 0;

    if ([advanceVal, wagesVal, overTimeVal, salaryVal].some((v) => !Number.isFinite(v) || v < 0)) {
        throw new Error('Amounts must be valid non-negative numbers.');
    }

    const subTotal = Number((salaryVal - advanceVal + wagesVal + overTimeVal).toFixed(2));

    await record.update({
        salary_date: salary_date || record.salary_date,
        user_id: resolvedUserId,
        employee_id: resolvedEmployeeId,
        employee_name: resolvedEmployeeName,
        salary_type: String(salary_type || 'Month wise').trim(),
        advance_amount: advanceVal,
        place: String(place || '').trim(),
        wages: wagesVal,
        over_time: overTimeVal,
        salary: salaryVal,
        sub_total: subTotal
    });

    return {
        salary_id: record.salary_id,
        salary_date: record.salary_date,
        user_id: record.user_id,
        employee_id: record.employee_id,
        employee_name: record.employee_name,
        salary_type: record.salary_type,
        advance_amount: Number(record.advance_amount),
        place: record.place,
        wages: Number(record.wages),
        over_time: Number(record.over_time),
        salary: Number(record.salary),
        sub_total: Number(record.sub_total)
    };
}

async function deleteSalary(salaryId) {
    const record = await UserSalary.findOne({
        where: activeWhere({ salary_id: Number(salaryId) })
    });

    if (!record) {
        throw new Error('Salary record not found.');
    }

    await record.update({ status: STATUS.DELETED });
    return true;
}

module.exports = {
    listSalaries,
    createSalary,
    updateSalary,
    deleteSalary
};
