import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InvoiceFlowSandbox } from "./flow-runner.mjs";
import { buildSampleEmails } from "./sample-data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "../public");

const port = Number(process.env.PORT || 3090);
const sandbox = new InvoiceFlowSandbox({
  highValueThreshold: Number(process.env.HIGH_VALUE_THRESHOLD || 2500),
  minConfidence: Number(process.env.MIN_CONFIDENCE || 0.8),
});

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/") {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/state") {
    sendJson(res, 200, sandbox.getState());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/run-samples") {
    for (const email of buildSampleEmails()) {
      sandbox.processEmail(email);
    }
    sendJson(res, 200, sandbox.getState());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/reset") {
    sandbox.reset();
    sendJson(res, 200, sandbox.getState());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/approvals/decide") {
    try {
      const body = await readJsonBody(req);
      const result = sandbox.decideApproval(body.approvalId, body.outcome);
      sendJson(res, 200, { approval: result, state: sandbox.getState() });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

server.listen(port, () => {
  console.log(`Smart Invoice Flow Sandbox running at http://localhost:${port}`);
});
