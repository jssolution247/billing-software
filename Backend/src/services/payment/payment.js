
const { Billing, BillingPayment } = require("../../models");
const { getAll } = require("../../utils/queryFilter");
const { STATUS, activeWhere } = require("../../utils/status");

const PAYMENT_FILTER_FIELDS = [
  "payment_id",
  "bill_id",
  "payment_method",
  "transaction_reference",
  "note",
];

const LIKE_FIELDS = ["payment_method", "transaction_reference", "note"];

async function listPayments(query = {}) {
  return getAll(BillingPayment, query, {
    allowedFields: PAYMENT_FILTER_FIELDS,
    likeFields: LIKE_FIELDS,
    order: [["payment_id", "DESC"]],
  });
}

// Recalculate a bill's payment status using its active payments.
async function updatePaymentStatus(bill_id) {
  const bill = await Billing.findOne({
    where: activeWhere({ bill_id }),
  });

  if (!bill) {
    throw new Error(`Bill ${bill_id} was not found.`);
  }

  const totalPaid =
    Number(
      await BillingPayment.sum("amount_paid", {
        where: activeWhere({ bill_id }),
      })
    ) || 0;

  // Adjust grand_total if your Billing model uses another total field.
  const billTotal = Number(bill.grand_total);

  if (!Number.isFinite(billTotal)) {
    throw new Error(`Could not determine the total for bill ${bill_id}.`);
  }

  let payment_status = "Pending";

  if (totalPaid >= billTotal) {
    payment_status = "Paid";
  } else if (totalPaid > 0) {
    payment_status = "Partial";
  }

  await Billing.update(
    { payment_status },
    { where: activeWhere({ bill_id }) }
  );

  return {
    total_amount: billTotal,
    amount_paid: totalPaid,
    pending: Math.max(0, billTotal - totalPaid),
    payment_status,
  };
}

async function createPayment(body) {
  const {
    bill_id,
    amount_paid,
    payment_method,
    transaction_reference,
    payment_date,
    note,
  } = body;

  const amount = Number(amount_paid);

  if (!bill_id || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("A valid bill and positive payment amount are required.");
  }

  const trimmedNote = String(note || "").trim();
  if (!trimmedNote) {
    throw new Error("Note is required.");
  }

  const bill = await Billing.findOne({
    where: activeWhere({ bill_id }),
  });

  if (!bill) {
    throw new Error(`Bill ${bill_id} was not found.`);
  }

  const billTotal = Number(bill.grand_total);

  if (!Number.isFinite(billTotal)) {
    throw new Error(`Could not determine the total for bill ${bill_id}.`);
  }

  const alreadyPaid =
    Number(
      await BillingPayment.sum("amount_paid", {
        where: activeWhere({ bill_id }),
      })
    ) || 0;

  const pending = Math.max(0, billTotal - alreadyPaid);

  if (amount > pending) {
    throw new Error(
      `Payment exceeds the pending balance of ${pending.toFixed(2)} for bill ${bill_id}.`
    );
  }

  const payment = await BillingPayment.create({
    bill_id,
    amount_paid: amount,
    payment_method: payment_method || "Cash",
    transaction_reference: transaction_reference || "",
    note: trimmedNote,
    payment_date: payment_date || new Date(),
    status: STATUS.ACTIVE,
  });

  const updatedBill = await updatePaymentStatus(bill_id);

  return {
    payment_id: payment.payment_id,
    bill_id: Number(bill_id),
    paid_this_payment: amount,
    note: trimmedNote,
    ...updatedBill,
  };
}

async function createBulkPayment(body) {
  const {
    payments,
    payment_method,
    transaction_reference,
    payment_date,
    note,
  } = body;

  const trimmedNote = String(note || "").trim();
  if (!trimmedNote) {
    throw new Error("Note is required.");
  }

  if (!Array.isArray(payments) || payments.length === 0) {
    throw new Error("Select at least one bill.");
  }

  const billIds = payments.map((payment) => Number(payment.bill_id));

  if (
    billIds.some((id) => !Number.isInteger(id) || id <= 0) ||
    new Set(billIds).size !== billIds.length
  ) {
    throw new Error("Each selected bill must have a unique, valid ID.");
  }

  // Validate every amount and balance before recording any payment.
  const validatedPayments = [];

  for (const item of payments) {
    const amount = Number(item.amount_paid);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Every payment amount must be greater than zero.");
    }

    const bill = await Billing.findOne({
      where: activeWhere({ bill_id: Number(item.bill_id) }),
    });

    if (!bill) {
      throw new Error(`Bill ${item.bill_id} was not found.`);
    }

    const billTotal = Number(bill.grand_total);

    if (!Number.isFinite(billTotal)) {
      throw new Error(`Could not determine the total for bill ${item.bill_id}.`);
    }

    const alreadyPaid =
      Number(
        await BillingPayment.sum("amount_paid", {
          where: activeWhere({ bill_id: Number(item.bill_id) }),
        })
      ) || 0;

    const pending = Math.max(0, billTotal - alreadyPaid);

    if (amount > pending) {
      throw new Error(
        `Payment for bill ${item.bill_id} exceeds its pending balance of ${pending.toFixed(2)}.`
      );
    }

    validatedPayments.push({
      bill_id: Number(item.bill_id),
      amount_paid: amount,
    });
  }

  const results = [];
  let total_paid = 0;

  for (const item of validatedPayments) {
    const result = await createPayment({
      ...item,
      payment_method,
      transaction_reference,
      payment_date,
      note: String(item.note || trimmedNote).trim(),
    });

    results.push(result);
    total_paid += item.amount_paid;
  }

  return {
    total_paid,
    bills: results,
  };
}

module.exports = {
  listPayments,
  createPayment,
  createBulkPayment,
};
