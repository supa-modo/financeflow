// Usage: start the preview with `npm run web`, then `node tests/browser/run.mjs [address] [folder for screenshots] [flow names]`.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { launch } from "./driver.mjs";
import * as flows from "./flows.mjs";

const [url = "http://localhost:8081", shots, only] = process.argv.slice(2);
const folder = mkdtempSync(path.join(tmpdir(), "financeflow-pictures-"));
// A wide 2 by 1 picture, so the square crop is exercised too.
const picture = path.join(folder, "logo.png");
writeFileSync(picture, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAACgAAAAUCAIAAABwJOjsAAAARUlEQVR4nO3NwREAEBQD0fyUpDk1aEUxWuLMDAeHOMgrYDdQM/Z6K7gV6VQmHqHHKpSdFh7LULeaeSxD3WrmsQx1K3w+HkYwBEnQDcGFAAAAAElFTkSuQmCC", "base64"));

async function check(name) {
  const started = Date.now();
  const app = await launch({ url, shots });
  try {
    await flows[name](app, { logo: picture, photo: picture, fresh: () => launch({ url, shots }) });
    if (app.errors.length) throw new Error("The page reported errors:\n" + app.errors.join("\n"));
    console.log(`PASS ${name} (${Math.round((Date.now() - started) / 1000)}s)`);
    return true;
  } catch (error) {
    console.log(`FAIL ${name}: ${error.message}\n${(error.stack ?? "").split("\n").filter((line) => line.includes("flows.mjs")).join("\n")}${app.errors.length ? "\nPage errors: " + app.errors.join("\n") : ""}`);
    return false;
  } finally { await app.close(); }
}
const results = await Promise.all((only ? only.split(",") : Object.keys(flows)).map(check));
process.exit(results.every(Boolean) ? 0 : 1);
