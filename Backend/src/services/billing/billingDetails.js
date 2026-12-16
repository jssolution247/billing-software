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
        quantity: detail.quantity,
        unit_price: detail.unit_price,
        weight_kg: detail.weight_kg,
        net_amount: detail.net_amount,
        cgst_amount: detail.cgst_amount,
        sgst_amount: detail.sgst_amount,
        total_amount: detail.total_amount,
        productName: detail.item?.item_name,
        uom: detail.item?.uom || detail.item?.unit || '',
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
    mapBillItems,
    createBillDetails,
};