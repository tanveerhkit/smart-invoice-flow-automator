/**
 * Minimal zero-dependency PDF 1.4 text generator and extractor
 * for local invoice simulation and testing.
 */

function escapePdfText(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/**
 * Create a single-page valid PDF buffer containing the given lines of text.
 * @param {string[]} lines
 * @returns {Buffer}
 */
export function buildTextPdf(lines) {
  const ops = ["BT", "/F1 11 Tf", "50 750 Td", "15 TL"];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      ops.push(`(${escaped}) Tj`);
    } else {
      ops.push(`T* (${escaped}) Tj`);
    }
  });
  ops.push("ET");
  const stream = ops.join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

/**
 * Extract literal text strings from an uncompressed PDF text stream.
 * @param {Buffer} buffer
 * @returns {string}
 */
export function extractTextFromPdf(buffer) {
  const raw = buffer.toString("latin1");
  if (!raw.startsWith("%PDF-")) {
    throw new Error("Invalid PDF header");
  }
  const matches = [...raw.matchAll(/\(((?:\\.|[^\\()])*)\)\s*Tj/g)];
  return matches
    .map((m) => m[1].replace(/\\([()\\])/g, "$1"))
    .join("\n");
}

/**
 * Parse structured invoice fields from extracted PDF text.
 * @param {string} text
 */
export function parseInvoiceFields(text) {
  const find = (regex) => {
    const match = text.match(regex);
    return match ? match[1].trim() : null;
  };

  const docType = find(/^Document Type:\s*(.+)$/im) || (/\bInvoice\b/i.test(text) ? "Invoice" : "Unknown");
  const vendor = find(/^Vendor:\s*(.+)$/im);
  const invoiceNumber = find(/^Invoice Number:\s*(.+)$/im);
  const invoiceDate = find(/^Invoice Date:\s*(.+)$/im);
  const currency = find(/^Currency:\s*([A-Z]{3})$/im) || "USD";

  const num = (label) => {
    const raw = find(new RegExp(`^${label}:\\s*\\$?([0-9,]+\\.\\d{2})$`, "im"));
    return raw ? Number(raw.replace(/,/g, "")) : null;
  };

  const subtotal = num("Subtotal");
  const tax = num("Tax");
  const total = num("Total");
  const confRaw = find(/^Confidence:\s*(0\.\d+|1(?:\.0+)?)$/im);
  const confidence = confRaw ? Number(confRaw) : 0.94;

  return {
    docType,
    vendor,
    invoiceNumber,
    invoiceDate,
    currency,
    subtotal,
    tax,
    total,
    confidence,
  };
}
