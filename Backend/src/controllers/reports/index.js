
const reportService = require("../../services/reports");
const asyncHandler = require("../../utils/asyncHandler");

const reportCompanies = asyncHandler(async (req, res) => {
  const data = await reportService.getReportCompanies();

  res.json({
    success: true,
    data
  });
});

const billingReport = asyncHandler(async (req, res) => {
  const data = await reportService.getBillingReport(req.query);

  res.json({
    success: true,
    data
  });
});

const expensesReport = asyncHandler(async (req, res) => {
  const data = await reportService.getExpensesReport(req.query);

  res.json({
    success: true,
    data
  });
});

const salaryReport = asyncHandler(async (req, res) => {
  const data = await reportService.getSalaryReport(req.query);

  res.json({
    success: true,
    data
  });
});

const paymentDetailsReport = asyncHandler(async (req, res) => {
  const data = await reportService.getPaymentDetailsReport(req.query);
  res.json({ success: true, data });
});

module.exports = {
  reportCompanies,
  billingReport,
  expensesReport,
  salaryReport,
  paymentDetailsReport
};
