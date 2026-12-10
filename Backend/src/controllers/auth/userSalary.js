const userSalaryService = require('../../services/auth/userSalary');
const asyncHandler = require('../../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
    const salaries = await userSalaryService.listSalaries();
    res.json({ success: true, salaries });
});

const create = asyncHandler(async (req, res) => {
    const salary = await userSalaryService.createSalary(req.body);
    res.status(201).json({ success: true, salary });
});

const update = asyncHandler(async (req, res) => {
    const salary = await userSalaryService.updateSalary(req.params.id, req.body);
    res.json({ success: true, salary });
});

const remove = asyncHandler(async (req, res) => {
    await userSalaryService.deleteSalary(req.params.id);
    res.json({ success: true, message: 'Salary record deleted successfully' });
});

module.exports = { list, create, update, remove };
