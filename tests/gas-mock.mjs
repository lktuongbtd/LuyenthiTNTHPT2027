/*
 * Chạy thử tệp gas/dist/Code.gs trong Node với Google Sheets/Apps Script mô phỏng.
 * Mô phỏng giới hạn 50.000 ký tự/ô và 100 KB/giá trị bộ nhớ đệm như Google.  Chạy: npm run test:gas
 */
import fs from "fs";
import vm from "vm";
import crypto from "crypto";
import { runFlow } from "./api-flow.mjs";

class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.maxCols = 26; }
  _w() { return Math.max(0, ...this.rows.map((r) => r.length)); }
  getLastRow() { let n = this.rows.length; while (n > 0 && !this.rows[n - 1].some((c) => c !== "" && c != null)) n--; return n; }
  getLastColumn() { return Math.max(1, this._w()); }
  getMaxColumns() { return Math.max(this.maxCols, this._w()); }
  insertColumnsAfter(_a, n) { this.maxCols = this.getMaxColumns() + n; }
  setFrozenRows() {}
  appendRow(v) { this._check(v); if (v.length > this.getMaxColumns()) this.maxCols = v.length; this.rows[this.getLastRow()] = v.map(String); }
  deleteRow(r) { this.rows.splice(r - 1, 1); }
  _check(vals) { for (const c of vals) if (String(c).length > 50000) throw new Error("Ô vượt quá 50000 ký tự"); }
  getRange(a, b, nr = 1, nc = 1) {
    const sh = this;
    if (typeof a === "string") return { setNumberFormat() {} };
    const row = a, col = b;
    return {
      getValues() { return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (sh.rows[row - 1 + i] || [])[col - 1 + j] ?? "")); },
      getValue() { return (sh.rows[row - 1] || [])[col - 1] ?? ""; },
      setValues(v) { if (col - 1 + v[0].length > sh.getMaxColumns()) throw new Error("Vượt số cột"); v.forEach((r, i) => { sh._check(r); const t = (sh.rows[row - 1 + i] ||= []); r.forEach((c, j) => (t[col - 1 + j] = String(c))); }); },
      setNumberFormat() {},
      createTextFinder(text) {
        let entire = false;
        const finder = {
          matchEntireCell(x) { entire = x; return finder; },
          findAll() {
            const out = [];
            for (let i = 0; i < nr; i++) { const v = String((sh.rows[row - 1 + i] || [])[col - 1] ?? ""); if (entire ? v === text : v.includes(text)) out.push({ getRow: () => row + i }); }
            return out;
          },
          findNext() { return finder.findAll()[0] || null; },
        };
        return finder;
      },
    };
  }
}
class SS {
  constructor(id) { this.id = id; this.sheets = {}; }
  getId() { return this.id; }
  getSheetByName(n) { return this.sheets[n] || null; }
  insertSheet(n) { return (this.sheets[n] = new Sheet(n)); }
}
const files = {};
const props = {};
const cache = {};
let httpCalls = 0;
const globals = {
  SpreadsheetApp: {
    openById: (id) => files[id],
    getActiveSpreadsheet: () => null,
    create: () => { const id = "sheet" + Object.keys(files).length; files[id] = new SS(id); return files[id]; },
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); } }) },
  CacheService: { getScriptCache: () => ({ getAll: (ks) => Object.fromEntries(ks.filter((k) => k in cache).map((k) => [k, cache[k]])), putAll: (m) => { for (const [k, v] of Object.entries(m)) { if (v.length > 100000) throw new Error("cache > 100KB"); cache[k] = v; } } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: {
    Charset: { UTF_8: "UTF-8" },
    getUuid: () => crypto.randomUUID(),
    computeHmacSha256Signature: (msg, key) => Array.from(crypto.createHmac("sha256", key).update(msg, "utf8").digest()).map((b) => (b > 127 ? b - 256 : b)),
  },
  UrlFetchApp: { fetch: () => { httpCalls++; return { getResponseCode: () => 500, getContentText: () => "{}" }; } },
  ContentService: { MimeType: { JSON: "json" }, createTextOutput: (s) => ({ s, setMimeType() { return this; } }) },
  Logger: { log: (m) => console.log("[Logger] " + m) },
  MailApp: { sent: [], sendEmail(o) { this.sent.push(o); }, getRemainingDailyQuota: () => 99 },
  console,
};
const ctx = vm.createContext(globals);
vm.runInContext(fs.readFileSync(new URL("../gas/dist/Code.gs", import.meta.url), "utf8"), ctx, { filename: "Code.gs" });

const setupMsg = vm.runInContext("setup()", ctx);
const code = setupMsg.match(/THIẾT LẬP[^:]*: (\w+)/)[1];
// bật AI giả lập bằng cách chặn UrlFetch: thay bằng phản hồi Gemini có cấu trúc
const realMock = await import("./gemini-fake.mjs");
globals.UrlFetchApp.fetch = (url, opt) => { httpCalls++; return realMock.fakeGemini(url, JSON.parse(opt.payload)); };
props.GEMINI_API_KEY = "fake-key";

const call = async (req) => JSON.parse(vm.runInContext(`doPost(${JSON.stringify({ postData: { contents: JSON.stringify(req) } })}).s`, ctx));
const t0 = Date.now();
const fails = await runFlow(call, { bootstrapCode: code });
const ss = Object.values(files)[0];
console.log(`Trang tính: ${Object.keys(ss.sheets).join(", ")} · số dòng bài làm: ${ss.sheets.attempts.getLastRow() - 1} · gọi Gemini: ${httpCalls} lần · ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
// bản ghi lớn (hình SVG ~120 KB) phải được chia thành nhiều ô ≤ 50.000 ký tự và đọc lại nguyên vẹn
const T = (await call({ action: "auth.login", email: "giaovien@demo.vn", password: "giaovien123" })).data.token;
const figure = "<svg>" + "<g/>".repeat(30000) + "</svg>";
const saved = await call({ action: "admin.questions.save", token: T, question: { type: "sa", level: "TH", topic: "oxyz", stem: "Câu có hình lớn", saAnswer: "3", saDecimals: 0, solution: "Lời giải đủ dài để hợp lệ.", figure } });
const back = (await call({ action: "admin.questions.list", token: T, q: "hình lớn" })).data.questions[0];
const okBig = saved.ok && back && back.figure.length === figure.length;
console.log((okBig ? "✓" : "✗") + ` Bản ghi ${figure.length} ký tự được chia ô và đọc lại nguyên vẹn`);
if (!okBig) process.exitCode = 1;
console.log(fails ? `\n${fails} kiểm thử THẤT BẠI` : "\nApps Script (mô phỏng): tất cả kiểm thử đều đạt.");
if (fails) process.exitCode = 1;
