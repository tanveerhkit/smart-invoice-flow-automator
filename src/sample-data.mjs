import { buildTextPdf } from "./pdf-codec.mjs";

/**
 * Generate 5 original sample vendor emails with valid minimal PDF attachments
 * covering normal approval, high-value escalation, arithmetic mismatch,
 * duplicate detection, and non-invoice triage.
 */
export function buildSampleEmails() {
  return [
    {
      id: "EML-001",
      from: "billing@northstarcloud.io",
      subject: "Invoice NCS-2026-104 for December Cloud Compute",
      receivedAt: "2026-12-26T09:10:00Z",
      attachments: [
        {
          name: "NCS-2026-104.pdf",
          isInline: false,
          contentBytes: buildTextPdf([
            "Document Type: Invoice",
            "Vendor: Northstar Cloud Services",
            "Invoice Number: NCS-2026-104",
            "Invoice Date: 2026-12-20",
            "Currency: USD",
            "Subtotal: 1250.00",
            "Tax: 200.00",
            "Total: 1450.00",
            "Confidence: 0.96",
          ]),
        },
      ],
    },
    {
      id: "EML-002",
      from: "accounts@apexlogistics.com",
      subject: "Freight Settlement Invoice APX-9081",
      receivedAt: "2026-12-26T09:25:00Z",
      attachments: [
        {
          name: "APX-9081.pdf",
          isInline: false,
          contentBytes: buildTextPdf([
            "Document Type: Invoice",
            "Vendor: Apex Logistics Ltd",
            "Invoice Number: APX-9081",
            "Invoice Date: 2026-12-21",
            "Currency: USD",
            "Subtotal: 4200.00",
            "Tax: 620.00",
            "Total: 4820.00",
            "Confidence: 0.95",
          ]),
        },
      ],
    },
    {
      id: "EML-003",
      from: "invoices@meridiansupply.co",
      subject: "Meridian Office Supply - Invoice MOS-4419",
      receivedAt: "2026-12-26T09:40:00Z",
      attachments: [
        {
          name: "MOS-4419.pdf",
          isInline: false,
          contentBytes: buildTextPdf([
            "Document Type: Invoice",
            "Vendor: Meridian Office Supply",
            "Invoice Number: MOS-4419",
            "Invoice Date: 2026-12-22",
            "Currency: USD",
            "Subtotal: 500.00",
            "Tax: 50.00",
            "Total: 612.00",
            "Confidence: 0.93",
          ]),
        },
      ],
    },
    {
      id: "EML-004",
      from: "billing@northstarcloud.io",
      subject: "FWD: Invoice NCS-2026-104 (Resent)",
      receivedAt: "2026-12-26T10:05:00Z",
      attachments: [
        {
          name: "NCS-2026-104-copy.pdf",
          isInline: false,
          contentBytes: buildTextPdf([
            "Document Type: Invoice",
            "Vendor: Northstar Cloud Services",
            "Invoice Number: NCS-2026-104",
            "Invoice Date: 2026-12-20",
            "Currency: USD",
            "Subtotal: 1250.00",
            "Tax: 200.00",
            "Total: 1450.00",
            "Confidence: 0.96",
          ]),
        },
      ],
    },
    {
      id: "EML-005",
      from: "newsletter@cloudweekly.dev",
      subject: "CloudWeekly Issue #142",
      receivedAt: "2026-12-26T10:15:00Z",
      attachments: [
        {
          name: "CloudWeekly-142.pdf",
          isInline: false,
          contentBytes: buildTextPdf([
            "Document Type: Newsletter",
            "Title: CloudWeekly Issue 142",
            "Summary: Weekly industry digest",
          ]),
        },
      ],
    },
  ];
}
