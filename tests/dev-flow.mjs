// Kiểm thử luồng chính trên máy chủ dev Node (AI giả lập, dữ liệu tạm). Chạy: npm run test:api
import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { runFlow } from "./api-flow.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ltt-"));
const port = 8900 + Math.floor(Math.random() * 90);
const srv = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server-dev/server.ts"], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, DEMO: "0", AI_MOCK: "1" } });
let out = "";
const code = await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("Máy chủ dev không khởi động")), 30000);
  srv.stdout.on("data", (d) => {
    out += d;
    const m = out.match(/mã thiết lập quản trị: (\w+)/);
    if (m) {
      clearTimeout(t);
      resolve(m[1]);
    }
  });
  srv.stderr.on("data", (d) => process.stderr.write(d));
});
const call = async (req) => (await fetch(`http://localhost:${port}`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(req) })).json();
const fails = await runFlow(call, { bootstrapCode: code });
srv.kill();
fs.rmSync(dir, { recursive: true, force: true });
console.log(fails ? `\n${fails} kiểm thử THẤT BẠI` : "\nMáy chủ dev: tất cả kiểm thử đều đạt.");
process.exit(fails ? 1 : 0);
