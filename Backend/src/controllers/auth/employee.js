const employeeService = require('../../services/auth/employee');
const asyncHandler = require('../../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
    const employees = await employeeService.listEmployees();
    res.json({ success: true, employees });
});

const getById = asyncHandler(async (req, res) => {
    const employee = await employeeService.getEmployeeById(req.params.id);
    if (!employee) {
        return res.status(404).json({ success: false, error: 'Employee not found.' });
    }
    res.json({ success: true, employee });
});

const create = asyncHandler(async (req, res) => {
    const employee = await employeeService.createEmployee(req.body);
    res.status(201).json({ success: true, employee });
});

const update = asyncHandler(async (req, res) => {
    const employee = await employeeService.updateEmployee(req.params.id, req.body);
    res.json({ success: true, employee });
});

const remove = asyncHandler(async (req, res) => {
    await employeeService.deleteEmployee(req.params.id);
    res.json({ success: true, message: 'Employee deleted successfully' });
});

module.exports = { list, getById, create, update, remove };
