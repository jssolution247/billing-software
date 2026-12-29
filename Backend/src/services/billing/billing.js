const { Billing, BillingDetails, BillingPayment, Customer, ItemMaster , User,Role} = require('../../models');
const { getAll } = require('../../utils/queryFilter');
const {
    STATUS,
    activeWhere,
} = require('../../utils/status');

const sequelize = require('../../config/database');
const { parseBillDate } = require('../../utils/date');
const {
    processBillItems,
    priceEditedLine,
    badRequest,
    mapBillItems,
    createBillDetails,
} = require('./billingDetails');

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
            { model: Customer, as: 'fromCustomer', required: false, attributes: ['customer_name'] },
            { model: Customer, as: 'toCustomer', required: false, attributes: ['customer_name'] },
            {
                model: BillingDetails,
                as: 'details',
                required: false,
                where: activeWhere(),
                include: [{
                    model: ItemMaster,
                    as: 'item',
                    required: false,
                    attributes: ['item_name', 'item_code', 'uom']
                }]
            },
            {
                model: BillingPayment,
                as: 'payments',
                required: false,
                where: activeWhere()
            }
        ],
        order: [[{ model: BillingDetails, as: 'details' }, 'bill_detail_id', 'ASC']]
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
        status: Number(plain.status),
        deleted_by: plain.deleted_by || null,
        deleted_by_name: deletedByName,
        deleted_by_role: deletedByRole,
        deleted_at: plain.deleted_at || null,
        customer_id: plain.customer_id,
        from_customer_id: plain.from_customer_id,
        to_customer_id: plain.to_customer_id,
        fromName: plain.fromCustomer?.customer_name || null,
        toName: plain.toCustomer?.customer_name || null,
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
        throw badRequest('Invalid From / To customer selected');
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
        bill_date,
        local_loading_charges = 0,
        discount = 0,
        discount_percent,
    } = body;

    const trimmedInvoiceNumber = String(invoice_number || '').trim();
    if (!trimmedInvoiceNumber) {
        throw new Error('Invoice number is required');
    }

    // Use the date picked on the Add Bill screen (today only if none was sent)
    const billDate = bill_date ? parseBillDate(bill_date) : new Date();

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
        bill_date: billDate,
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


function toAmount(value, label) {
    const amount = Number(value);
    if (value === '' || value === null || !Number.isFinite(amount) || amount < 0) {
        throw badRequest(`${label} must be a valid non-negative amount`);
    }
    return Number(amount.toFixed(2));
}

// Load the products used by the edited lines. Products that are already on the
// bill stay usable even if they were deactivated later; new ones must be active.
async function loadLineProducts(lines, details, transaction) {
    const usedIds = new Set(details.map((detail) => Number(detail.item_id)));
    const ids = [...new Set([...usedIds, ...lines.map((line) => Number(line.item_id)).filter(Boolean)])];
    const products = await ItemMaster.findAll({ where: { item_id: ids }, transaction });
    const byId = new Map(products.map((product) => [Number(product.item_id), product]));

    for (const line of lines) {
        if (line.item_id === undefined && line.bill_detail_id) continue;
        const id = Number(line.item_id);
        const product = byId.get(id);
        if (!usedIds.has(id) && (!product || Number(product.status) !== STATUS.ACTIVE)) {
            throw badRequest('Please select a valid product for every line');
        }
    }
    return byId;
}

function findLineDetail(line, details) {
    if (!line.bill_detail_id) return null;
    const detail = details.find((row) => Number(row.bill_detail_id) === Number(line.bill_detail_id));
    if (!detail) throw badRequest(`Invalid bill detail ID: ${line.bill_detail_id}`);
    return detail;
}

// Live price for one line on the Edit Bill screen. Nothing is saved.
async function previewBillLine(body = {}) {
    const line = body.line || {};
    const details = line.bill_detail_id
        ? await BillingDetails.findAll({
            where: activeWhere({ bill_id: Number(body.bill_id), bill_detail_id: Number(line.bill_detail_id) }),
        })
        : [];
    const detail = findLineDetail(line, details);
    const products = await loadLineProducts([line], details);
    return priceEditedLine({
        line,
        detail,
        product: products.get(Number(line.item_id ?? detail?.item_id)),
    });
}

/**
 * Update a bill. Only the fields that are sent are changed:
 * bill_date, invoice_number, customer_id (billed customer), from_customer_id,
 * to_customer_id, discount, local_loading_charges, items (edited / added lines)
 * and removed_detail_ids. Totals and payment status are always recalculated here.
 */
async function updateabill(billData = {}) {
    const { bill_id, items = [], removed_detail_ids = [] } = billData;

    if (!Number(bill_id) || !Array.isArray(items) || !Array.isArray(removed_detail_ids)) {
        throw badRequest('Invalid bill update data');
    }

    return sequelize.transaction(async (transaction) => {
        const lock = transaction.LOCK.UPDATE;
        const bill = await Billing.findOne({ where: activeWhere({ bill_id }), transaction, lock });
        if (!bill) throw badRequest('Bill not found or already deleted');

        const details = await BillingDetails.findAll({ where: activeWhere({ bill_id }), transaction, lock });

        // 1. Bill header
        const changes = {};
        if (billData.bill_date !== undefined) {
            changes.bill_date = parseBillDate(billData.bill_date);
        }
        if (billData.invoice_number !== undefined) {
            changes.invoice_number = String(billData.invoice_number || '').trim();
            if (!changes.invoice_number) throw badRequest('Invoice number is required');
        }
        for (const field of ['customer_id', 'from_customer_id', 'to_customer_id']) {
            if (billData[field] === undefined) continue;
            changes[field] = toOptionalId(billData[field]);
            if (field === 'customer_id' && !changes[field]) throw badRequest('Billed customer is required');
            if (changes[field] && changes[field] !== Number(bill[field])
                && !(await Customer.findOne({ where: activeWhere({ customer_id: changes[field] }), transaction }))) {
                throw badRequest('Selected customer was not found');
            }
        }

        // 2. Removed lines
        const removedIds = removed_detail_ids.map(Number);
        for (const id of removedIds) {
            const detail = findLineDetail({ bill_detail_id: id }, details);
            await detail.update({ status: STATUS.DELETED }, { transaction });
        }

        // 3. Edited and added lines
        const lines = items.filter((line) => !removedIds.includes(Number(line.bill_detail_id)));
        const products = await loadLineProducts(lines, details, transaction);
        for (const line of lines) {
            const detail = findLineDetail(line, details);
            const priced = priceEditedLine({
                line,
                detail,
                product: products.get(Number(line.item_id ?? detail?.item_id)),
            });
            const values = {
                item_id: priced.item_id,
                quantity: priced.quantity,
                weight_kg: priced.weight_kg,
                unit_price: priced.unit_price,
                net_amount: priced.net_amount,
                cgst_amount: priced.cgst_amount,
                sgst_amount: priced.sgst_amount,
                total_amount: priced.total_amount,
            };
            if (line.uom !== undefined) {
                values.uom = String(line.uom || '').trim().slice(0, 20) || null;
            }
            if (detail) {
                await detail.update(values, { transaction });
            } else {
                await BillingDetails.create({ ...values, bill_id, status: STATUS.ACTIVE }, { transaction });
            }
        }

        // 4. Bill totals
        const saved = await BillingDetails.findAll({ where: activeWhere({ bill_id }), transaction });
        if (saved.length === 0) throw badRequest('A bill must have at least one product');

        const sum = (field) => Number(
            saved.reduce((total, row) => total + Number(row[field] || 0), 0).toFixed(2)
        );
        changes.sub_total = sum('net_amount');
        changes.cgst_total = sum('cgst_amount');
        changes.sgst_total = sum('sgst_amount');
        changes.discount = toAmount(billData.discount ?? bill.discount ?? 0, 'Discount');
        changes.local_loading_charges = toAmount(
            billData.local_loading_charges ?? bill.local_loading_charges ?? 0,
            'Local / loading charges'
        );

        const beforeDiscount = changes.sub_total + changes.cgst_total + changes.sgst_total
            + changes.local_loading_charges;
        if (changes.discount > Number(beforeDiscount.toFixed(2))) {
            throw badRequest('Discount cannot exceed the total bill amount');
        }
        changes.grand_total = Number((beforeDiscount - changes.discount).toFixed(2));

        // 5. Payment status for the new total
        const paid = Number(await BillingPayment.sum('amount_paid', {
            where: activeWhere({ bill_id }),
            transaction,
        })) || 0;
        if (paid >= changes.grand_total) changes.payment_status = 'Paid';
        else changes.payment_status = paid > 0 ? 'Partial' : 'Pending';

        await bill.update(changes, { transaction });

        return { bill_id: Number(bill_id), ...changes, amount_paid: paid };
    });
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
    previewBillLine,
    deleteBill
};
