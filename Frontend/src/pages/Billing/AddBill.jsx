
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useFeedback } from "../../components/Feedback";
import { api } from "../../api/client";
import "./AddBill.css";

const emptyItem = {
  item_id: "",
  productCode: "",
  productName: "",
  qty: "1",
  uom: "Nos",
  price: "",
  kg: "0",
  gst: "0",
  tiers: [],
  basePrice: 0,
  priceEdited: false,
  isEditable: true,
};

const CUSTOM_PRODUCT_CODES = [
  "VVT0001", "VVT0002", "VVT0003", "VVT0004",
  "VVT0005", "VVT0006", "VVT0007", "VVT0008",
  "VVT0016", "VVT0017", "VVT0018", "VVT0019",
  "VVT0020", "VVT0021", "VVT0022", "VVT0023",
  "VVT0032", "VVT0033", "VVT0034", "VVT0035",
  "VVT0036", "VVT0037", "VVT0038", "VVT0039",
  "VVT0040", "VVT0041", "VVT0042", "VVT0043",
];


const isWeightBasedProduct = (productCode, qty) => {
  const quantity = Number(qty) || 0;

  // These products always calculate using quantity only.
  if (
    [
      "VVT0001",
      "VVT0005",
      "VVT0016",
      "VVT0017",
      "VVT0018",
      "VVT0019",
      "VVT0020",
      "VVT0021",
      "VVT0022",
      "VVT0023",
      "VVT0032",
      "VVT0034",
    ].includes(productCode)
  ) {
    return false;
  }

  if (["VVT0002", "VVT0006"].includes(productCode)) {
    return quantity >= 3;
  }

  if (
    ["VVT0003", "VVT0004", "VVT0007", "VVT0008"].includes(productCode)
  ) {
    return quantity >= 2;
  }

  if (["VVT0036", "VVT0039"].includes(productCode)) {
    return quantity >= 3;
  }

  if (
    ["VVT0037", "VVT0038", "VVT0040", "VVT0041"].includes(productCode)
  ) {
    return quantity >= 2;
  }

  return [
    "VVT0033",
    "VVT0035",
    "VVT0042",
    "VVT0043",
  ].includes(productCode);
};


const calculateProductPrice = (productCode, qty, weightKg) => {
  const quantity = Number(qty) || 0;
  const weight = Number(weightKg) || 0;

  if (quantity <= 0) {
    return { price: 0, total: 0 };
  }

  let total = 0;

  switch (productCode) {
    case "VVT0001":
    case "VVT0005":
      if (quantity === 1) total = 50;
      else if (quantity <= 4) total = quantity * 40;
      else total = quantity * 30;
      break;

    case "VVT0002":
    case "VVT0006":
      if (quantity <= 2) total = quantity * 70;
      else total = quantity * weight * 1.25;
      break;

    case "VVT0003":
    case "VVT0007":
      if (quantity === 1) total = 100;
      else total = quantity * weight * 1.25;
      break;

    case "VVT0004":
    case "VVT0008":
      if (quantity === 1) total = 200;
      else total = quantity * weight * 1.25;
      break;

    case "VVT0016":
      total = 300 + (quantity * 0.30);
      break;

    case "VVT0017":
      total = 400 + (quantity * 0.30);
      break;

    case "VVT0018":
      total = 700 + (quantity * 0.30);
      break;

    case "VVT0019":
      total = 800 + (quantity * 0.30);
      break;

    case "VVT0020":
      total = 400 + (quantity * 1.00);
      break;

    case "VVT0021":
      total = 400 + (quantity * 10);
      break;

    case "VVT0022":
      total = 250 + (quantity * 10);
      break;

    case "VVT0023":
      total = quantity * 10;
      break;

    case "VVT0032":
    case "VVT0034":
      total = quantity * 25;
      break;

    case "VVT0033":
    case "VVT0035":
    case "VVT0042":
    case "VVT0043":
      total = quantity * weight * 1.25;
      break;

    case "VVT0036":
    case "VVT0039":
      if (quantity === 1) total = 70;
      else if (quantity === 2) total = 140;
      else total = quantity * weight * 1.50;
      break;

    case "VVT0037":
    case "VVT0040":
      if (quantity === 1) total = 100;
      else total = quantity * weight * 1.50;
      break;

    case "VVT0038":
    case "VVT0041":
      if (quantity === 1) total = 200;
      else total = quantity * weight * 1.50;
      break;

    default:
      return { price: 0, total: 0 };
  }

  total = Number(total.toFixed(2));

  return {
    price: Number((total / quantity).toFixed(2)),
    total,
  };
};

function AddBill() {
  const navigate = useNavigate();
  const { toast } = useFeedback();

  const [customers, setCustomers] = useState([]);

  const [selectedBillCustomer, setSelectedBillCustomer] = useState("from");
  const [fromCustomerSearch, setFromCustomerSearch] = useState("");
  const [toCustomerSearch, setToCustomerSearch] = useState("");

  const [fromCustomerId, setFromCustomerId] = useState("");
  const [toCustomerId, setToCustomerId] = useState("");

  const [showFromDropdown, setShowFromDropdown] = useState(false);
  const [showToDropdown, setShowToDropdown] = useState(false);

  const fromCustomerRef = useRef(null);
  const toCustomerRef = useRef(null);

  const [inventoryItems, setInventoryItems] = useState([]);
  const [activeProductIndex, setActiveProductIndex] = useState(null);
  const [productSearchQueries, setProductSearchQueries] = useState({});
  const [localLoadingCharges, setLocalLoadingCharges] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [saving, setSaving] = useState(false);
  const isSubmittingRef = useRef(false);

  const [form, setForm] = useState({
    customer_id: "",
    fromCustomer: "VETRIVELVAN TRANSPORT",
    billNumber: "",
    invoiceNumber: "",
    billDate: new Date().toLocaleDateString("en-GB"),
  });

  const [items, setItems] = useState([{ ...emptyItem }]);

  // Load customers, bill number and products.
  useEffect(() => {
    api("/api/customers")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setCustomers(data.customers || []);
        }
      })
      .catch((err) => console.error("Error fetching customers:", err));

    api("/api/bills/next-number")
      .then(async (res) => {
        const data = await res.json();

        if (res.ok && data.success) {
          const nextNumber = Number(data.nextBillNumber);
          const formattedBillNumber = `VVT-${String(nextNumber).padStart(4, "0")}`;

          setForm((prev) => ({
            ...prev,
            billNumber: formattedBillNumber,
          }));
        }
      })
      .catch((err) => {
        console.error("Error fetching next bill number:", err);
      });

    api("/api/items")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setInventoryItems(data.items || []);
        }
      })
      .catch((err) => console.error("Error fetching items:", err));
  }, []);

  // Close customer dropdowns when clicking outside.
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        fromCustomerRef.current &&
        !fromCustomerRef.current.contains(event.target)
      ) {
        setShowFromDropdown(false);
      }

      if (
        toCustomerRef.current &&
        !toCustomerRef.current.contains(event.target)
      ) {
        setShowToDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filterCustomers = (search) => {
    const query = (search || "").toLowerCase();

    return customers.filter(
      (customer) =>
        (customer.customer_name || "").toLowerCase().includes(query) ||
        (customer.customer_code || "").toLowerCase().includes(query) ||
        (customer.phone || "").toLowerCase().includes(query)
    );
  };

  const filteredFromCustomers = filterCustomers(fromCustomerSearch);
  const filteredToCustomers = filterCustomers(toCustomerSearch);

  const handleFormChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  // Existing tier pricing.
  const resolvePriceForQty = (qty, tiers, fallback) => {
    const quantity = Number(qty) || 1;

    if (tiers && tiers.length > 0) {
      const matchedTier = tiers.find(
        (tier) =>
          quantity >= Number(tier.min_qty) &&
          quantity <= Number(tier.max_qty)
      );

      if (matchedTier) {
        return Number(matchedTier.total_price);
      }
    }

    return Number(fallback ?? 0);
  };

  // Select product.
  const handleProductSelect = (index, prod) => {
    const updatedItems = [...items];
    const currentItem = updatedItems[index];
    const tiers = prod.tiers || [];

    const productCode = prod.item_code || prod.code || "N/A";
    const productName = prod.item_name || prod.name || "Unknown Product";

    const initialQty = Number(currentItem.qty || 1);
    const initialWeight = Number(currentItem.kg || 0);

    const fallbackPrice = Number(
      prod.total_price ?? prod.sellingPrice ?? prod.mrp ?? 0
    );

    const isCustomProduct = CUSTOM_PRODUCT_CODES.includes(productCode);

    const customResult = isCustomProduct
      ? calculateProductPrice(productCode, initialQty, initialWeight)
      : null;

    const unitPrice = isCustomProduct
      ? customResult.price
      : resolvePriceForQty(initialQty, tiers, fallbackPrice);

    const productUom = String(
      prod.uom || prod.UOM || "Nos"
    ).trim();

    updatedItems[index] = {
      ...currentItem,
      item_id: prod.item_id || prod.id,
      productCode,
      productName: `${productName} (${productCode})`,
      price: unitPrice,
      gst: "0",
      uom: productUom,
      tiers,
      basePrice: fallbackPrice,
      priceEdited: false,
      isEditable: true,
    };

    setItems(
      index === items.length - 1
        ? [...updatedItems, { ...emptyItem }]
        : updatedItems
    );

    setProductSearchQueries((prev) => ({
      ...prev,
      [index]: `${productName} (${productCode})`,
    }));

    setActiveProductIndex(null);
  };

  // Update quantity, weight, price and GST.
  const handleItemChange = (index, field, value) => {
    setItems((prevItems) =>
      prevItems.map((currentItem, currentIndex) => {
        if (currentIndex !== index) return currentItem;

        const item = { ...currentItem, [field]: value };

        if (field === "price") {
          item.priceEdited = true;
        }

        if (field === "gst") {
          item.gst = "0";
        }

        if (
          field === "qty" &&
          !item.priceEdited
        ) {
          if (CUSTOM_PRODUCT_CODES.includes(item.productCode)) {
            const result = calculateProductPrice(
              item.productCode,
              item.qty,
              item.kg
            );

            item.price = result.price;
          } else {
            item.price = resolvePriceForQty(
              value,
              item.tiers,
              item.basePrice
            );
          }
        }

        // Recalculate automatic custom price when weight changes,
        // but only if the user has not manually edited the price.
        if (
          field === "kg" &&
          !item.priceEdited &&
          CUSTOM_PRODUCT_CODES.includes(item.productCode)
        ) {
          const result = calculateProductPrice(
            item.productCode,
            item.qty,
            item.kg
          );

          item.price = result.price;
        }

        return item;
      })
    );
  };

  const removeItem = (index) => {
    if (items.length === 1) {
      setItems([{ ...emptyItem }]);
      setProductSearchQueries({});
      return;
    }

    setItems((prev) => prev.filter((_, i) => i !== index));

    setProductSearchQueries((prev) => {
      const updated = {};

      Object.entries(prev).forEach(([key, value]) => {
        const oldIndex = Number(key);

        if (oldIndex < index) {
          updated[oldIndex] = value;
        }

        if (oldIndex > index) {
          updated[oldIndex - 1] = value;
        }
      });

      return updated;
    });
  };

 // Calculate final total.
const getItemTotal = (item) => {
  if (
    CUSTOM_PRODUCT_CODES.includes(item.productCode) &&
    !item.priceEdited
  ) {
    return calculateProductPrice(
      item.productCode,
      Number(item.qty || 0),
      Number(item.kg || 0)
    ).total;
  }

  // Use editable unit price for normal or manually edited products.
  return Number(
    (
      Number(item.qty || 0) *
      Number(item.price || 0)
    ).toFixed(2)
  );
};

const filledItems = items.filter(
  (item) =>
    item.productName &&
    item.item_id &&
    Number(item.qty) > 0
);

const totalAmount = filledItems.reduce(
  (sum, item) => sum + getItemTotal(item),
  0
);
  const totalGST = 0;
  const discountAmount = Math.max(0, Number(discount) || 0);
  const localLoadingChargesAmount = Math.max(0, Number(localLoadingCharges) || 0);
  const totalBeforeDiscount = totalAmount + totalGST + localLoadingChargesAmount;
  const grandTotal = Math.max(
    0,
    Number((totalBeforeDiscount - discountAmount).toFixed(2))
  );

  // Save bill.
  const handleSaveBill = async () => {
    if (isSubmittingRef.current || saving) return;

    const billCustomerId =
      selectedBillCustomer === "from" ? fromCustomerId : toCustomerId;

    if (!billCustomerId) {
      toast.warning(
        `Please select a valid ${
          selectedBillCustomer === "from" ? "From" : "To"
        } Customer.`
      );
      return;
    }

    if (filledItems.length === 0) {
      toast.warning("Please select at least one valid product.");
      return;
    }

    const invalidQuantity = filledItems.find(
      (item) =>
        !Number.isInteger(Number(item.qty)) ||
        Number(item.qty) <= 0
    );

    if (invalidQuantity) {
      toast.warning("Quantity must be a positive whole number.");
      return;
    }

    const invalidPrice = filledItems.find(
      (item) =>
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0
    );

    if (invalidPrice) {
      toast.warning("Please enter a valid product price.");
      return;
    }

    const invalidWeight = filledItems.find(
      (item) =>
        isWeightBasedProduct(item.productCode, item.qty) &&
        Number(item.kg) <= 0
    );

    if (invalidWeight) {
      toast.warning(
        `Enter a weight greater than zero for ${invalidWeight.productCode} at this quantity.`
      );
      return;
    }

    // Existing quantity range validation.
    const invalidGoatWet = filledItems.find((item) => {
      const quantity = Number(item.qty);

      switch (item.productCode) {
        case "VVT0016":
          return quantity < 1 || quantity > 100;

        case "VVT0017":
          return quantity < 101 || quantity > 200;

        case "VVT0018":
          return quantity < 201 || quantity > 300;

        case "VVT0019":
          return quantity < 301 || quantity > 400;

        case "VVT0020":
          return quantity <= 400;

        default:
          return false;
      }
    });

    if (invalidGoatWet) {
      toast.warning(
        `${invalidGoatWet.productCode} quantity is outside its configured range.`
      );
      return;
    }

    const trimmedInvoiceNumber = String(form.invoiceNumber || "").trim();
    if (!trimmedInvoiceNumber) {
      toast.warning("Please enter an Invoice Number.");
      return;
    }

    if (!Number.isFinite(Number(localLoadingCharges)) || Number(localLoadingCharges) < 0) {
      toast.warning("Local / loading charges must be a valid non-negative amount.");
      return;
    }

    if (!Number.isFinite(Number(discount)) || Number(discount) < 0) {
      toast.warning("Discount must be a valid non-negative amount.");
      return;
    }

    if (discountAmount > totalBeforeDiscount) {
      toast.warning("Discount cannot exceed the total bill amount.");
      return;
    }

    isSubmittingRef.current = true;
    setSaving(true);

    try {
      const response = await api("/api/bills", {
        method: "POST",
        body: JSON.stringify({
          customer_id: billCustomerId,
          bill_type: "without_gst",
          invoice_number: trimmedInvoiceNumber,
          local_loading_charges: localLoadingChargesAmount,
          discount: discountAmount,
          items: filledItems.map((item) => ({
            item_id: item.item_id,
            quantity: Number(item.qty),
            unit_price: Number(item.price),
            weight_kg: Number(item.kg || 0),
            gst: 0,
          })),
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        toast.success("Bill generated successfully!");
        navigate("/billing");
        return;
      } else {
        toast.error(
          "Failed to generate bill: " +
            (data.error || data.message || "Unknown error")
        );
      }
    } catch (error) {
      console.error("Error connecting to backend:", error);
      toast.error("Could not connect to the backend server.");
    }

    isSubmittingRef.current = false;
    setSaving(false);
  };

  return (
    <div className="add-bill-page">
      <div className="add-bill-header">
        <div>
          <div className="breadcrumb">
            Billing<span>›</span>Add Billing
          </div>
          <p>Create a new billing record with automated pricing</p>
        </div>

        <button
          type="button"
          className="back-button"
          onClick={() => navigate("/billing")}
        >
          Back
        </button>
      </div>

      <form onSubmit={(e) => e.preventDefault()}>
        <div className="bill-card">
          <h2>Bill Information</h2>

          <div className="bill-info-grid">
            <div
              className="form-field"
              ref={fromCustomerRef}
              style={{ position: "relative" }}
            >
              <label>From Customer</label>

              <input
                type="text"
                placeholder="From Customer"
                value={fromCustomerSearch}
                onChange={(e) => {
                  setFromCustomerSearch(e.target.value);
                  setShowFromDropdown(true);
                  setFromCustomerId("");
                  setForm((prev) => ({ ...prev, customer_id: "" }));
                }}
                onFocus={() => setShowFromDropdown(true)}
                autoComplete="off"
              />

              <div className="customer-label-row">
                <input
                  id="fromCustomerCheckbox"
                  type="checkbox"
                  checked={selectedBillCustomer === "from"}
                  onChange={() => setSelectedBillCustomer("from")}
                />
              </div>

              {showFromDropdown && filteredFromCustomers.length > 0 && (
                <ul className="customer-dropdown">
                  {filteredFromCustomers.map((customer) => (
                    <li
                      key={customer.customer_id}
                      onClick={() => {
                        setFromCustomerId(customer.customer_id);
                        setFromCustomerSearch(
                          `${customer.customer_name} (${
                            customer.customer_code || "No Code"
                          }) - ${customer.phone || "No Phone"}`
                        );
                        setSelectedBillCustomer("from");
                        setShowFromDropdown(false);
                      }}
                    >
                      {customer.customer_name} (Code:{" "}
                      {customer.customer_code || "N/A"}) -{" "}
                      {customer.phone || "No Phone"}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div
              className="form-field"
              ref={toCustomerRef}
              style={{ position: "relative" }}
            >
              <label>To Customer</label>

              <input
                type="text"
                placeholder="Type name, code or phone..."
                value={toCustomerSearch}
                onChange={(e) => {
                  setToCustomerSearch(e.target.value);
                  setShowToDropdown(true);
                  setToCustomerId("");
                  setForm((prev) => ({ ...prev, customer_id: "" }));
                }}
                onFocus={() => setShowToDropdown(true)}
                autoComplete="off"
              />

              <div className="customer-label-row">
                <input
                  id="toCustomerCheckbox"
                  type="checkbox"
                  checked={selectedBillCustomer === "to"}
                  onChange={() => setSelectedBillCustomer("to")}
                />
              </div>

              {showToDropdown && filteredToCustomers.length > 0 && (
                <ul className="customer-dropdown">
                  {filteredToCustomers.map((customer) => (
                    <li
                      key={customer.customer_id}
                      onClick={() => {
                        setToCustomerId(customer.customer_id);
                        setToCustomerSearch(
                          `${customer.customer_name} (${
                            customer.customer_code || "No Code"
                          }) - ${customer.phone || "No Phone"}`
                        );
                        setSelectedBillCustomer("to");
                        setShowToDropdown(false);
                      }}
                    >
                      {customer.customer_name} (Code:{" "}
                      {customer.customer_code || "N/A"}) -{" "}
                      {customer.phone || "No Phone"}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="form-field">
              <label>Bill Number</label>
              <input type="text" value={form.billNumber} readOnly />
            </div>

            <div className="form-field">
              <label htmlFor="invoiceNumber">
                Invoice Number <span style={{ color: "#dc2626" }}>*</span>
              </label>
              <input
                id="invoiceNumber"
                type="text"
                name="invoiceNumber"
                value={form.invoiceNumber}
                onChange={handleFormChange}
                placeholder="Enter invoice number"
                required
              />
            </div>

            <div className="form-field">
              <label>Bill Date</label>
              <input
                type="date"
                name="billDate"
                value={form.billDate}
                onChange={handleFormChange}
                required
              />
            </div>
          </div>
        </div>

        <div className="bill-card">
          <h2>Products</h2>

          <div
            className="product-table-wrapper"
            style={{ overflow: "visible" }}
          >
            <table className="product-table">
              <thead>
                <tr>
                  <th>Product Name &amp; Code</th>
                  <th>Qty</th>
                  <th>UOM</th>
                  <th>Weight (Kg)</th>
                  <th>Price</th>
                  <th>Total Price</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item, index) => {
                  const currentQuery =
                    productSearchQueries[index] ?? item.productName;

                  const matchedProducts = inventoryItems.filter((prod) => {
                    const query = (currentQuery || "").toLowerCase();

                    const name = (
                      prod.item_name ||
                      prod.name ||
                      ""
                    ).toLowerCase();

                    const code = (
                      prod.item_code ||
                      prod.code ||
                      ""
                    ).toLowerCase();

                    return (
                      name.includes(query) ||
                      code.includes(query)
                    );
                  });

                  const productUomOptions = [
                    ...new Set([
                      item.uom,
                      "Nos",
                      "Pc",
                      "PC",
                      "Kg",
                      "Box",
                      "Litre",
                      "art"
                    ].filter(Boolean)),
                  ];

                  return (
                    <tr key={index}>
                      <td style={{ position: "relative", width: "300px" }}>
                        <input
                          type="text"
                          value={currentQuery}
                          placeholder="Search by name or code..."
                          onChange={(e) => {
                            const value = e.target.value;

                            setProductSearchQueries((prev) => ({
                              ...prev,
                              [index]: value,
                            }));

                            handleItemChange(
                              index,
                              "productName",
                              value
                            );

                            setActiveProductIndex(index);
                          }}
                          onFocus={() => setActiveProductIndex(index)}
                          autoComplete="off"
                        />

                        {activeProductIndex === index &&
                          matchedProducts.length > 0 && (
                            <ul className="product-dropdown">
                              {matchedProducts.map((prod) => (
                                <li
                                  key={prod.item_id || prod.id}
                                  onClick={() =>
                                    handleProductSelect(index, prod)
                                  }
                                >
                                  <strong>
                                    {prod.item_name || prod.name}
                                  </strong>{" "}
                                  (Code: {prod.item_code || prod.code || "N/A"})
                                </li>
                              ))}
                            </ul>
                          )}
                      </td>

                      <td>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.qty}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "qty",
                              e.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <select
                          value={item.uom}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "uom",
                              e.target.value
                            )
                          }
                        >
                          {productUomOptions.map((uom) => (
                            <option key={uom} value={uom}>
                              {uom}
                            </option>
                          ))}
                        </select>
                      </td>
                      

                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.kg ?? ""}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "kg",
                              e.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.price ?? ""}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "price",
                              e.target.value
                            )
                          }
                        />
                      </td>

                      

                      <td>₹ {getItemTotal(item).toFixed(2)}</td>

                      <td>
                        <button
                          type="button"
                          className="remove-button"
                          onClick={() => removeItem(index)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bill-summary">
          <div className="summary-row">
            <span>Total Amount</span>
            <strong>₹ {totalAmount.toFixed(2)}</strong>
          </div>

          {/* <div className="summary-row">
            <span>GST</span>
            <strong>₹ {totalGST.toFixed(2)}</strong>
          </div> */}

          <div className="summary-row">
            <label htmlFor="discount">Discount (₹)</label>
            <input
              id="discount"
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="Enter discount amount"
            />
          </div>

          <div className="summary-row">
            <label htmlFor="localLoadingCharges">Local / Loading Charges</label>
            <input
              id="localLoadingCharges"
              type="number"
              min="0"
              step="0.01"
              value={localLoadingCharges}
              onChange={(e) => setLocalLoadingCharges(e.target.value)}
              placeholder="Enter local / loading charges"
            />
          </div>

          <div className="summary-row grand-total">
            <span>Grand Total</span>
            <strong>₹ {grandTotal.toFixed(2)}</strong>
          </div>
        </div>

        <div
          className="form-buttons"
          style={{
            display: "flex",
            gap: "15px",
            justifyContent: "flex-end",
            marginTop: "20px",
          }}
        >
          <button
            type="button"
            className="cancel-button"
            onClick={() => navigate("/billing")}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="button"
            className="save-button"
            onClick={handleSaveBill}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Bill"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AddBill;
