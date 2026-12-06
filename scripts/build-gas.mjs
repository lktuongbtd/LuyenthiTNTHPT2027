// Đóng gói máy chủ Apps Script thành một tệp duy nhất: gas/dist/Code.gs (+ appsscript.json)
import { build } from "esbuild";
import fs from "fs";

fs.mkdirSync("gas/dist", { recursive: true });
await build({
  entryPoints: ["gas/entry.ts"],
  bundle: true,
  format: "iife",
  globalName: "LTT",
  target: "es2019",
  platform: "neutral",
  outfile: "gas/dist/Code.gs",
  legalComments: "none",
  minifySyntax: true,
  banner: { js: "/* Luyện Toán TN.THPT2027 – máy chủ Google Apps Script (tệp được sinh tự động từ gas/entry.ts, không sửa tay) */" },
  footer: {
    js: "\nfunction doGet(e) { return LTT.doGet(e); }\nfunction doPost(e) { return LTT.doPost(e); }\nfunction setup() { return LTT.setup(); }\n",
  },
});
fs.copyFileSync("gas/appsscript.json", "gas/dist/appsscript.json");
const size = fs.statSync("gas/dist/Code.gs").size;
const code = fs.readFileSync("gas/dist/Code.gs", "utf8");
for (const bad of ["require(", "process.", "katex"]) if (code.includes(bad)) throw new Error(`Code.gs chứa "${bad}" – không chạy được trên Apps Script`);
console.log(`Đã tạo gas/dist/Code.gs (${(size / 1024).toFixed(0)} KB)`);
