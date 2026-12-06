"use client";
// Nhập danh sách học sinh từ file Excel (.xlsx) hoặc CSV theo file mẫu
import { useState } from "react";
import { api, downloadCsv } from "@/lib/client";
import { useToast } from "@/components/Providers";

type Row = { name: string; username: string; password: string; className: string };
type Result = Row & { status: string };

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

function norm(h: string) {
  return h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z]/g, "");
}

/** Nhận diện cột theo tiêu đề (không phân biệt dấu, hoa/thường) */
function toRows(table: string[][]): Row[] {
  if (!table.length) return [];
  const head = table[0].map((h) => norm(String(h ?? "")));
  const find = (...keys: string[]) => head.findIndex((h) => keys.some((k) => h.includes(k)));
  let iName = find("hovaten", "hoten", "ten", "name");
  const iUser = find("tendangnhap", "dangnhap", "username", "email", "taikhoan");
  const iPw = find("matkhau", "password");
  const iClass = find("lop", "class");
  if (iName === iUser) iName = head.findIndex((h, i) => i !== iUser && (h.includes("hoten") || h.includes("hovaten") || h === "ten"));
  const hasHeader = iName >= 0;
  const body = hasHeader ? table.slice(1) : table;
  const col = (r: string[], i: number, fallback: number) => String((i >= 0 ? r[i] : r[fallback]) ?? "").trim();
  return body
    .map((r) => ({
      name: col(r, hasHeader ? iName : -1, 0),
      username: col(r, hasHeader ? iUser : -1, 1),
      password: col(r, hasHeader ? iPw : -1, 2),
      className: col(r, hasHeader ? iClass : -1, 3),
    }))
    .filter((r) => r.name && !/^(stt|\d+)$/i.test(r.name));
}

function parseCsv(text: string): string[][] {
  const sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      out.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    out.push(row);
  }
  return out.filter((r) => r.some((x) => x.trim()));
}

export function ImportStudents({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [defPw, setDefPw] = useState("123456");
  const [busy, setBusy] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  const onFile = async (file: File) => {
    setResults([]);
    try {
      let table: string[][];
      if (/\.xlsx$/i.test(file.name)) {
        const { default: readXlsx } = await import("read-excel-file");
        const data = await readXlsx(file).catch(() => {
          throw new Error("Không đọc được file Excel này. Hãy mở bằng Excel → Lưu thành (Save As) → CSV UTF-8, rồi chọn lại file .csv.");
        });
        table = data.map((r) => r.map((c) => (c === null || c === undefined ? "" : String(c))));
      } else if (/\.(csv|txt)$/i.test(file.name)) {
        table = parseCsv((await file.text()).replace(/^﻿/, ""));
      } else throw new Error("Chỉ nhận file .xlsx hoặc .csv (Excel → Lưu thành → CSV UTF-8).");
      const r = toRows(table);
      if (!r.length) throw new Error("Không đọc được học sinh nào. Hãy dùng đúng file mẫu (cột Họ và tên ở cột A).");
      setRows(r);
      toast(`Đọc được ${r.length} học sinh. Kiểm tra lại rồi bấm “Tạo tài khoản”.`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const run = async () => {
    if (defPw.length < 6) return toast("Mật khẩu mặc định tối thiểu 6 ký tự.", "error");
    const all: Result[] = [];
    try {
      for (let i = 0; i < rows.length; i += 20) {
        setBusy(Math.min(rows.length, i + 20));
        const r = await api<{ results: Result[] }>("admin.users.import", { rows: rows.slice(i, i + 20), defaultPassword: defPw });
        all.push(...r.results);
        setResults([...all]);
      }
      const ok = all.filter((x) => x.status === "Đã tạo").length;
      toast(`Đã tạo ${ok}/${all.length} tài khoản.`, "success");
      setRows([]);
      onDone();
    } catch (e) {
      toast((e as Error).message, "error");
    }
    setBusy(0);
  };

  const exportList = () =>
    downloadCsv(
      "tai-khoan-hoc-sinh.csv",
      ["Họ và tên", "Lớp", "Tên đăng nhập", "Mật khẩu", "Trạng thái"],
      results.map((r) => [r.name, r.className, r.username, r.password, r.status]),
    );

  return (
    <div className="card overflow-hidden">
      <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-sky-500 to-violet-500" />
      <div className="space-y-3 p-5">
        <div className="font-semibold">📥 Nhập danh sách học sinh từ Excel</div>
        <ol className="list-decimal space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
          <li>
            Tải file mẫu:{" "}
            <a className="font-semibold text-emerald-600 underline" href={`${BASE}/mau-danh-sach-hoc-sinh.xlsx`} download>
              Excel (.xlsx)
            </a>{" "}
            hoặc{" "}
            <a className="font-semibold text-sky-600 underline" href={`${BASE}/mau-danh-sach-hoc-sinh.csv`} download>
              CSV
            </a>
          </li>
          <li>Điền Họ và tên, Lớp. Tên đăng nhập và mật khẩu có thể bỏ trống — hệ thống tự tạo (VD: 12a1.nguyenvanan).</li>
          <li>Chọn file bên dưới → kiểm tra → bấm Tạo tài khoản → tải danh sách tài khoản để phát cho học sinh.</li>
        </ol>
        <input type="file" accept=".xlsx,.csv,.txt" className="input text-sm" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        {rows.length > 0 && (
          <>
            <div className="max-h-56 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 text-left dark:bg-slate-800">
                  <tr>
                    <th className="px-2 py-1.5">#</th>
                    <th className="px-2 py-1.5">Họ và tên</th>
                    <th className="px-2 py-1.5">Lớp</th>
                    <th className="px-2 py-1.5">Tên đăng nhập</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-2 py-1">{i + 1}</td>
                      <td className="px-2 py-1">{r.name}</td>
                      <td className="px-2 py-1">{r.className}</td>
                      <td className="px-2 py-1 text-slate-500">{r.username || "(tự tạo)"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="label">Mật khẩu mặc định (cho ô trống)</label>
            <input className="input" value={defPw} onChange={(e) => setDefPw(e.target.value)} />
            <button className="btn-primary w-full" disabled={!!busy} onClick={run}>
              {busy ? `Đang tạo… ${busy}/${rows.length}` : `Tạo ${rows.length} tài khoản`}
            </button>
          </>
        )}
        {results.length > 0 && (
          <div className="rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-900/20">
            <div>
              Kết quả: <b>{results.filter((r) => r.status === "Đã tạo").length}</b> tạo mới, {results.filter((r) => r.status !== "Đã tạo").length} bỏ qua/lỗi.
            </div>
            <button className="btn-ghost mt-2 w-full text-xs" onClick={exportList}>
              ⬇️ Tải danh sách tài khoản (CSV) để in phát cho học sinh
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
