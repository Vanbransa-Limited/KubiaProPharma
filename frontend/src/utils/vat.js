export const UK_VAT_PERCENTAGES = {
  standard: 16,
  reduced: 5,
  zero: 0,
  exempt: 0,
};

export const UK_VAT_LABELS = {
  standard: "Standard (16%)",
  reduced: "Reduced (5%)",
  zero: "Zero-rated (0%)",
  exempt: "Exempt",
};

export function getVatPercentage(ukVatRate) {
  return UK_VAT_PERCENTAGES[ukVatRate] ?? 0;
}

export function getEffectiveTaxRate(product) {
  if (!product) return 0;
  if (product.tax_rate != null && product.tax_rate > 0) return product.tax_rate;
  return getVatPercentage(product.uk_vat_rate || "standard");
}

export function calculateVatAmount(unitPrice, quantity, product) {
  const rate = getEffectiveTaxRate(product);
  return (unitPrice * rate) / 100 * (quantity || 1);
}