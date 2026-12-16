const { Billing, BillingDetails, BillingPayment, Customer, ItemMaster , User,Role} = require('../../models');
const { getAll } = require('../../utils/queryFilter');
const {
    STATUS,
    activeWhere,
} = require('../../utils/status');

const sequelize = require('../../config/database');
const { processBillItems, mapBillItems, createBillDetails } = require('./billingDetails');

const BILL_FILTER_FIELDS = ['bill_id', 'customer_id', 'bill_type', 'payment_status'];
const LIKE_FIELDS = ['bill_type', 'payment_status', 'customer_name'];

async function listBills(query = {}) {
    return getAll(Billing, query, {
        includeDeleted: true,
        allowedFields: BILL_FILTER_FIELDS,
        likeFields: LIKE_FIELDS,
        include: [
            { model: Customer, as: 'customer', required: false, attributes: ['customer_id', 'customer_name'] },
            { model: BillingPayment, as: 'payments', required: false, attributes: ['amount_paid'] }
        ],
        includeFilters: { customer: ['customer_name'] },
        skipIncludeStatus: ['customer'],
        order: [['bill_id', 'DESC']],
        mapRows: (rows) => rows.map((bill) => {
            const amountPaid = (bill.payments || []).reduce(
                (sum, payment) => sum + Number(payment.amount_paid || 0),
                0
            );
            const grandTotal = Number(bill.grand_total || 0);
            return {
                 bill_id: bill.bill_id,
    status: Number(bill.status),
    bill_date: bill.bill_date || bill.createdAt || bill.created_at || null,
                bill_number: bill.bill_number,
                invoice_number: bill.invoice_number,
                customer_name: bill.customer?.customer_name || 'Walk-in',
                total_amount: bill.grand_total,
                local_loading_charges: bill.local_loading_charges,
                discount: bill.discount,
                bill_type: bill.bill_type,
                amount_paid: amountPaid,
                pending: grandTotal - amountPaid
            };
        })
    });
}

async function getBillById(id) {
    const bill = await Billing.findOne({
        where: { bill_id: id },
        include: [
            {
                model: Customer,
                as: 'customer',
                required: false,
                attributes: ['customer_name']
            },
            {
                model: BillingDetails,
                as: 'details',
                required: false,
                where: activeWhere(),
                include: [{
                    model: ItemMaster,
                    as: 'item',
                    required: false,
                    attributes: ['item_name', 'uom']
                }]
            },
            {
                model: BillingPayment,
                as: 'payments',
                required: false,
                where: activeWhere()
            }
        ]
    });

    if (!bill) return null;

    const plain = bill.get({ plain: true });

    let deletedByName = null;
    let deletedByRole = null;

    if (plain.deleted_by) {
        const deletedUser = await User.findByPk(plain.deleted_by);

        if (deletedUser) {
            deletedByName = deletedUser.username;

            if (deletedUser.role_id) {
                const deletedRole = await Role.findByPk(
                    deletedUser.role_id
                );

                deletedByRole = deletedRole?.role_name || null;
            }
        }
    }

    return {
    bill: {
        bill_id: plain.bill_id,
        bill_number: plain.bill_number,
        invoice_number: plain.invoice_number,
        bill_date: plain.bill_date || plain.createdAt || plain.created_at || null,
        sub_total: plain.sub_total,
        cgst_total: plain.cgst_total,
        sgst_total: plain.sgst_total,
        local_loading_charges: Number(plain.local_loading_charges || 0),
        discount: Number(plain.discount || 0),
        grand_total: plain.grand_total,
        bill_type: plain.bill_type,
        payment_status: plain.payment_status || 'Pending',
        clientName: plain.customer?.customer_name
    },
    items: mapBillItems(plain.details || []),
    payments: (plain.payments || []).map((payment) => ({
        payment_id: payment.payment_id,
        amount_paid: payment.amount_paid,
        payment_method: payment.payment_method,
        payment_date: payment.payment_date,
        transaction_reference: payment.transaction_reference,
        note: payment.note || ''
    }))
};
}



// Optional customer id: empty -> null, otherwise a positive whole number.
function toOptionalId(value) {
    if (value === undefined || value === null || value === '') return null;
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error('Invalid From / To customer selected');
    }
    return id;
}

async function createBill(body) {
    const {
        customer_id,
        from_customer_id,
        to_customer_id,
        items,
        bill_type,
        invoice_number,
        local_loading_charges = 0,
        discount = 0,
        discount_percent,
    } = body;

    const trimmedInvoiceNumber = String(invoice_number || '').trim();
    if (!trimmedInvoiceNumber) {
        throw new Error('Invoice number is required');
    }

    const selectedBillType = bill_type || 'with_gst';

    // Validate bill items
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error('At least one bill item is required');
    }

    // Validate local / loading charges
    const localLoadingCharges = Number(local_loading_charges);

    if (!Number.isFinite(localLoadingCharges) || localLoadingCharges < 0) {
        throw new Error('Local / loading charges must be a valid non-negative amount');
    }

    // Calculate item totals and GST
    const {
        sub_total,
        cgst_total,
        sgst_total,
        grand_total: itemsGrandTotal,
        processedItems,
    } = await processBillItems(items, selectedBillType);

    // Calculate discount amount (percentage preferred, fallback to fixed amount)
    let discountAmount = 0;

    if (discount_percent !== undefined && discount_percent !== null && discount_percent !== '') {
        const discountPct = Number(discount_percent);

        if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct > 100) {
            throw new Error('Discount percentage must be between 0 and 100');
        }

        discountAmount = Number(((Number(itemsGrandTotal) * discountPct) / 100).toFixed(2));
    } else {
        discountAmount = Number(discount);

        if (!Number.isFinite(discountAmount) || discountAmount < 0) {
            throw new Error('Discount must be a valid non-negative amount');
        }

        if (discountAmount > Number(itemsGrandTotal) + localLoadingCharges) {
            throw new Error('Discount cannot exceed the total bill amount');
        }
    }

    // Subtract discount from items total, then add local / loading charges
    const grand_total = Number(
        Math.max(0, Number(itemsGrandTotal) - discountAmount + localLoadingCharges).toFixed(2)
    );

    const transaction = await sequelize.transaction();

    try {
        const bill = await Billing.create(
    {
        customer_id,
        from_customer_id: toOptionalId(from_customer_id),
        to_customer_id: toOptionalId(to_customer_id),
        bill_date: new Date(),
        sub_total,
        cgst_total,
        sgst_total,
        invoice_number: trimmedInvoiceNumber,
        local_loading_charges: localLoadingCharges,
        discount: discountAmount,
        grand_total,
        bill_type: selectedBillType,
        status: STATUS.ACTIVE,
    },
    { transaction }
);

// Generate formatted bill number from the database ID
const billNumber = `VVT-${String(bill.bill_id).padStart(4, '0')}`;

// Save formatted number in MySQL
await bill.update(
    { bill_number: billNumber },
    { transaction }
);

await createBillDetails(
    bill.bill_id,
    processedItems,
    transaction
);

await transaction.commit();

return {
    bill_id: bill.bill_id,
    bill_number: billNumber,
    invoice_number: trimmedInvoiceNumber,
    local_loading_charges: localLoadingCharges,
    discount: discountAmount,
    grand_total,
};
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}




async function getNextBillNumber() {
  const lastBill = await Billing.max('bill_id');
  return (Number(lastBill) || 0) + 1;
}


async function updateabill(billData) {
    const { bill_id, items } = billData;

    if (!bill_id || !Array.isArray(items) || items.length === 0) {
        throw new Error("Invalid bill update data");
    }

    const transaction = await sequelize.transaction();

    try {
        // 1. Check and lock the main bill
        const bills = await sequelize.query(
            `SELECT * FROM billing
             WHERE bill_id = :bill_id AND status = 1
             FOR UPDATE`,
            {
                replacements: { bill_id },
                type: sequelize.QueryTypes.SELECT,
                transaction
            }
        );

        if (bills.length === 0) {
            throw new Error("Bill not found");
        }

        // 2. Fetch existing product details
        const details = await sequelize.query(
            `SELECT * FROM billing_details
             WHERE bill_id = :bill_id AND status = 1
             FOR UPDATE`,
            {
                replacements: { bill_id },
                type: sequelize.QueryTypes.SELECT,
                transaction
            }
        );

        let subTotal = 0;
        let cgstTotal = 0;
        let sgstTotal = 0;

        // 3. Update requested quantities
        for (const item of items) {
            const detail = details.find(
                d => Number(d.bill_detail_id) === Number(item.bill_detail_id)
            );

            if (!detail) {
                throw new Error(
                    `Invalid bill detail ID: ${item.bill_detail_id}`
                );
            }

            const quantity = Number(item.quantity);

            if (!Number.isFinite(quantity) || quantity < 1) {
                throw new Error("Quantity must be at least 1");
            }

            const price = Number(detail.unit_price);
            const oldNet = Number(detail.net_amount || 0);

            // Preserve existing CGST and SGST rates
            const cgstRate = oldNet > 0
                ? Number(detail.cgst_amount || 0) / oldNet
                : 0;

            const sgstRate = oldNet > 0
                ? Number(detail.sgst_amount || 0) / oldNet
                : 0;

            const netAmount = Number((quantity * price).toFixed(2));

            const cgstAmount = Number(
                (netAmount * cgstRate).toFixed(2)
            );

            const sgstAmount = Number(
                (netAmount * sgstRate).toFixed(2)
            );

            const totalAmount = Number(
                (netAmount + cgstAmount + sgstAmount).toFixed(2)
            );

            // Update individual product
            await sequelize.query(
                `UPDATE billing_details
                 SET quantity = :quantity,
                     net_amount = :netAmount,
                     cgst_amount = :cgstAmount,
                     sgst_amount = :sgstAmount,
                     total_amount = :totalAmount
                 WHERE bill_detail_id = :detailId
                   AND bill_id = :bill_id`,
                {
                    replacements: {
                        quantity,
                        netAmount,
                        cgstAmount,
                        sgstAmount,
                        totalAmount,
                        detailId: detail.bill_detail_id,
                        bill_id
                    },
                    transaction
                }
            );
        }

        // 4. Fetch updated product details
        const updatedDetails = await sequelize.query(
            `SELECT * FROM billing_details
             WHERE bill_id = :bill_id AND status = 1`,
            {
                replacements: { bill_id },
                type: sequelize.QueryTypes.SELECT,
                transaction
            }
        );

        // 5. Recalculate bill totals
        subTotal = updatedDetails.reduce(
            (sum, item) => sum + Number(item.net_amount || 0), 0
        );

        cgstTotal = updatedDetails.reduce(
            (sum, item) => sum + Number(item.cgst_amount || 0), 0
        );

        sgstTotal = updatedDetails.reduce(
            (sum, item) => sum + Number(item.sgst_amount || 0), 0
        );

        subTotal = Number(subTotal.toFixed(2));
        cgstTotal = Number(cgstTotal.toFixed(2));
        sgstTotal = Number(sgstTotal.toFixed(2));

        // Preserve existing extra charges
        const extraCharges = Number(bills[0].extra_charges || 0);

        const grandTotal = Number(
            (subTotal + cgstTotal + sgstTotal + extraCharges).toFixed(2)
        );

        // 6. Update main billing table
        await sequelize.query(
            `UPDATE billing
             SET sub_total = :subTotal,
                 cgst_total = :cgstTotal,
                 sgst_total = :sgstTotal,
                 grand_total = :grandTotal
             WHERE bill_id = :bill_id`,
            {
                replacements: {
                    subTotal,
                    cgstTotal,
                    sgstTotal,
                    grandTotal,
                    bill_id
                },
                transaction
            }
        );

        await transaction.commit();

        return {
            bill_id,
            sub_total: subTotal,
            cgst_total: cgstTotal,
            sgst_total: sgstTotal,
            extra_charges: extraCharges,
            grand_total: grandTotal
        };

    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

async function deleteBill(billId, user) {
   
    const transaction = await sequelize.transaction();

    try {
        if (!user || !user.id) {
            throw new Error("Logged-in user information is missing");
        }

        const deletedAt = new Date();

        const [count] = await Billing.update(
            {
                status: STATUS.DELETED,
                deleted_by: user.id,
                deleted_at: deletedAt
            },
            {
                where: {
                    bill_id: billId,
                    status: STATUS.ACTIVE
                },
                transaction
            }
        );

        

        if (count === 0) {
            throw new Error("Bill not found or already deleted");
        }

        await transaction.commit();

        return {
            bill_id: Number(billId),
            status: STATUS.DELETED,
            deleted_by: user.id,
            deleted_at: deletedAt
        };
    } catch (error) {
        await transaction.rollback();
        throw error;
    }
}

module.exports = {
    listBills,
    getBillById,
    createBill,
    getNextBillNumber,
    updateabill,
    deleteBill
};
