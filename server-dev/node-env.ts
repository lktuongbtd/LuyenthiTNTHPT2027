// Môi trường Node cho máy chủ phát triển và kiểm thử (mô phỏng Apps Script)
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFileSync } from "child_process";
import type { Env, Store, Coll } from "../src/server/env";

type Rec = { obj: any; key: string };

export class FileStore implements Store {
  private data: Record<string, Rec[]> = {};
  constructor(private file: string | null) {
    if (file && fs.existsSync(file)) this.data = JSON.parse(fs.readFileSync(file, "utf8"));
  }
  private save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
  private c(coll: Coll) {
    return (this.data[coll] ||= []);
  }
  // trả về bản sao để mô phỏng đúng hành vi đọc từ Google Sheets
  all<T>(coll: Coll): T[] {
    return this.c(coll).map((r) => JSON.parse(JSON.stringify(r.obj)));
  }
  get<T>(coll: Coll, id: string): T | undefined {
    const r = this.c(coll).find((x) => x.obj.id === id);
    return r ? JSON.parse(JSON.stringify(r.obj)) : undefined;
  }
  findBy<T>(coll: Coll, key: string): T[] {
    return this.c(coll)
      .filter((r) => r.key === key)
      .map((r) => JSON.parse(JSON.stringify(r.obj)));
  }
  put(coll: Coll, obj: { id: string }, key = "") {
    const list = this.c(coll);
    const i = list.findIndex((x) => x.obj.id === obj.id);
    const rec = { obj: JSON.parse(JSON.stringify(obj)), key: key || (i >= 0 ? list[i].key : "") };
    if (i >= 0) list[i] = rec;
    else list.push(rec);
    this.save();
  }
  del(coll: Coll, id: string) {
    this.data[coll] = this.c(coll).filter((x) => x.obj.id !== id);
    this.save();
  }
}

export function makeNodeEnv(opts: { dataDir: string; demo?: boolean; aiMock?: boolean }): Env {
  const propFile = path.join(opts.dataDir, "dev-props.json");
  const props: Record<string, string> = fs.existsSync(propFile) ? JSON.parse(fs.readFileSync(propFile, "utf8")) : {};
  for (const k of ["GEMINI_API_KEY", "GEMINI_MODEL", "OPENAI_API_KEY", "OPENAI_MODEL", "AI_PROVIDER"]) if (process.env[k] && !props[k]) props[k] = process.env[k]!;
  const cache: Record<string, string> = {};
  return {
    store: new FileStore(path.join(opts.dataDir, "dev-db.json")),
    prop: (n) => props[n] ?? null,
    setProp: (n, v) => {
      props[n] = v;
      fs.mkdirSync(opts.dataDir, { recursive: true });
      fs.writeFileSync(propFile, JSON.stringify(props, null, 2));
    },
    hmacHex: (key, msg) => crypto.createHmac("sha256", key).update(msg).digest("hex"),
    randomId: () => crypto.randomBytes(8).toString("hex"),
    postJson: (url, body, headers = {}) => {
      // gọi HTTP đồng bộ giống UrlFetchApp (chỉ dùng cho máy chủ dev)
      const script = `const i=JSON.parse(require('fs').readFileSync(0,'utf8'));fetch(i.url,{method:'POST',headers:{'Content-Type':'application/json',...i.headers},body:JSON.stringify(i.body)}).then(async r=>{process.stdout.write(JSON.stringify({status:r.status,text:await r.text()}))}).catch(e=>{process.stdout.write(JSON.stringify({status:599,text:String(e)}))})`;
      const out = execFileSync(process.execPath, ["-e", script], { input: JSON.stringify({ url, body, headers }), maxBuffer: 64 * 1024 * 1024, timeout: 170000 });
      return JSON.parse(out.toString());
    },
    cacheGetAll: (keys) => Object.fromEntries(keys.filter((k) => k in cache).map((k) => [k, cache[k]])),
    cachePutAll: (map) => Object.assign(cache, map),
    sendMail: (to, subject, html) => {
      fs.mkdirSync(opts.dataDir, { recursive: true });
      fs.appendFileSync(path.join(opts.dataDir, "dev-mails.html"), `<hr><p><b>Tới:</b> ${to}<br><b>Tiêu đề:</b> ${subject}</p>${html}\n`);
      console.log(`[email giả lập] tới ${to}: ${subject}`);
    },
    mailQuota: () => 100,
    demo: opts.demo,
    aiMock: opts.aiMock,
  };
}
