
const express = require("express");

const {
  reportCompanies,
  billingReport,
  expensesReport,
  salaryReport,
  paymentDetailsReport
} = require("../../controllers/reports");

const router = express.Router();

router.get("/companies", reportCompanies);
router.get("/billing", billingReport);
router.get("/expenses", expensesReport);
router.get("/salaries", salaryReport);
router.get("/payment-details", paymentDetailsReport);

module.exports = router;
