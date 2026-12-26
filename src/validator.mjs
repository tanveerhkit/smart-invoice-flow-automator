/**
 * Business-rule validation, duplicate key detection, and approval routing.
 */

export function makeInvoiceKey(vendor, invoiceNumber) {
  const v = (vendor || "").trim().toLowerCase().replace(/\s+/g, " ");
  const n = (invoiceNumber || "").trim().toUpperCase();
  return `${v}::${n}`;
}

/**
 * Evaluate extracted invoice fields against AP controls.
 * @param {object} invoice
 * @param {Set<string>} existingKeys
 * @param {object} [options]
 */
export function evaluateInvoice(invoice, existingKeys, options = {}) {
  const minConfidence = options.minConfidence ?? 0.8;
  const highValueThreshold = options.highValueThreshold ?? 2500;
  const reasons = [];

  if (invoice.docType !== "Invoice") {
    return {
      status: "NON_INVOICE",
      reasons: [`Document classified as '${invoice.docType}', expected 'Invoice'`],
      approverTier: null,
      invoiceKey: null,
    };
  }

  for (const field of ["vendor", "invoiceNumber", "invoiceDate"]) {
    if (!invoice[field]) {
      reasons.push(`Missing mandatory field: ${field}`);
    }
  }

  if (invoice.total === null || Number.isNaN(invoice.total) || invoice.total <= 0) {
    reasons.push("Total amount must be a positive number");
  }

  if (invoice.confidence < minConfidence) {
    reasons.push(`Extraction confidence ${invoice.confidence.toFixed(2)} below ${minConfidence.toFixed(2)}`);
  }

  if (invoice.subtotal !== null && invoice.tax !== null && invoice.total !== null) {
    const expected = Number((invoice.subtotal + invoice.tax).toFixed(2));
    const delta = Math.abs(expected - invoice.total);
    if (delta > 0.02) {
      reasons.push(
        `Arithmetic mismatch: subtotal (${invoice.subtotal.toFixed(2)}) + tax (${invoice.tax.toFixed(2)}) = ${expected.toFixed(2)}, but total is ${invoice.total.toFixed(2)}`
      );
    }
  }

  const key = makeInvoiceKey(invoice.vendor, invoice.invoiceNumber);
  if (invoice.vendor && invoice.invoiceNumber && existingKeys.has(key)) {
    return {
      status: "DUPLICATE_BLOCKED",
      reasons: [`Duplicate invoice detected for key '${key}'`],
      approverTier: null,
      invoiceKey: key,
    };
  }

  if (reasons.length > 0) {
    return {
      status: "EXCEPTION_REVIEW",
      reasons,
      approverTier: "AP_EXCEPTION_DESK",
      invoiceKey: key,
    };
  }

  const approverTier = invoice.total > highValueThreshold ? "FINANCE_DIRECTOR" : "FINANCE_OPS";
  return {
    status: "PENDING_APPROVAL",
    reasons: [],
    approverTier,
    invoiceKey: key,
  };
}
