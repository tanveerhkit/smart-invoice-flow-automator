import { InvoiceFlowSandbox } from "../src/flow-runner.mjs";
import { buildSampleEmails } from "../src/sample-data.mjs";

const sandbox = new InvoiceFlowSandbox();
for (const email of buildSampleEmails()) {
  sandbox.processEmail(email);
}

console.log("=== Invoice Ledger ===");
console.table(
  sandbox.ledger.map((row) => ({
    Run: row.runId,
    Vendor: row.vendor,
    InvoiceNo: row.invoiceNumber,
    Total: row.total ?? "-",
    Status: row.status,
    Route: row.approverTier || "-",
  }))
);

console.log("=== Pending Approvals ===");
console.table(sandbox.approvals);

console.log("=== Teams Alerts ===");
for (const msg of sandbox.teamsMessages) {
  console.log(`[${msg.severity.toUpperCase()}] (${msg.runId}) ${msg.text}`);
}
