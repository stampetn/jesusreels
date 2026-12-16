// node shoot.mjs <W> <H> <out-prefix> <steps.json>   steps: [{eval, wait, shot}]
import { spawn } from "node:child_process";
import fs from "node:fs";
const [W, H, prefix, stepsFile] = process.argv.slice(2);
const steps = JSON.parse(fs.readFileSync(stepsFile, "utf8"));
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required", "--remote-debugging-port=" + port, "--window-size=" + W + "," + H, "--user-data-dir=/tmp/jrs-chr-" + port, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 60; i++) { try { targets = await (await fetch("http://127.0.0.1:" + port + "/json")).json(); if (targets.find((t) => t.type === "page")) break; } catch {} await sleep(250); }
const pg = targets.find((t) => t.type === "page");
const ws = new WebSocket(pg.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pend = {}; const logs = [];
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map((a) => a.value || a.description).join(" ").slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: +W, height: +H, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true });
await send("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync(new URL("./shoot-setup.js", import.meta.url), "utf8") });
await send("Page.navigate", { url: "http://127.0.0.1:8793/index.html" });
await sleep(4500);
for (const s of steps) {
  if (s.eval) { const ev = await send("Runtime.evaluate", { expression: s.eval, returnByValue: true, awaitPromise: true }); const v = ev.result?.result?.value; if (v !== undefined) console.log("EVAL", JSON.stringify(v).slice(0, 600)); if (ev.result?.exceptionDetails) console.log("EVALERR", JSON.stringify(ev.result.exceptionDetails).slice(0, 400)); }
  if (s.wait) await sleep(s.wait);
  if (s.shot) { const shot = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(prefix + s.shot + ".png", Buffer.from(shot.result.data, "base64")); console.log("shot", prefix + s.shot + ".png"); }
}
console.log(logs.join("\n") || "no console errors");
ch.kill(); process.exit(0);
