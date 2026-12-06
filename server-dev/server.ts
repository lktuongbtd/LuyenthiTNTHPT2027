/*
 * Máy chủ API phát triển (thay cho Apps Script khi chạy trên máy):  npm run dev:api
 * Dùng cùng mã lõi src/server/core.ts với bản Apps Script. Dữ liệu lưu ở data/dev-db.json.
 * Biến môi trường: PORT (mặc định 8787), DEMO=0 để không tạo tài khoản demo, AI_MOCK=1 để giả lập AI,
 * GEMINI_API_KEY / GEMINI_MODEL để dùng AI thật.
 */
import http from "http";
import fs from "fs";
import path from "path";

// nạp biến từ tệp .env (nếu có) cho máy chủ dev
for (const f of [".env.local", ".env"])
  if (fs.existsSync(f))
    for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined && m[2] !== "") process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
import { dispatch, setupInstance } from "../src/server/core";
import { makeNodeEnv } from "./node-env";

const PORT = Number(process.env.PORT || 8787);
const env = makeNodeEnv({ dataDir: path.resolve(process.env.DATA_DIR || "data"), demo: process.env.DEMO !== "0", aiMock: process.env.AI_MOCK === "1" });
const { setupCode } = setupInstance(env);

http
  .createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.end();
    if (req.method === "GET") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.end(JSON.stringify(dispatch(env, { action: "ping" })));
    }
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      let out;
      try {
        out = dispatch(env, JSON.parse(body || "{}"));
      } catch {
        out = { ok: false, status: 400, error: "Dữ liệu gửi lên không phải JSON." };
      }
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(out));
    });
  })
  .listen(PORT, () => {
    console.log(`API dev: http://localhost:${PORT}  (mã thiết lập quản trị: ${setupCode})`);
    if (process.env.DEMO !== "0") console.log("Tài khoản demo: giaovien@demo.vn / giaovien123 · hocsinh@demo.vn / hocsinh123");
    if (process.env.AI_MOCK === "1") console.log("AI đang ở chế độ GIẢ LẬP (AI_MOCK=1).");
  });
