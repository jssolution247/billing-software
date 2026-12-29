const billingService = require('../../services/billing');
const asyncHandler = require('../../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
    const bills = await billingService.listBills(req.query);
    res.json({ success: true, bills });
});

const getById = asyncHandler(async (req, res) => {
    const result = await billingService.getBillById(req.params.id);
    if (!result) {
        return res.status(404).json({ success: false, error: 'Bill not found' });
    }
    res.json({ success: true, ...result });
});

const create = asyncHandler(async (req, res) => {
    const result = await billingService.createBill(req.body);

    res.status(201).json({
        success: true,
        bill_id: result.bill_id,
        bill_number: result.bill_number,
        invoice_number: result.invoice_number,
        local_loading_charges: result.local_loading_charges,
        discount: result.discount,
        grand_total: result.grand_total
    });
});

const getNextNumber = asyncHandler(async (req, res) => {
  const nextBillNumber = await billingService.getNextBillNumber();

  res.json({
    success: true,
    nextBillNumber
  });
});

const updatebillController = asyncHandler(async (req, res) => {
    const updatedBill = await billingService.updateabill(req.body);

    res.status(200).json({
        success: true,
        message: "Bill updated successfully",
        updatedBill
    });
});

const previewLineController = asyncHandler(async (req, res) => {
    const line = await billingService.previewBillLine(req.body);
    res.json({ success: true, line });
});

const deleteBillController = asyncHandler(async (req, res) => {
    const result = await billingService.deleteBill(
        req.params.id,
        req.user
    );

    res.json({
        success: true,
        message: "Bill deleted successfully",
        result
    });
});


module.exports = { list, getById, create , getNextNumber, updatebillController, previewLineController, deleteBillController };
