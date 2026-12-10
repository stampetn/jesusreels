// usage: node tools-shot.mjs <setupJsFile> <outPng> [tab]
import { spawn } from "node:child_process";
import fs from "node:fs";
const [setupFile, out, tab] = process.argv.slice(2);
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + port, "--window-size=400,880", "--user-data-dir=/tmp/chr-" + port, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:" + port + "/json")).json(); if (targets.find((t) => t.type === "page")) break; } catch {} await sleep(250); }
const pg = targets.find((t) => t.type === "page");
const ws = new WebSocket(pg.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = {}; const logs = [];
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map((a) => a.value || a.description).join(" ")); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 400, height: 880, deviceScaleFactor: 2, mobile: true });
const setup = fs.readFileSync(setupFile, "utf8");
await send("Page.addScriptToEvaluateOnNewDocument", { source: setup });
await send("Page.navigate", { url: "http://127.0.0.1:8793/index.html" });
await sleep(5000);
if (tab) { await send("Runtime.evaluate", { expression: "switchTab(" + JSON.stringify(tab) + ")" }); await sleep(3000); }
if (process.env.SCROLL) { await send("Runtime.evaluate", { expression: process.env.SCROLL }); await sleep(800); }
const h = await send("Runtime.evaluate", { expression: "document.body.scrollHeight" , returnByValue: true});
if (process.env.EVAL) { const ev = await send("Runtime.evaluate", { expression: process.env.EVAL, returnByValue: true, awaitPromise: true }); console.log("EVAL", JSON.stringify(ev.result?.result?.value ?? ev.result)); }
const shot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(out, Buffer.from(shot.result.data, "base64"));
console.log(logs.join("\n") || "no console errors", "scrollHeight", h.result?.result?.value);
ch.kill(); process.exit(0);
