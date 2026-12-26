import { extractTextFromPdf, parseInvoiceFields } from "./pdf-codec.mjs";
import { evaluateInvoice } from "./validator.mjs";

/**
 * In-memory Power Automate flow simulation engine tracking runs,
 * ledger records, approvals, and Teams channel notifications.
 */
export class InvoiceFlowSandbox {
  constructor(options = {}) {
    this.options = {
      minConfidence: options.minConfidence ?? 0.8,
      highValueThreshold: options.highValueThreshold ?? 2500,
    };
    this.reset();
  }

  reset() {
    this.runs = [];
    this.ledger = [];
    this.approvals = [];
    this.teamsMessages = [];
    this.seenKeys = new Set();
    this.seq = 0;
  }

  processEmail(email) {
    this.seq += 1;
    const runId = `RUN-${String(this.seq).padStart(4, "0")}`;
    const pdfs = (email.attachments || []).filter(
      (att) => !att.isInline && String(att.name || "").toLowerCase().endsWith(".pdf")
    );

    const run = {
      runId,
      emailId: email.id,
      from: email.from,
      subject: email.subject,
      receivedAt: email.receivedAt,
      items: [],
      status: "SUCCEEDED",
    };

    if (pdfs.length === 0) {
      run.status = "NO_PDF_ATTACHED";
      this.teamsMessages.push({
        runId,
        severity: "info",
        text: `Email '${email.subject}' had no PDF attachments; moved to No-Attachment folder.`,
      });
      this.runs.push(run);
      return run;
    }

    for (const pdf of pdfs) {
      const buf = Buffer.isBuffer(pdf.contentBytes)
        ? pdf.contentBytes
        : Buffer.from(pdf.contentBytes, "base64");
      const rawText = extractTextFromPdf(buf);
      const extracted = parseInvoiceFields(rawText);
      const decision = evaluateInvoice(extracted, this.seenKeys, this.options);

      if (decision.status === "PENDING_APPROVAL" && decision.invoiceKey) {
        this.seenKeys.add(decision.invoiceKey);
      }

      const ledgerEntry = {
        runId,
        fileName: pdf.name,
        vendor: extracted.vendor || "-",
        invoiceNumber: extracted.invoiceNumber || "-",
        invoiceDate: extracted.invoiceDate || "-",
        total: extracted.total,
        currency: extracted.currency,
        status: decision.status,
        approverTier: decision.approverTier,
        reasons: decision.reasons,
      };
      this.ledger.push(ledgerEntry);
      run.items.push(ledgerEntry);

      if (decision.status === "PENDING_APPROVAL") {
        const approvalId = `APR-${String(this.approvals.length + 1).padStart(4, "0")}`;
        this.approvals.push({
          approvalId,
          runId,
          vendor: extracted.vendor,
          invoiceNumber: extracted.invoiceNumber,
          total: extracted.total,
          currency: extracted.currency,
          assignedTo: decision.approverTier,
          state: "PENDING",
        });
      } else {
        this.teamsMessages.push({
          runId,
          severity: decision.status === "DUPLICATE_BLOCKED" ? "warning" : "alert",
          text: `${pdf.name}: ${decision.status} (${decision.reasons.join("; ")})`,
        });
      }
    }

    this.runs.push(run);
    return run;
  }

  decideApproval(approvalId, outcome) {
    const item = this.approvals.find((a) => a.approvalId === approvalId);
    if (!item) {
      throw new Error(`Approval ${approvalId} not found`);
    }
    if (item.state !== "PENDING") {
      return item;
    }
    item.state = outcome === "APPROVE" ? "APPROVED" : "REJECTED";
    const ledgerRow = this.ledger.find(
      (r) => r.runId === item.runId && r.invoiceNumber === item.invoiceNumber
    );
    if (ledgerRow) {
      ledgerRow.status = item.state;
    }
    this.teamsMessages.push({
      runId: item.runId,
      severity: "info",
      text: `${item.vendor} (${item.invoiceNumber}) ${item.state} by ${item.assignedTo}.`,
    });
    return item;
  }

  getState() {
    return {
      runs: this.runs,
      ledger: this.ledger,
      approvals: this.approvals,
      teamsMessages: this.teamsMessages,
    };
  }
}
