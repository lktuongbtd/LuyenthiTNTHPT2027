/*
 * Điểm vào Google Apps Script. Được đóng gói (esbuild) thành gas/dist/Code.gs.
 * Dữ liệu lưu trong Google Sheet: mỗi tập dữ liệu một trang tính, mỗi bản ghi một dòng:
 *   cột A = id, cột B = khoá phụ (email / userId), cột C = thời điểm cập nhật, cột D trở đi = JSON (chia đoạn ≤ 40.000 ký tự).
 */
import { dispatch, needsLock, setupInstance, API_VERSION } from "../src/server/core";
import type { Env, Store, Coll } from "../src/server/env";

declare const MailApp: any, SpreadsheetApp: any, PropertiesService: any, Utilities: any, UrlFetchApp: any, CacheService: any, LockService: any, ContentService: any, Logger: any;

const CHUNK = 40000;
const HEAD = ["id", "key", "updated"];

class SheetStore implements Store {
  private ss: any;
  private loaded: Record<string, { rows: Map<string, { row: number; key: string; obj: any }> } | undefined> = {};
  private sheets: Record<string, any> = {};
  constructor(id: string) {
    this.ss = SpreadsheetApp.openById(id);
  }
  private sheet(coll: Coll) {
    if (this.sheets[coll]) return this.sheets[coll];
    let sh = this.ss.getSheetByName(coll);
    if (!sh) {
      sh = this.ss.insertSheet(coll);
      sh.getRange(1, 1, 1, 4).setValues([[...HEAD, "json"]]);
      sh.setFrozenRows(1);
      sh.getRange("A:Z").setNumberFormat("@");
    }
    return (this.sheets[coll] = sh);
  }
  private parseRow(v: any[]) {
    const json = v
      .slice(3)
      .map((c: any) => String(c || ""))
      .filter((c: string) => c)
      .map((c: string) => (c.charAt(0) === "~" ? c.slice(1) : c))
      .join("");
    return json ? JSON.parse(json) : null;
  }
  private loadAll(coll: Coll) {
    if (this.loaded[coll]) return this.loaded[coll]!;
    const sh = this.sheet(coll);
    const last = sh.getLastRow();
    const rows = new Map<string, { row: number; key: string; obj: any }>();
    if (last >= 2) {
      const vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
      vals.forEach((v: any[], i: number) => {
        if (!v[0]) return;
        const obj = this.parseRow(v);
        if (obj) rows.set(String(v[0]), { row: i + 2, key: String(v[1] || ""), obj });
      });
    }
    return (this.loaded[coll] = { rows });
  }
  private findRow(coll: Coll, id: string): number {
    const sh = this.sheet(coll);
    if (sh.getLastRow() < 2) return -1;
    const cell = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
    return cell ? cell.getRow() : -1;
  }
  private clone<T>(o: T): T {
    return JSON.parse(JSON.stringify(o));
  }
  all<T>(coll: Coll): T[] {
    return Array.from(this.loadAll(coll).rows.values()).map((r) => this.clone(r.obj));
  }
  get<T>(coll: Coll, id: string): T | undefined {
    if (!id) return undefined;
    if (this.loaded[coll]) {
      const r = this.loaded[coll]!.rows.get(id);
      return r ? this.clone(r.obj) : undefined;
    }
    const row = this.findRow(coll, id);
    if (row < 0) return undefined;
    const sh = this.sheet(coll);
    const v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
    return this.parseRow(v) || undefined;
  }
  findBy<T>(coll: Coll, key: string): T[] {
    if (!key) return [];
    if (this.loaded[coll]) return Array.from(this.loaded[coll]!.rows.values()).filter((r) => r.key === key).map((r) => this.clone(r.obj));
    const sh = this.sheet(coll);
    if (sh.getLastRow() < 2) return [];
    const cells = sh.getRange(2, 2, sh.getLastRow() - 1, 1).createTextFinder(key).matchEntireCell(true).findAll();
    if (cells.length > 25) return this.all<any>(coll).filter((o) => this.loaded[coll]!.rows.get(o.id)?.key === key);
    const width = sh.getLastColumn();
    return cells.map((c: any) => this.parseRow(sh.getRange(c.getRow(), 1, 1, width).getValues()[0])).filter(Boolean);
  }
  put(coll: Coll, obj: { id: string }, key = "") {
    const sh = this.sheet(coll);
    const json = JSON.stringify(obj);
    const chunks: string[] = [];
    for (let i = 0; i < json.length; i += CHUNK) chunks.push("~" + json.slice(i, i + CHUNK));
    const row = this.findRow(coll, obj.id);
    let k = key;
    if (!k && row > 0) k = String(sh.getRange(row, 2).getValue() || "");
    const values = [obj.id, k, new Date().toISOString(), ...chunks];
    const width = Math.max(values.length, row > 0 ? sh.getLastColumn() : values.length);
    while (values.length < width) values.push("");
    if (sh.getMaxColumns() < width) sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
    if (row > 0) sh.getRange(row, 1, 1, width).setValues([values]);
    else {
      sh.appendRow(values);
    }
    const c = this.loaded[coll];
    if (c) {
      const existing = c.rows.get(obj.id);
      c.rows.set(obj.id, { row: existing ? existing.row : sh.getLastRow(), key: k, obj: this.clone(obj) });
    }
  }
  del(coll: Coll, id: string) {
    const row = this.findRow(coll, id);
    if (row > 0) this.sheet(coll).deleteRow(row);
    this.loaded[coll] = undefined;
  }
}

function hex(bytes: number[]) {
  return bytes.map((b) => ((b < 0 ? b + 256 : b) as number).toString(16).padStart(2, "0")).join("");
}

function sheetId(): string {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty("SHEET_ID");
  if (id) return id;
  let ss: any = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch {
    ss = null;
  }
  if (!ss) ss = SpreadsheetApp.create("Luyện Toán TN.THPT2027 – Dữ liệu");
  id = ss.getId();
  props.setProperty("SHEET_ID", id);
  return id!;
}

function makeEnv(): Env {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  return {
    store: new SheetStore(sheetId()),
    prop: (n) => props.getProperty(n),
    setProp: (n, v) => props.setProperty(n, v),
    hmacHex: (key, msg) => hex(Utilities.computeHmacSha256Signature(msg, key, Utilities.Charset.UTF_8)),
    randomId: () => Utilities.getUuid().replace(/-/g, "").slice(0, 16),
    postJson: (url, body, headers = {}) => {
      const r = UrlFetchApp.fetch(url, { method: "post", contentType: "application/json", payload: JSON.stringify(body), headers, muteHttpExceptions: true });
      return { status: r.getResponseCode(), text: r.getContentText() };
    },
    cacheGetAll: (keys) => cache.getAll(keys) || {},
    cachePutAll: (map, ttl) => cache.putAll(map, Math.min(21600, ttl)),
    sendMail: (to, subject, html) => MailApp.sendEmail({ to, subject, htmlBody: html, name: "Luyện Toán TN.THPT2027" }),
    mailQuota: () => MailApp.getRemainingDailyQuota(),
  };
}

function json(o: unknown) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

export function doGet() {
  try {
    return json(dispatch(makeEnv(), { action: "ping" }));
  } catch (e) {
    return json({ ok: false, status: 500, error: String(e), version: API_VERSION });
  }
}

export function doPost(e: any) {
  let req: any;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch {
    return json({ ok: false, status: 400, error: "Dữ liệu gửi lên không phải JSON." });
  }
  const lock = needsLock(String(req.action)) ? LockService.getScriptLock() : null;
  try {
    if (lock && !lock.tryLock(25000)) return json({ ok: false, status: 503, error: "Máy chủ đang bận, vui lòng thử lại sau giây lát." });
    return json(dispatch(makeEnv(), req));
  } catch (err) {
    return json({ ok: false, status: 500, error: "Lỗi máy chủ: " + String(err) });
  } finally {
    if (lock) lock.releaseLock();
  }
}

/** Chạy hàm này MỘT LẦN trong trình soạn thảo Apps Script để cấp quyền, tạo bảng dữ liệu và lấy mã thiết lập. */
export function setup() {
  const env = makeEnv();
  const { setupCode } = setupInstance(env);
  let mail = "";
  try {
    mail = `\nSố email còn được gửi hôm nay: ${MailApp.getRemainingDailyQuota()}`;
  } catch {
    mail = "";
  }
  const msg = `Đã khởi tạo xong.${mail}\nGoogle Sheet dữ liệu: https://docs.google.com/spreadsheets/d/${sheetId()}\nMÃ THIẾT LẬP tài khoản quản trị đầu tiên: ${setupCode}`;
  Logger.log(msg);
  return msg;
}
