// Drives the installed Edge or Chrome through its debugging port, so the browser checks need no extra packages.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const browsers = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
export const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export async function launch({ url, shots }) {
  const profile = mkdtempSync(path.join(tmpdir(), "financeflow-check-"));
  const downloads = path.join(profile, "files");
  mkdirSync(downloads);
  if (shots) mkdirSync(shots, { recursive: true });
  const child = spawn(browsers.find(existsSync), ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-sandbox", "--hide-scrollbars", "--user-data-dir=" + profile, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((done, fail) => { let log = ""; child.stderr.on("data", (chunk) => { log += chunk; const found = log.match(/ws:\/\/[^\s]+/); if (found) done(found[0]); }); child.on("exit", () => fail(new Error("The browser did not start."))); });
  const pages = await (await fetch(`http://${new URL(address).host}/json`)).json();
  const socket = new WebSocket(pages.find(({ type }) => type === "page").webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener("open", done, { once: true }));
  const waiting = new Map(), errors = [];
  let count = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { const { done, fail } = waiting.get(message.id); waiting.delete(message.id); message.error ? fail(new Error(message.error.message)) : done(message.result); }
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") errors.push(message.params.args.map(({ value, description }) => value ?? description).join(" ").slice(0, 600));
  });
  const send = (method, params = {}) => new Promise((done, fail) => { waiting.set(count += 1, { done, fail }); socket.send(JSON.stringify({ id: count, method, params })); });
  const run = async (code) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text); return result.value; };
  await send("Runtime.enable"); await send("Page.enable"); await send("DOM.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 384, height: 854, deviceScaleFactor: 2, mobile: true });
  await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });

  // Finds what a person can see: the last match wins, since sheets and pushed pages come later in the document.
  const finder = `(name, exact) => { const seen = (el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden" && !el.closest('[aria-hidden="true"]'); };
    const label = (el) => (el.getAttribute("aria-label") || el.innerText || "").replace(/[\\uE000-\\uF8FF]|[\\u{F0000}-\\u{10FFFF}]/gu, "").trim();
    const all = [...document.querySelectorAll('button,[role],input,textarea,a,[tabindex]')].filter(seen).filter((el) => el.getAttribute("role") !== "dialog" && el.getAttribute("role") !== "tablist");
    const equal = all.filter((el) => label(el) === name || label(el).split("\\n")[0] === name); const found = equal.length || exact ? equal : all.filter((el) => label(el).includes(name)); return found.at(-1); }`;
  const app = {
    errors, run, downloads, send,
    text: () => run("document.body.innerText"),
    files: () => readdirSync(downloads).filter((name) => !name.endsWith(".crdownload")).map((name) => path.join(downloads, name)),
    async until(check, what, limit = 9000) { const end = Date.now() + limit; for (;;) { if (await check()) return; if (Date.now() > end) { if (shots) await app.shot("failed"); throw new Error("Timed out waiting for " + what + "\n--- page ---\n" + (await app.text()).slice(0, 1500)); } await pause(60); } },
    see: (text, limit) => app.until(() => run(`(document.body?.innerText ?? "").includes(${JSON.stringify(text)})`), JSON.stringify(text), limit),
    gone: (text) => app.until(() => run(`!(document.body?.innerText ?? "").includes(${JSON.stringify(text)})`), JSON.stringify(text) + " to go"),
    has: (text) => run(`(document.body?.innerText ?? "").includes(${JSON.stringify(text)})`),
    async tap(name, exact = false) {
      let box;
      await app.until(async () => { const before = box; box = await run(`(() => { const el = (${finder})(${JSON.stringify(name)}, ${exact}); if (!el) return null; el.scrollIntoView({ block: "center" }); const b = el.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); if (!top || !(el.contains(top) || top.contains(el))) return null; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`); return box && before && box.x === before.x && box.y === before.y; }, "a button called " + name);
      await pause(40);
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "left", clickCount: 1 });
      await pause(360);
    },
    async type(name, text) {
      await app.until(() => run(`(() => { const all = [...document.querySelectorAll("input,textarea")].filter((el) => el.getBoundingClientRect().width && !el.closest('[aria-hidden="true"]')); const el = all.filter((el) => (el.getAttribute("aria-label") || el.placeholder) === ${JSON.stringify(name)}).at(-1); if (!el) return false; el.focus(); el.select(); return true; })()`), "a field called " + name);
      await send("Input.insertText", { text });
      await pause(60);
    },
    async upload(name, file) {
      await send("Page.setInterceptFileChooserDialog", { enabled: true });
      const chosen = new Promise((done) => { const listen = ({ data }) => { const message = JSON.parse(data); if (message.method === "Page.fileChooserOpened") { socket.removeEventListener("message", listen); done(message.params.backendNodeId); } }; socket.addEventListener("message", listen); });
      await app.tap(name);
      await send("DOM.setFileInputFiles", { files: [file], backendNodeId: await chosen });
      await pause(400);
    },
    async open(to) { await send("Page.navigate", { url: url + to }); },
    async shot(name, full) {
      if (!shots) return;
      if (full) { const height = await run("Math.max(854, ...[...document.querySelectorAll('div')].filter((el) => el.scrollHeight > el.clientHeight + 20 && getComputedStyle(el).overflowY !== 'visible' && el.getBoundingClientRect().height > 300).map((el) => el.scrollHeight + 140))"); await send("Emulation.setDeviceMetricsOverride", { width: 384, height: Math.min(height, 3200), deviceScaleFactor: 1.5, mobile: true }); await pause(350); }
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
      writeFileSync(path.join(shots, name + ".jpg"), Buffer.from(data, "base64"));
      if (full) { await send("Emulation.setDeviceMetricsOverride", { width: 384, height: 854, deviceScaleFactor: 2, mobile: true }); await pause(100); }
    },
    async close() { await send("Browser.close").catch(() => {}); child.kill(); },
  };
  return app;
}
