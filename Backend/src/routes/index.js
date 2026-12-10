const express = require('express');
const authRoutes = require('./auth');
const userRoutes = require('./auth/user');
const employeeRoutes = require('./auth/employee');
const userSalaryRoutes = require('./auth/userSalary');
const customerRoutes = require('./customer');
const itemRoutes = require('./item');
const billingRoutes = require('./billing');
const paymentRoutes = require('./payment');
const roleRoutes = require('./role');
const healthRoutes = require('./health');
const { createWithUser } = require('../controllers/role');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { roleCreateRules } = require('../middleware/validators');
const companyMasterRoutes = require('./companyMaster');
const expenseRoutes = require('./expense');
const dashboardRoutes = require('./dashboard');

const router = express.Router();

router.use(healthRoutes);
router.use(authRoutes);
router.use('/expenses', expenseRoutes);

router.use(auth);
router.use('/users', userRoutes);
router.use('/employees', employeeRoutes);
router.use('/user-salaries', userSalaryRoutes);
router.use('/customers', customerRoutes);
router.use('/items', itemRoutes);
router.use('/bills', billingRoutes);
router.use('/payments', paymentRoutes);
router.use('/company-master', companyMasterRoutes);
router.use('/dashboard', dashboardRoutes);
router.post('/roles-with-user', roleCreateRules, validate, createWithUser);
router.use('/roles', roleRoutes);

module.exports = router;
