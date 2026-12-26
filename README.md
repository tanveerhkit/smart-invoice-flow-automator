# Smart Invoice Flow Automator

An end-to-end **Microsoft Power Automate Cloud Flow** blueprint, unmanaged **Power Platform Solution** packager, and zero-dependency **local execution sandbox** for automated vendor invoice ingestion, validation, duplicate detection, and tiered approval routing.

**Author:** Tanveer Hussain Khan ([@tanveerhkit](https://github.com/tanveerhkit))

---

## Flow Architecture

```mermaid
flowchart TD
    A([Trigger: New Email Arrives V3]) --> B[Filter non-inline PDF attachments]
    B --> C{Any PDFs found?}
    C -- No --> D[Move email to 'No-Attachment']
    C -- Yes --> E[Extract Invoice Fields via AI Builder / LLM HTTP]
    E --> F[Validate Schema, Confidence & Math Subtotal + Tax = Total]
    F --> G{Validation Passed?}
    G -- No --> H[Quarantine to Exception Queue + Notify AP]
    G -- Yes --> I{Duplicate Vendor + InvoiceNo?}
    I -- Yes --> J[Flag Duplicate + Block Payout]
    I -- No --> K{Total > ApprovalThreshold?}
    K -- Yes --> L[Route to Finance Director Approval]
    K -- No --> M[Route to Finance Ops Approval]
    L --> N[Record Decision in Ledger + Post Teams Card]
    M --> N
```

---

## Key Capabilities

- **Power Platform Solution Packaging (`npm run build:solution`):** Compiles `src/flow-blueprint.mjs` into an importable Power Platform solution structure (`solution/`) and bundles `dist/SmartInvoiceTriage_1_0_0_0.zip` with `solution.xml`, `customizations.xml`, `[Content_Types].xml`, and `Workflows/SmartInvoiceTriage.json`.
- **Arithmetic & Confidence Guardrails:** Verifies required fields (`vendor`, `invoiceNumber`, `invoiceDate`, `total`), checks confidence scores (`>= 0.80`), and reconciles `subtotal + tax == total` within `$0.02` before any invoice enters the approval queue.
- **Duplicate Invoice Protection:** Prevents double-payment by checking a composite `(vendor, invoiceNumber)` key against the ledger prior to approval creation.
- **Zero-Dependency Local Sandbox (`npm start`):** Includes a minimal PDF generator/extractor, CRC32 ZIP packager, WDL-inspired flow runner, sample vendor dataset, and an interactive web dashboard on `http://localhost:3090`.

---

## Quick Start

```bash
# 1. Run automated unit & integration tests
npm test

# 2. Run the CLI simulation across 5 realistic vendor email scenarios
npm run demo

# 3. Package the unmanaged Power Platform solution zip
npm run build:solution

# 4. Launch the interactive local sandbox UI
npm start
```

---

## Project Structure

```text
smart-invoice-flow-automator/
├── public/
│   └── index.html              # Interactive sandbox dashboard
├── scripts/
│   ├── build-solution.mjs      # Power Platform solution & zip builder
│   └── run-demo.mjs            # CLI end-to-end simulation runner
├── src/
│   ├── flow-blueprint.mjs      # Power Automate WDL flow definition generator
│   ├── flow-runner.mjs         # Local simulation engine & ledger state
│   ├── pdf-codec.mjs           # Minimal PDF 1.4 generator & text extractor
│   ├── sample-data.mjs         # 5 sample vendor email & PDF scenarios
│   ├── server.mjs              # Local HTTP server & REST endpoints
│   ├── validator.mjs           # Invoice schema, math, duplicate & tier rules
│   └── zip-writer.mjs          # Zero-dependency ZIP archive writer
├── test/
│   └── invoice-flow.test.mjs   # node:test verification suite
├── .env.example
├── .gitignore
├── LICENSE
└── package.json
```

---

## License

Licensed under the [MIT License](./LICENSE).
