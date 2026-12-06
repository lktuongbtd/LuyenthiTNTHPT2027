"use client";
// Danh sách câu hỏi do AI tạo/nhận dạng: xem trước, sửa nhanh, trạng thái kiểm tra và đối chiếu
import { useMemo, useState } from "react";
import { QuestionView } from "./QuestionView";
import { LevelBadge } from "./ui";
import { katexErrors } from "@/lib/latex-check";
import type { Question, Level, QType, AICheck } from "@/lib/types";

export interface Draft {
  type: QType;
  stem: string;
  options?: string[];
  answer?: number;
  statements?: string[];
  tfAnswers?: boolean[];
  saAnswer?: number;
  saDecimals?: number;
  solution: string;
  level: Level;
  topic: string;
  figureNote?: string;
  number?: number;
  sourceIndex?: number;
  errors: string[];
  aiCheck?: AICheck;
  _id?: string; // khoá hiển thị phía trình duyệt
}

export const TOPIC_OPTIONS: [string, string][] = [
  ["dao-ham", "Ứng dụng đạo hàm"],
  ["tich-phan", "Nguyên hàm – Tích phân"],
  ["oxyz", "Toạ độ Oxyz"],
  ["thong-ke", "Thống kê"],
  ["xac-suat", "Xác suất"],
  ["mu-log", "Mũ – Logarit"],
  ["hhkg", "Hình học không gian"],
  ["lg-day-so", "Lượng giác – Dãy số"],
];

let seq = 0;
export function withIds(list: Draft[]): Draft[] {
  return list.map((d) => ({ ...d, _id: d._id || `d${++seq}` }));
}

export function draftIssues(d: Draft): string[] {
  const texts = [d.stem, d.solution, ...(d.options || []), ...(d.statements || [])];
  return Array.from(new Set([...d.errors, ...texts.flatMap((t) => katexErrors(t))]));
}

/** Kiểm tra lại cấu trúc phía trình duyệt sau khi giáo viên sửa (máy chủ sẽ kiểm tra lần nữa khi lưu) */
export function recheck(d: Draft): Draft {
  const e: string[] = [];
  if (!d.stem.trim()) e.push("Thiếu đề bài");
  if (!d.solution.trim()) e.push("Chưa có lời giải");
  if (d.type === "mcq") {
    if ((d.options || []).length !== 4 || (d.options || []).some((o) => !o.trim())) e.push("Cần đủ 4 phương án");
    else if (new Set((d.options || []).map((o) => o.replace(/\s+/g, ""))).size !== 4) e.push("Các phương án bị trùng nhau");
    if (d.answer === undefined) e.push("Chưa có đáp án");
  } else if (d.type === "tf") {
    if ((d.statements || []).length !== 4 || (d.statements || []).some((o) => !o.trim())) e.push("Cần đủ 4 mệnh đề");
    if (!d.tfAnswers || d.tfAnswers.length !== 4) e.push("Chưa có đáp án");
  } else {
    if (d.saAnswer === undefined || !isFinite(d.saAnswer)) e.push("Chưa có đáp án");
    else if (String(d.saAnswer).replace(".", ",").length > 4) e.push("Đáp số vượt quá 4 ký tự");
  }
  return { ...d, errors: e };
}

function toQuestion(d: Draft): Question {
  return { type: d.type, stem: d.stem, options: d.options, answer: d.answer, statements: d.statements, tfAnswers: d.tfAnswers, saAnswer: d.saAnswer, saDecimals: d.saDecimals, solution: d.solution || "(chưa có lời giải)", level: d.level, topic: d.topic, source: "draft", verified: false };
}

function CheckChip({ c }: { c?: AICheck }) {
  if (!c) return <span className="chip bg-slate-100 text-slate-500 dark:bg-slate-800">Chưa đối chiếu</span>;
  if (c.status === "match") return <span className="chip bg-sky-100 text-sky-700">✓ AI giải đối chiếu khớp</span>;
  if (c.status === "mismatch") return <span className="chip bg-rose-100 text-rose-700">⚠ AI giải ra {c.solverAnswer}</span>;
  if (c.status === "unsolved") return <span className="chip bg-amber-100 text-amber-700">{c.solverAnswer ? `AI đề xuất: ${c.solverAnswer}` : "AI chưa giải được"}</span>;
  return <span className="chip bg-rose-100 text-rose-700">Lỗi đối chiếu</span>;
}

function DraftCard({ d, index, selected, onSelect, onChange, onRemove, label }: { d: Draft; index: number; selected: boolean; onSelect: (v: boolean) => void; onChange: (d: Draft) => void; onRemove: () => void; label?: string }) {
  const [editing, setEditing] = useState(false);
  const issues = useMemo(() => draftIssues(d), [d]);
  const set = (patch: Partial<Draft>) => onChange(recheck({ ...d, ...patch, aiCheck: patch.aiCheck ?? (patch.stem !== undefined || patch.answer !== undefined || patch.tfAnswers !== undefined || patch.saAnswer !== undefined || patch.options !== undefined ? undefined : d.aiCheck) }));
  return (
    <div className={`rounded-2xl border-2 ${selected ? "border-violet-400" : "border-transparent"}`}>
      <div className="mb-1 flex flex-wrap items-center gap-2 px-1 text-xs">
        <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={selected} onChange={(e) => onSelect(e.target.checked)} aria-label="Chọn câu" />
        {label && <span className="font-semibold text-slate-500">{label}</span>}
        <LevelBadge level={d.level} />
        <CheckChip c={d.aiCheck} />
        {issues.length ? <span className="chip bg-rose-100 text-rose-700">{issues.length} vấn đề</span> : <span className="chip bg-emerald-100 text-emerald-700">Cấu trúc & công thức hợp lệ</span>}
        {d.figureNote && <span className="chip bg-amber-100 text-amber-700">Đề gốc có hình</span>}
        <span className="ml-auto flex gap-1">
          {d.aiCheck?.solverAnswer && d.aiCheck.status !== "match" && (
            <button
              className="btn-ghost px-2 py-1 text-xs"
              title="Thay đáp án bằng đáp án AI giải độc lập"
              onClick={() => {
                const s = d.aiCheck!.solverAnswer!;
                if (d.type === "mcq") set({ answer: "ABCD".indexOf(s), aiCheck: { ...d.aiCheck!, status: "match" } });
                else if (d.type === "tf") set({ tfAnswers: s.split("").map((c) => c === "Đ"), aiCheck: { ...d.aiCheck!, status: "match" } });
                else set({ saAnswer: Number(s.replace(",", ".")), aiCheck: { ...d.aiCheck!, status: "match" } });
              }}
            >
              Dùng đáp án AI
            </button>
          )}
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(!editing)}>
            {editing ? "Xong" : "Sửa"}
          </button>
          <button className="btn-ghost px-2 py-1 text-xs text-rose-600" onClick={onRemove}>
            Bỏ
          </button>
        </span>
      </div>
      <QuestionView q={toQuestion(d)} index={index} mode="preview" />
      {d.figureNote && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">Hình trong đề gốc: {d.figureNote}</p>}
      {issues.length > 0 && (
        <ul className="mt-2 list-inside list-disc rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
          {issues.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      {d.aiCheck?.note && <p className="mt-2 px-1 text-xs text-slate-500">Ghi chú AI: {d.aiCheck.note}</p>}
      {editing && (
        <div className="card mt-2 space-y-3 p-4">
          <div className="grid grid-cols-3 gap-2">
            <select className="input" value={d.type} onChange={(e) => set({ type: e.target.value as QType, options: d.options || ["", "", "", ""], statements: d.statements || ["", "", "", ""] })}>
              <option value="mcq">Trắc nghiệm</option>
              <option value="tf">Đúng/Sai</option>
              <option value="sa">Trả lời ngắn</option>
            </select>
            <select className="input" value={d.level} onChange={(e) => set({ level: e.target.value as Level })}>
              <option value="NB">Nhận biết</option>
              <option value="TH">Thông hiểu</option>
              <option value="VD">Vận dụng</option>
              <option value="VDC">Vận dụng cao</option>
            </select>
            <select className="input" value={d.topic} onChange={(e) => set({ topic: e.target.value })}>
              {TOPIC_OPTIONS.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <textarea className="input min-h-[90px] font-mono text-sm" value={d.stem} onChange={(e) => set({ stem: e.target.value })} />
          {d.type === "mcq" &&
            (d.options || ["", "", "", ""]).map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" className="accent-emerald-600" checked={d.answer === i} onChange={() => set({ answer: i })} aria-label={`Đáp án ${"ABCD"[i]}`} />
                <b className="w-4">{"ABCD"[i]}</b>
                <input className="input font-mono text-sm" value={o} onChange={(e) => set({ options: (d.options || ["", "", "", ""]).map((x, j) => (j === i ? e.target.value : x)) })} />
              </div>
            ))}
          {d.type === "tf" &&
            (d.statements || ["", "", "", ""]).map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <b className="w-4">{"abcd"[i]}</b>
                <input className="input font-mono text-sm" value={o} onChange={(e) => set({ statements: (d.statements || ["", "", "", ""]).map((x, j) => (j === i ? e.target.value : x)) })} />
                <select className="input w-24" value={d.tfAnswers ? (d.tfAnswers[i] ? "1" : "0") : ""} onChange={(e) => set({ tfAnswers: [0, 1, 2, 3].map((k) => (k === i ? e.target.value === "1" : d.tfAnswers?.[k] ?? true)) })}>
                  <option value="" disabled>
                    ?
                  </option>
                  <option value="1">Đúng</option>
                  <option value="0">Sai</option>
                </select>
              </div>
            ))}
          {d.type === "sa" && (
            <div className="flex gap-2">
              <input className="input font-mono" placeholder="Đáp số" value={d.saAnswer === undefined ? "" : String(d.saAnswer).replace(".", ",")} onChange={(e) => set({ saAnswer: e.target.value.trim() === "" ? undefined : Number(e.target.value.replace(",", ".")) })} />
              <select className="input w-40" value={d.saDecimals ?? 0} onChange={(e) => set({ saDecimals: Number(e.target.value) })}>
                <option value={0}>Số nguyên</option>
                <option value={1}>1 chữ số thập phân</option>
                <option value={2}>2 chữ số thập phân</option>
              </select>
            </div>
          )}
          <textarea className="input min-h-[110px] font-mono text-sm" placeholder="Lời giải chi tiết" value={d.solution} onChange={(e) => set({ solution: e.target.value })} />
          <p className="text-xs text-slate-500">Sửa đề hoặc đáp án sẽ xoá kết quả đối chiếu AI cũ; bấm “AI giải & đối chiếu” để kiểm tra lại.</p>
        </div>
      )}
    </div>
  );
}

export function DraftList({ drafts, setDrafts, selected, setSelected, labelOf }: { drafts: Draft[]; setDrafts: (d: Draft[]) => void; selected: string[]; setSelected: (s: string[]) => void; labelOf?: (d: Draft, i: number) => string }) {
  return (
    <div className="space-y-5">
      {drafts.map((d, i) => (
        <DraftCard
          key={d._id}
          d={d}
          index={i}
          label={labelOf?.(d, i)}
          selected={selected.includes(d._id!)}
          onSelect={(v) => setSelected(v ? [...selected, d._id!] : selected.filter((x) => x !== d._id))}
          onChange={(nd) => setDrafts(drafts.map((x) => (x._id === d._id ? nd : x)))}
          onRemove={() => {
            setDrafts(drafts.filter((x) => x._id !== d._id));
            setSelected(selected.filter((x) => x !== d._id));
          }}
        />
      ))}
    </div>
  );
}

/** Chạy một tác vụ theo lô tuần tự (Apps Script giới hạn thời gian mỗi lần gọi) */
export async function inBatches<T, R>(items: T[], size: number, fn: (batch: T[], index: number) => Promise<R[]>, onProgress?: (done: number, total: number) => void): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await fn(items.slice(i, i + size), i)));
    onProgress?.(Math.min(items.length, i + size), items.length);
  }
  return out;
}

export function draftPayload(d: Draft) {
  const { errors: _e, _id: _i, number: _n, sourceIndex: _s, ...rest } = d;
  void [_e, _i, _n, _s];
  return rest;
}
