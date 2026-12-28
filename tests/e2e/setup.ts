import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

/** Loads local test data and starts a stand-in for Razorpay's API. No real money or real account is involved. */
export default function setup() {
  execSync("npm run -s local:fixtures", { stdio: "inherit" });
  const orders = new Map<string, number>(), payments = new Map<string, object>();
  const server = createServer(async (req, res) => {
    let raw = ""; for await (const c of req) raw += c;
    const send = (body: object, status = 200) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const body = raw ? JSON.parse(raw) : {}, url = req.url ?? "";
    if (req.method === "POST" && url === "/orders") { const id = `order_${randomUUID().slice(0, 14)}`; orders.set(id, body.amount); return send({ id, amount: body.amount }); }
    if (req.method === "POST" && url === "/pay") { const id = `pay_${randomUUID().slice(0, 14)}`; payments.set(id, { id, order_id: body.order_id, amount: orders.get(body.order_id), status: "captured" }); return send(payments.get(id)!); }
    if (req.method === "POST" && /^\/payments\/[\w-]+\/refund$/.test(url)) return send({ id: `rfnd_${randomUUID().slice(0, 14)}`, status: "processed" });
    const found = url.match(/^\/payments\/([\w-]+)$/);
    if (found && payments.has(found[1])) return send(payments.get(found[1])!);
    send({ error: { description: "not found" } }, 404);
  }).listen(4010, "127.0.0.1");
  return () => { server.close(); };
}
