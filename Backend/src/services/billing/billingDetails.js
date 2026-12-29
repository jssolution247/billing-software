const { BillingDetails, ItemMaster } = require('../../models');
const { activeWhere } = require('../../utils/status');

const CUSTOM_PRODUCT_CODES = [
    'VVT0001', 'VVT0002', 'VVT0003', 'VVT0004',
    'VVT0005', 'VVT0006', 'VVT0007', 'VVT0008',
    'VVT0016', 'VVT0017', 'VVT0018', 'VVT0019',
    'VVT0020', 'VVT0021', 'VVT0022', 'VVT0023',
    'VVT0032', 'VVT0033', 'VVT0034', 'VVT0035',
    'VVT0036', 'VVT0037', 'VVT0038', 'VVT0039',
    'VVT0040', 'VVT0041', 'VVT0042', 'VVT0043',
];

function calculateCustomPrice(productCode, qty, weightKg) {
    let total = 0;

    const requireWeight = () => {
        if (weightKg <= 0) {
            throw new Error(`Weight in kg is required for ${productCode}`);
        }
    };

    switch (productCode) {
        // Existing Can and Bag products
        
// Can and Bag products - quantity-based pricing
case 'VVT0001':
case 'VVT0005':
    if (qty === 1) {
        total = 50;
    } else if (qty <= 4) {
        total = qty * 40;
    } else {
        total = qty * 30;
    }
    break;


        case 'VVT0002':
        case 'VVT0006':
            if (qty <= 2) {
                total = qty * 50;
            } else {
                requireWeight();
                total = qty * weightKg * 1.25;
            }
            break;

        case 'VVT0003':
        case 'VVT0007':
            if (qty === 1) {
                total = 100;
            } else {
                requireWeight();
                total = qty * weightKg * 1.25;
            }
            break;

        case 'VVT0004':
        case 'VVT0008':
            if (qty === 1) {
                total = 200;
            } else {
                requireWeight();
                total = qty * weightKg * 1.25;
            }
            break;

        // Goat Wet
case 'VVT0016':
    if (qty < 1 || qty > 100) {
        throw new Error('VVT0016 quantity must be between 1 and 100');
    }
    total = 300;
    break;

case 'VVT0017':
    if (qty < 101 || qty > 200) {
        throw new Error('VVT0017 quantity must be between 101 and 200');
    }
    total = 400;
    break;

case 'VVT0018':
    if (qty < 201 || qty > 300) {
        throw new Error('VVT0018 quantity must be between 201 and 300');
    }
    total = 700;
    break;

case 'VVT0019':
    if (qty < 301 || qty > 400) {
        throw new Error('VVT0019 quantity must be between 301 and 400');
    }
    total = 800;
    break;

case 'VVT0020':
    if (qty <= 400) {
        throw new Error('VVT0020 quantity must be greater than 400');
    }
    total = 400 + qty;
    break;

        // Cow Wet
        case 'VVT0021':
            if (qty < 1 || qty > 100) {
                throw new Error('VVT0021 quantity must be between 1 and 100');
            }
            total = 400 + qty * 10;
            break;

        case 'VVT0022':
            if (qty < 101 || qty > 150) {
                throw new Error('VVT0022 quantity must be between 101 and 150');
            }
            total = 250 + qty * 10;
            break;

        case 'VVT0023':
            if (qty <= 150) {
                throw new Error('VVT0023 quantity must be greater than 150');
            }
            total = qty * 10;
            break;

        // New Can-S and Bag-S
        case 'VVT0032': // Can-S (1-20)
        case 'VVT0034': // Bag-S (1-20)
            total = qty * 25;
            break;

        case 'VVT0033': // Can-S (21-150)
        case 'VVT0035': // Bag-S (21-150)
        case 'VVT0042': // Bag-N (21-150)
        case 'VVT0043': // Can (+)
            requireWeight();
            total = qty * weightKg * 1.25;
            break;

        // New Can-N and Bag-N (26-40)
        case 'VVT0036':
        case 'VVT0039':
            if (qty === 1) {
                total = 70;
            } else if (qty === 2) {
                total = 140;
            } else {
                requireWeight();
                total = qty * weightKg * 1.50;
            }
            break;

        // New Can-N and Bag-N (41-80)
        case 'VVT0037':
        case 'VVT0040':
            if (qty === 1) {
                total = 100;
            } else {
                requireWeight();
                total = qty * weightKg * 1.50;
            }
            break;

        // New Can-N and Bag-N (81-150)
        case 'VVT0038':
        case 'VVT0041':
            if (qty === 1) {
                total = 200;
            } else {
                requireWeight();
                total = qty * weightKg * 1.50;
            }
            break;

        default:
            return null;
    }

    return Number(total.toFixed(2));
}

function badRequest(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

const round2 = (value) => Number(Number(value || 0).toFixed(2));

// True when this product, at this quantity, is charged per kg.
// (The total changes with the weight only for the per-kg rules.)
function isPerKgPriced(productCode, qty) {
    try {
        return calculateCustomPrice(productCode, qty, 1) !== calculateCustomPrice(productCode, qty, 2);
    } catch {
        return false;
    }
}

/**
 * Price one line of an existing bill that is being edited.
 *
 * - Nothing that affects the price changed -> keep the saved amount.
 * - User typed a price   -> use it (rate per kg for per-kg lines, else per article).
 * - Saved price was set by hand -> keep that rate for the new quantity / weight.
 * - Otherwise            -> same automatic rules as Add Bill.
 *
 * `detail` is the saved row (null for a newly added line).
 */
function priceEditedLine({ line, detail, product }) {
    const itemId = Number(line.item_id ?? detail?.item_id);
    const quantity = Number(line.quantity ?? detail?.quantity);
    const weightKg = Number(line.weight_kg ?? detail?.weight_kg ?? 0);

    if (!Number.isInteger(quantity) || quantity <= 0) {
        throw badRequest('Quantity must be a positive whole number');
    }
    if (!Number.isFinite(weightKg) || weightKg < 0) {
        throw badRequest('Weight must be zero or greater');
    }

    const code = product?.item_code;
    const isCustom = CUSTOM_PRODUCT_CODES.includes(code);
    const perKg = isCustom && isPerKgPriced(code, quantity);
    if (perKg && weightKg <= 0) {
        throw badRequest(`Weight in kg is required for ${code} at this quantity`);
    }

    const amountFor = (price) => round2(quantity * (perKg ? weightKg : 1) * price);
    const automatic = (qty, weight) => {
        try {
            return calculateCustomPrice(code, qty, weight);
        } catch (error) {
            throw badRequest(error.message);
        }
    };

    const sameItem = Boolean(detail) && itemId === Number(detail.item_id);
    const unchanged = sameItem
        && quantity === Number(detail.quantity)
        && weightKg === Number(detail.weight_kg || 0);

    // A typed price only applies while the line is still charged the same way.
    const typedPrice = line.price_edited === true
        && (line.price_per_kg === undefined || Boolean(line.price_per_kg) === perKg);

    let net;
    if (typedPrice) {
        const price = Number(line.price);
        if (line.price === '' || line.price === null || !Number.isFinite(price) || price < 0) {
            throw badRequest('Price must be zero or greater');
        }
        net = amountFor(price);
    } else if (unchanged) {
        net = round2(detail.net_amount);
    } else if (isCustom) {
        const oldQty = Number(detail?.quantity || 0);
        const oldWeight = Number(detail?.weight_kg || 0);
        let savedByHand = false;
        if (sameItem && oldQty > 0 && isPerKgPriced(code, oldQty) === perKg && (!perKg || oldWeight > 0)) {
            try {
                savedByHand = Math.abs(
                    calculateCustomPrice(code, oldQty, oldWeight) - Number(detail.net_amount || 0)
                ) > 0.01;
            } catch {
                savedByHand = true;
            }
        }
        net = savedByHand
            ? amountFor(round2(Number(detail.net_amount) / (oldQty * (perKg ? oldWeight : 1))))
            : automatic(quantity, weightKg);
    } else {
        const price = Number(sameItem ? detail.unit_price : line.price);
        if (!Number.isFinite(price) || price < 0) {
            throw badRequest('Price must be zero or greater');
        }
        net = amountFor(price);
    }

    // GST: use the edited rate, otherwise keep the rate already on the line.
    const oldNet = Number(detail?.net_amount || 0);
    let cgstRate = oldNet > 0 ? Number(detail.cgst_amount || 0) / oldNet : 0;
    let sgstRate = oldNet > 0 ? Number(detail.sgst_amount || 0) / oldNet : 0;
    if (line.gst_rate !== undefined && line.gst_rate !== null) {
        const gst = Number(line.gst_rate);
        if (line.gst_rate === '' || !Number.isFinite(gst) || gst < 0 || gst > 100) {
            throw badRequest('GST % must be between 0 and 100');
        }
        cgstRate = gst / 200;
        sgstRate = gst / 200;
    }
    const cgst = round2(net * cgstRate);
    const sgst = round2(net * sgstRate);

    return {
        item_id: itemId,
        quantity,
        weight_kg: weightKg,
        unit_price: round2(net / quantity),
        net_amount: net,
        cgst_amount: cgst,
        sgst_amount: sgst,
        total_amount: round2(net + cgst + sgst),
        per_kg: perKg,
        price: round2(net / (quantity * (perKg ? weightKg : 1))),
    };
}

async function processBillItems(items = [], selectedBillType) {
    let sub_total = 0;
    let grand_total = 0;

    const processedItems = [];

    for (const cartItem of items) {
        const qty = Number(cartItem.quantity);
        const weightKg = Number(cartItem.weight_kg ?? 0);

        if (!Number.isInteger(qty) || qty <= 0) {
            throw new Error('Quantity must be a positive integer');
        }

        if (!Number.isFinite(weightKg) || weightKg < 0) {
            throw new Error('Weight must be zero or greater');
        }

        const product = await ItemMaster.findOne({
            where: {
                item_id: cartItem.item_id,
                ...activeWhere(),
            },
        });

        if (!product) {
            throw new Error(`Active product not found: ${cartItem.item_id}`);
        }

        const productCode = product.item_code;
        const isCustomProduct = CUSTOM_PRODUCT_CODES.includes(productCode);

        let unitPrice = Number(cartItem.unit_price ?? 0);
let totalItemPrice;

if (isCustomProduct) {
    totalItemPrice = calculateCustomPrice(productCode, qty, weightKg);
    unitPrice = totalItemPrice / qty;
} else {
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error('Unit price must be zero or greater');
    }

    totalItemPrice = unitPrice * qty;
}

        const netAmt = Number(totalItemPrice.toFixed(2));

        sub_total += netAmt;
        grand_total += netAmt;

        processedItems.push({
            item_id: product.item_id,
            quantity: qty,
            unit_price: Number(unitPrice.toFixed(2)),
            weight_kg: weightKg,
            uom: String(cartItem.uom || product.uom || '').trim().slice(0, 20) || null,
            net_amount: netAmt,
            cgst_amount: 0,
            sgst_amount: 0,
            total_amount: netAmt,
            status: 1,
        });
    }

    return {
        sub_total: Number(sub_total.toFixed(2)),
        cgst_total: 0,
        sgst_total: 0,
        grand_total: Number(grand_total.toFixed(2)),
        processedItems,
    };
}

function mapBillItems(details = []) {
    return details.map((detail) => ({
        bill_detail_id: detail.bill_detail_id,
        item_id: detail.item_id,
        item_code: detail.item?.item_code || '',
        per_kg: Number(detail.weight_kg) > 0
            && isPerKgPriced(detail.item?.item_code, Number(detail.quantity)),
        quantity: detail.quantity,
        unit_price: detail.unit_price,
        weight_kg: detail.weight_kg,
        net_amount: detail.net_amount,
        cgst_amount: detail.cgst_amount,
        sgst_amount: detail.sgst_amount,
        total_amount: detail.total_amount,
        productName: detail.item?.item_name,
        uom: detail.uom || detail.item?.uom || '',
    }));
}

async function createBillDetails(billId, processedItems, transaction) {
    if (!Array.isArray(processedItems)) {
        throw new Error(
            'processedItems must be an array. Check processBillItems() in billing.js.'
        );
    }

    if (processedItems.length === 0) {
        throw new Error('At least one bill item is required');
    }

    await BillingDetails.bulkCreate(
        processedItems.map((item) => ({
            ...item,
            bill_id: billId,
        })),
        { transaction }
    );
}

module.exports = {
    processBillItems,
    priceEditedLine,
    badRequest,
    mapBillItems,
    createBillDetails,
};