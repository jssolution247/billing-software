// Pricing helpers shared by Add Bill, Edit Bill and the printed receipts.

// True when the product, at this quantity, is charged per kg (not per piece).
export const isWeightBasedProduct = (productCode, qty) => {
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
