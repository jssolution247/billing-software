
const { Op } = require("sequelize");

const {
  Billing,
  Customer,
  CompanyMaster,
  Expense,
  ExpenseCategory,
  UserSalary,
  Employee
} = require("../../models");
const { activeWhere } = require("../../utils/status");

async function getReportCompanies() {
  const [masterCompanies, customerCompanies] = await Promise.all([
    CompanyMaster.findAll({
      where: { status: 1 },
      attributes: ["company_id", "company_name"],
      order: [["company_name", "ASC"]],
    }),
    Customer.findAll({
      where: {
        company_name: {
          [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: "" }],
        },
      },
      attributes: ["company_name"],
      group: ["company_name"],
      order: [["company_name", "ASC"]],
    }),
  ]);

  const seen = new Set();
  const companies = [];

  for (const company of masterCompanies) {
    const name = String(company.company_name || "").trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      companies.push({
        company_id: company.company_id,
        company_name: name,
      });
    }
  }

  for (const customer of customerCompanies) {
    const name = String(customer.company_name || "").trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      companies.push({
        company_id: null,
        company_name: name,
      });
    }
  }

  companies.sort((a, b) => a.company_name.localeCompare(b.company_name));
  return companies;
}

async function getBillingReport(filters = {}) {
  const {
    fromDate,
    toDate,
    customer_id,
    from_customer_id,
    to_customer_id,
    company_name,
    to_company,
    payment_status,
  } = filters;

  const where = {};

  // Date filter
  if (fromDate || toDate) {
    where.bill_date = {};

    if (fromDate) {
      where.bill_date[Op.gte] = new Date(`${fromDate}T00:00:00`);
    }

    if (toDate) {
      where.bill_date[Op.lte] = new Date(`${toDate}T23:59:59`);
    }
  }

  // From / To (Customer Name) filter
  const customerIds = [];

  const effectiveFromId = from_customer_id || customer_id;
  if (effectiveFromId) {
    const id = Number(effectiveFromId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid customer selected");
    }

    customerIds.push(id);
  }

  if (to_customer_id) {
    const id = Number(to_customer_id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid To customer selected");
    }

    customerIds.push(id);
  }

  if (customerIds.length === 1) {
    where.customer_id = customerIds[0];
  } else if (customerIds.length > 1) {
    where.customer_id = { [Op.in]: customerIds };
  }

  // To (Company Name) filter on Customer
  const effectiveCompany = String(company_name || to_company || "").trim();
  const customerInclude = {
    model: Customer,
    as: "customer",
  };

  if (effectiveCompany) {
    customerInclude.where = {
      company_name: {
        [Op.like]: `%${effectiveCompany}%`,
      },
    };
    customerInclude.required = true;
  }

  // Payment status dropdown filter
  if (payment_status) {
    const normalizedStatus = String(payment_status).trim().toLowerCase();

    if (normalizedStatus === "paid") {
      where.payment_status = "Paid";
    } else if (normalizedStatus === "pending") {
      where.payment_status = {
        [Op.or]: [
          { [Op.in]: ["Pending", "Partial"] },
          { [Op.is]: null }
        ]
      };
    } else if (normalizedStatus !== "all") {
      throw new Error("Invalid payment status selected");
    }
  }

  return Billing.findAll({
    where,
    include: [customerInclude],
    order: [["bill_date", "DESC"]]
  });
}

async function getExpensesReport(filters = {}) {
  const { fromDate, toDate, category_id } = filters;

  const where = {};

  // Date filter
  if (fromDate || toDate) {
    where.expense_date = {};

    if (fromDate) {
      where.expense_date[Op.gte] = fromDate;
    }

    if (toDate) {
      where.expense_date[Op.lte] = toDate;
    }
  }

  // Expense category dropdown filter
  if (category_id) {
    const id = Number(category_id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid expense category selected");
    }

    where.category_id = id;
  }

  return Expense.findAll({
    where,
    include: [
      {
        model: ExpenseCategory,
        as: "category"
      }
    ],
    order: [["expense_date", "DESC"]]
  });
}

async function getSalaryReport(filters = {}) {
  const { fromDate, toDate, employee_id, salary_type } = filters;

  const where = activeWhere();

  if (fromDate || toDate) {
    where.salary_date = {};

    if (fromDate) {
      where.salary_date[Op.gte] = fromDate;
    }

    if (toDate) {
      where.salary_date[Op.lte] = toDate;
    }
  }

  if (employee_id) {
    const id = Number(employee_id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid employee selected");
    }
    where.employee_id = id;
  }

  if (salary_type) {
    where.salary_type = String(salary_type).trim();
  }

  const rows = await UserSalary.findAll({
    where,
    include: [
      {
        model: Employee,
        as: "employeeRecord",
        required: false,
        attributes: ["employee_id", "employee_name"]
      }
    ],
    order: [["salary_date", "DESC"], ["salary_id", "DESC"]]
  });

  return rows.map((row) => {
    const plain = row.get({ plain: true });
    return {
      salary_id: plain.salary_id,
      salary_date: plain.salary_date,
      employee_id: plain.employee_id,
      employee_name: plain.employee_name || plain.employeeRecord?.employee_name || "-",
      salary_type: plain.salary_type,
      advance_amount: Number(plain.advance_amount || 0),
      place: plain.place || "",
      wages: Number(plain.wages || 0),
      over_time: Number(plain.over_time || 0),
      salary: Number(plain.salary || 0),
      sub_total: Number(plain.sub_total || 0)
    };
  });
}

module.exports = {
  getReportCompanies,
  getBillingReport,
  getExpensesReport,
  getSalaryReport
};
