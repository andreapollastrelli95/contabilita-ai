import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const next = fileURLToPath(new URL("node_modules/next/dist/bin/next", root));
const fallback = fileURLToPath(new URL(".vercel/wasm-support/node_modules/@next/swc-wasm-nodejs/", root));
const useFallback = process.platform === "win32" && process.arch === "arm64" && existsSync(fallback);
const env = { ...process.env, APP_PERSONAL_MODE: "1" };
if (useFallback) env.NEXT_TEST_WASM_DIR = fallback;
const child = spawn(process.execPath, [
  next, "dev", "--hostname", "127.0.0.1", "--port", "3211",
  ...(useFallback ? ["--webpack"] : []),
], { cwd: root, env, stdio: "inherit" });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
