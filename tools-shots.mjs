// usage: node tools-shots.mjs <setupJs> <outDir> <steps.json> [lang]   steps: [{name, js, wait}]
import { spawn } from "node:child_process";
import fs from "node:fs";
const [setupFile, outDir, stepsFile] = process.argv.slice(2);
const W = +(process.env.W || 400), H = +(process.env.H || 880), DPR = +(process.env.DPR || 2);
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + port, "--window-size=" + W + "," + H, "--user-data-dir=/tmp/chr-" + port, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:" + port + "/json")).json(); if (targets.find((t) => t.type === "page")) break; } catch {} await sleep(250); }
const pg = targets.find((t) => t.type === "page");
const ws = new WebSocket(pg.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = {}; const logs = [];
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("CONSOLE.ERROR " + m.params.args.map((a) => a.value || a.description).join(" ").slice(0,200));
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
if (process.env.OFFLINE) await send("Network.enable"); await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
await send("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync(setupFile, "utf8") });
if (process.env.OFFLINE) await send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0}); await send("Page.navigate", { url: process.env.URL || "http://127.0.0.1:8793/index.html" });
await sleep(5000);
fs.mkdirSync(outDir, { recursive: true });
for (const s of JSON.parse(fs.readFileSync(stepsFile, "utf8"))) {
  if (s.js) { const ev = await send("Runtime.evaluate", { expression: s.js, awaitPromise: true, returnByValue: true }); if (ev.result?.exceptionDetails) logs.push("STEP " + s.name + " " + ev.result.exceptionDetails.text + " " + (ev.result.exceptionDetails.exception?.description||"")); else if (s.name && s.name[0]==="p") logs.push("RET " + JSON.stringify(ev.result?.result?.value)); }
  await sleep(s.wait || 1500);
  if (s.name) { const shot = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(outDir + "/" + s.name + ".png", Buffer.from(shot.result.data, "base64")); }
}
console.log(logs.join("\n") || "no errors");
ch.kill(); process.exit(0);
