"use client";
import { useState } from "react";
import { MathText } from "./MathText";
import { Figure } from "./Figure";
import { LevelBadge } from "./ui";
import type { Question, PublicQuestion, Response, QuestionResult } from "@/lib/types";

const TYPE_LABEL = { mcq: "Trắc nghiệm", tf: "Đúng/Sai", sa: "Trả lời ngắn" } as const;
const L = "ABCD";

export const TOPIC_NAMES: Record<string, string> = {
  "dao-ham": "Ứng dụng đạo hàm",
  "tich-phan": "Nguyên hàm – Tích phân",
  oxyz: "Toạ độ Oxyz",
  "thong-ke": "Thống kê",
  "xac-suat": "Xác suất",
  "mu-log": "Mũ – Logarit",
  hhkg: "Hình học không gian",
  "lg-day-so": "Lượng giác – Dãy số",
};

function fmtNum(x: number | undefined, d = 2) {
  if (x === undefined) return "";
  return String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",");
}

export function QuestionView({
  q,
  index,
  mode,
  response,
  onChange,
  result,
  topicNames = TOPIC_NAMES,
}: {
  q: Question | PublicQuestion;
  index: number;
  mode: "answer" | "review" | "preview";
  response?: Response;
  onChange?: (r: Response) => void;
  result?: QuestionResult;
  topicNames?: Record<string, string>;
}) {
  const full = q as Question;
  const showKey = mode !== "answer";
  const [openSol, setOpenSol] = useState(mode === "preview" || (mode === "review" && !result?.correct));

  return (
    <article className="card p-4 sm:p-6">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-sm font-bold text-white">Câu {index + 1}</span>
        <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{TYPE_LABEL[q.type]}</span>
        {showKey && <LevelBadge level={q.level} />}
        {showKey && <span className="chip bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">{topicNames[q.topic] || q.topic}</span>}
        {mode === "review" && result && (
          <span
            className={`chip ml-auto ${result.correct ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : !result.answered ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300" : "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"}`}
          >
            {result.correct ? "✓ Đúng" : !result.answered ? "Bỏ trống" : q.type === "tf" ? `${result.partial}/4 ý đúng` : "✗ Sai"} · {fmtNum(result.score)}/{fmtNum(result.max)} điểm
          </span>
        )}
      </header>

      <MathText text={q.stem} className="text-[15px] sm:text-base" />
      <Figure svg={q.figure} />
      {q.table && (
        <div className="my-3 overflow-x-auto">
          <table className="mx-auto border-collapse text-sm">
            <thead>
              <tr>
                {q.table.head.map((h, i) => (
                  <th key={i} className="border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold dark:border-slate-700 dark:bg-slate-800">
                    <MathText text={h} inline />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className={`border border-slate-300 px-3 py-1.5 text-center dark:border-slate-700 ${j === 0 ? "font-semibold" : ""}`}>
                      <MathText text={c} inline />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ---- Trắc nghiệm ---- */}
      {q.type === "mcq" && q.options && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {q.options.map((o, i) => {
            const chosen = response?.mcq === i;
            const isKey = showKey && full.answer === i;
            let cls = "border-slate-200 hover:border-brand-400 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:bg-brand-900/20";
            if (mode === "answer" && chosen) cls = "border-brand-500 bg-brand-50 ring-2 ring-brand-200 dark:bg-brand-900/30 dark:ring-brand-800";
            if (showKey) {
              cls = "border-slate-200 dark:border-slate-700";
              if (isKey) cls = "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/25";
              else if (chosen) cls = "border-rose-400 bg-rose-50 dark:bg-rose-900/25";
            }
            return (
              <button
                key={i}
                type="button"
                disabled={mode !== "answer"}
                onClick={() => onChange?.({ mcq: chosen ? null : i })}
                className={`flex min-h-[52px] items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${cls} disabled:cursor-default`}
                aria-pressed={chosen}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${chosen || isKey ? (showKey && !isKey ? "bg-rose-500 text-white" : showKey ? "bg-emerald-600 text-white" : "bg-brand-600 text-white") : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{L[i]}</span>
                <MathText text={o} inline className="min-w-0 flex-1" />
                {showKey && chosen && <span className="text-xs font-semibold text-slate-500">Bạn chọn</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* ---- Đúng/Sai ---- */}
      {q.type === "tf" && q.statements && (
        <div className="mt-4 space-y-2">
          {q.statements.map((s, i) => {
            const val = response?.tf?.[i] ?? null;
            const key = showKey ? full.tfAnswers?.[i] : undefined;
            const right = showKey && val !== null && val === key;
            return (
              <div key={i} className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center ${showKey ? (right ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-900/15" : val === null ? "border-slate-200 dark:border-slate-700" : "border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-900/15") : "border-slate-200 dark:border-slate-700"}`}>
                <div className="flex min-w-0 flex-1 gap-2">
                  <span className="font-bold">{"abcd"[i]})</span>
                  <MathText text={s} inline className="min-w-0 flex-1" />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {[true, false].map((v) => {
                    const on = val === v;
                    const isKey = showKey && key === v;
                    return (
                      <button
                        key={String(v)}
                        type="button"
                        disabled={mode !== "answer"}
                        onClick={() => {
                          const arr = [...(response?.tf || [null, null, null, null])];
                          arr[i] = on ? null : v;
                          onChange?.({ tf: arr });
                        }}
                        className={`min-w-[64px] rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition disabled:cursor-default ${on ? (v ? "border-emerald-500 bg-emerald-500 text-white" : "border-rose-500 bg-rose-500 text-white") : "border-slate-200 hover:border-slate-400 dark:border-slate-700"} ${isKey ? "ring-2 ring-emerald-400 ring-offset-1 dark:ring-offset-slate-900" : ""}`}
                        aria-pressed={on}
                      >
                        {v ? "Đúng" : "Sai"}
                      </button>
                    );
                  })}
                  {showKey && <span className="w-16 text-right text-xs font-semibold text-emerald-700 dark:text-emerald-300">Đáp án: {key ? "Đ" : "S"}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---- Trả lời ngắn ---- */}
      {q.type === "sa" && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-slate-600 dark:text-slate-300" htmlFor={`sa-${index}`}>
            Đáp số:
          </label>
          <input
            id={`sa-${index}`}
            className="input w-36 text-center font-mono text-lg tracking-widest"
            inputMode="decimal"
            maxLength={4}
            placeholder="____"
            disabled={mode !== "answer"}
            value={response?.sa ?? ""}
            onChange={(e) => onChange?.({ sa: e.target.value.replace(/[^0-9,.\-]/g, "").replace(".", ",") })}
          />
          {mode === "answer" && <span className="text-xs text-slate-500">Tối đa 4 ký tự gồm chữ số, dấu “-” và dấu “,”.</span>}
          {showKey && (
            <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Đáp án: {fmtNum(full.saAnswer, full.saDecimals ?? 2)}</span>
          )}
        </div>
      )}

      {/* ---- Lời giải ---- */}
      {showKey && full.solution && (
        <div className="mt-5">
          <button type="button" onClick={() => setOpenSol((x) => !x)} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            {openSol ? "▾ Ẩn lời giải chi tiết" : "▸ Xem lời giải chi tiết"}
          </button>
          {openSol && (
            <div className="mt-2 animate-fadeUp rounded-xl border border-brand-100 bg-brand-50/50 p-4 dark:border-brand-900 dark:bg-brand-900/10">
              <MathText text={full.solution} />
              <Figure svg={full.solutionFigure} caption="Hình minh hoạ lời giải" />
            </div>
          )}
        </div>
      )}
    </article>
  );
}
