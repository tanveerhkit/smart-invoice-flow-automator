import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildTextPdf, extractTextFromPdf, parseInvoiceFields } from "../src/pdf-codec.mjs";
import { evaluateInvoice } from "../src/validator.mjs";
import { InvoiceFlowSandbox } from "../src/flow-runner.mjs";
import { buildSampleEmails } from "../src/sample-data.mjs";
import { buildCloudFlowDefinition } from "../src/flow-blueprint.mjs";
import { buildSolutionPackage } from "../scripts/build-solution.mjs";

test("PDF codec round-trips invoice text and parses structured fields", () => {
  const buf = buildTextPdf([
    "Document Type: Invoice",
    "Vendor: Northstar Cloud Services",
    "Invoice Number: NCS-2026-104",
    "Invoice Date: 2026-12-20",
    "Currency: USD",
    "Subtotal: 100.00",
    "Tax: 15.00",
    "Total: 115.00",
    "Confidence: 0.97",
  ]);
  const text = extractTextFromPdf(buf);
  const parsed = parseInvoiceFields(text);
  assert.equal(parsed.vendor, "Northstar Cloud Services");
  assert.equal(parsed.invoiceNumber, "NCS-2026-104");
  assert.equal(parsed.total, 115);
  assert.equal(parsed.confidence, 0.97);
});

test("Validator routes normal, high-value, mismatch, duplicate, and non-invoice items", () => {
  const seen = new Set();

  const ops = evaluateInvoice(
    {
      docType: "Invoice",
      vendor: "Vendor A",
      invoiceNumber: "INV-1",
      invoiceDate: "2026-12-01",
      subtotal: 1000,
      tax: 100,
      total: 1100,
      confidence: 0.92,
    },
    seen
  );
  assert.equal(ops.status, "PENDING_APPROVAL");
  assert.equal(ops.approverTier, "FINANCE_OPS");
  seen.add(ops.invoiceKey);

  const dup = evaluateInvoice(
    {
      docType: "Invoice",
      vendor: "Vendor A",
      invoiceNumber: "INV-1",
      invoiceDate: "2026-12-01",
      subtotal: 1000,
      tax: 100,
      total: 1100,
      confidence: 0.92,
    },
    seen
  );
  assert.equal(dup.status, "DUPLICATE_BLOCKED");

  const director = evaluateInvoice(
    {
      docType: "Invoice",
      vendor: "Vendor B",
      invoiceNumber: "INV-2",
      invoiceDate: "2026-12-02",
      subtotal: 3000,
      tax: 300,
      total: 3300,
      confidence: 0.95,
    },
    seen
  );
  assert.equal(director.approverTier, "FINANCE_DIRECTOR");

  const badMath = evaluateInvoice(
    {
      docType: "Invoice",
      vendor: "Vendor C",
      invoiceNumber: "INV-3",
      invoiceDate: "2026-12-03",
      subtotal: 100,
      tax: 10,
      total: 150,
      confidence: 0.95,
    },
    seen
  );
  assert.equal(badMath.status, "EXCEPTION_REVIEW");
});

test("End-to-end sandbox processes all 5 sample emails and supports approval decisions", () => {
  const sandbox = new InvoiceFlowSandbox();
  for (const email of buildSampleEmails()) {
    sandbox.processEmail(email);
  }
  const state = sandbox.getState();
  assert.equal(state.runs.length, 5);
  assert.equal(state.ledger.length, 5);
  assert.equal(state.approvals.length, 2);

  const statuses = state.ledger.map((r) => r.status);
  assert.deepEqual(statuses, [
    "PENDING_APPROVAL",
    "PENDING_APPROVAL",
    "EXCEPTION_REVIEW",
    "DUPLICATE_BLOCKED",
    "NON_INVOICE",
  ]);

  sandbox.decideApproval("APR-0001", "APPROVE");
  assert.equal(sandbox.approvals[0].state, "APPROVED");
  assert.equal(sandbox.ledger[0].status, "APPROVED");
});

test("Flow blueprint and Power Platform solution zip build cleanly", () => {
  const blueprint = buildCloudFlowDefinition();
  assert.ok(blueprint.properties.definition.triggers.When_a_new_email_arrives_V3);
  const { zipPath, sizeBytes } = buildSolutionPackage();
  assert.ok(sizeBytes > 500);
  const zipHeader = fs.readFileSync(zipPath).subarray(0, 4);
  assert.deepEqual([...zipHeader], [0x50, 0x4b, 0x03, 0x04]);
});
