"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { QuestionView } from "@/components/QuestionView";
import { Spinner, ErrorBox, Modal } from "@/components/ui";
import { useToast } from "@/components/Providers";
import { ThemeToggle } from "@/components/Navbar";
import { guestKey, updateGuest, siteUrl } from "@/lib/guest";
import type { PublicQuestion, Response } from "@/lib/types";

interface View {
  id: string;
  title: string;
  status: "in_progress" | "submitted";
  deadline: string;
  serverNow: string;
  questions: PublicQuestion[];
  responses: Response[];
  flags: boolean[];
}

const PART_NAME = { mcq: "Phần I · Trắc nghiệm", tf: "Phần II · Đúng/Sai", sa: "Phần III · Trả lời ngắn" } as const;

function answerState(r: Response | undefined, type: string): "none" | "partial" | "full" {
  if (!r) return "none";
  if (type === "mcq") return r.mcq !== null && r.mcq !== undefined ? "full" : "none";
  if (type === "tf") {
    const n = (r.tf || []).filter((x) => x !== null && x !== undefined).length;
    return n === 4 ? "full" : n ? "partial" : "none";
  }
  return r.sa?.trim() ? "full" : "none";
}

function AttemptPage() {
  const sp = useSearchParams();
  const id = sp.get("id") || "";
  const isGuest = sp.get("g") === "1";
  const gq = isGuest ? "&g=1" : "";
  const call = <T,>(kind: "get" | "save" | "submit", extra: Record<string, unknown> = {}) =>
    isGuest ? api<T>(`guest.${kind}`, { id, key: guestKey(id), site: siteUrl(), ...extra }) : api<T>(`attempts.${kind}`, { id, ...extra });
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [responses, setResponses] = useState<Response[]>([]);
  const [flags, setFlags] = useState<boolean[]>([]);
  const [cur, setCur] = useState(0);
  const [remain, setRemain] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const offset = useRef(0);
  const dirty = useRef(false);
  const autoTried = useRef(0);
  const latest = useRef<{ responses: Response[]; flags: boolean[] }>({ responses: [], flags: [] });
  const key = `ltt-attempt-${id}`;

  // ---- tải bài làm ----
  useEffect(() => {
    call<{ attempt: View }>("get")
      .then(({ attempt }) => {
        if (attempt.status === "submitted") return router.replace(`/result?id=${id}${gq}`);
        offset.current = new Date(attempt.serverNow).getTime() - Date.now();
        let resp = attempt.responses,
          fl = attempt.flags;
        try {
          const local = JSON.parse(localStorage.getItem(key) || "null");
          if (local && local.synced === false && Array.isArray(local.responses) && local.responses.length === attempt.questions.length) {
            resp = local.responses;
            fl = local.flags;
            dirty.current = true;
            setSaveState("dirty");
          }
        } catch {}
        latest.current = { responses: resp, flags: fl };
        setResponses(resp);
        setFlags(fl);
        setV(attempt);
      })
      .catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key, router]);

  // ---- lưu ----
  const save = useCallback(async () => {
    if (!dirty.current) return true;
    dirty.current = false;
    setSaveState("saving");
    try {
      await call("save", { ...latest.current });
      try {
        localStorage.setItem(key, JSON.stringify({ ...latest.current, synced: !dirty.current, ts: Date.now() }));
      } catch {}
      setSaveState(dirty.current ? "dirty" : "saved");
      return true;
    } catch (e) {
      dirty.current = true;
      setSaveState("error");
      if ((e as { status?: number }).status === 409) router.replace(`/result?id=${id}${gq}`);
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key, router]);

  const update = (r: Response[], f: boolean[]) => {
    latest.current = { responses: r, flags: f };
    dirty.current = true;
    setSaveState("dirty");
    try {
      localStorage.setItem(key, JSON.stringify({ responses: r, flags: f, synced: false, ts: Date.now() }));
    } catch {}
  };

  useEffect(() => {
    if (saveState !== "dirty") return;
    const t = setTimeout(save, 2500);
    return () => clearTimeout(t);
  }, [saveState, responses, flags, save]);
  useEffect(() => {
    if (saveState !== "error") return;
    const t = setTimeout(save, 8000);
    return () => clearTimeout(t);
  }, [saveState, save]);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  // ---- nộp bài ----
  const submit = useCallback(
    async (auto = false) => {
      if (submitting) return;
      setSubmitting(true);
      setConfirm(false);
      await save();
      try {
        const res = await call<{ attempt: { result?: { score10: number }; submittedAt?: string; guest?: { mailedAt?: string; teacherEmail?: string } } }>("submit");
        if (isGuest) updateGuest(id, { score10: res.attempt.result?.score10, submittedAt: res.attempt.submittedAt });
        if (res.attempt.guest?.mailedAt) toast(`Đã gửi điểm tới thầy/cô (${res.attempt.guest.teacherEmail}).`, "success");
        try {
          localStorage.removeItem(key);
        } catch {}
        dirty.current = false;
        toast(auto ? "Hết giờ! Hệ thống đã tự động nộp bài." : "Nộp bài thành công!", auto ? "info" : "success");
        router.replace(`/result?id=${id}${gq}`);
      } catch (e) {
        toast((e as Error).message, "error");
        setSubmitting(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, key, router, save, submitting, toast],
  );

  // ---- đồng hồ ----
  useEffect(() => {
    if (!v) return;
    const tick = () => {
      const r = Math.max(0, Math.floor((new Date(v.deadline).getTime() - (Date.now() + offset.current)) / 1000));
      setRemain(r);
      if (r <= 0 && Date.now() - autoTried.current > 15000) {
        autoTried.current = Date.now();
        submit(true);
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [v, submit]);

  // ---- phím tắt ----
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!v || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") setCur((c) => Math.min(v.questions.length - 1, c + 1));
      if (e.key === "ArrowLeft") setCur((c) => Math.max(0, c - 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [v]);

  const stats = useMemo(() => {
    if (!v) return { done: 0, partial: 0, none: 0, flagged: 0 };
    const st = v.questions.map((q, i) => answerState(responses[i], q.type));
    return { done: st.filter((s) => s === "full").length, partial: st.filter((s) => s === "partial").length, none: st.filter((s) => s === "none").length, flagged: flags.filter(Boolean).length };
  }, [v, responses, flags]);

  if (err) return <ErrorBox message={err} onRetry={() => location.reload()} />;
  if (!v) return <Spinner label="Đang mở đề..." />;

  const q = v.questions[cur];
  const mm = remain !== null ? String(Math.floor(remain / 60)).padStart(2, "0") : "--";
  const ss = remain !== null ? String(remain % 60).padStart(2, "0") : "--";
  const low = remain !== null && remain < 300;

  const parts: { type: PublicQuestion["type"]; idx: number[] }[] = [];
  v.questions.forEach((qq, i) => {
    const last = parts[parts.length - 1];
    if (last && last.type === qq.type) last.idx.push(i);
    else parts.push({ type: qq.type, idx: [i] });
  });

  const navigator = (
    <div className="space-y-4">
      {parts.map((p, pi) => (
        <div key={pi}>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{PART_NAME[p.type]}</div>
          <div className="grid grid-cols-6 gap-1.5">
            {p.idx.map((i) => {
              const s = answerState(responses[i], v.questions[i].type);
              return (
                <button
                  key={i}
                  onClick={() => {
                    setCur(i);
                    setNavOpen(false);
                  }}
                  className={`relative h-9 rounded-lg text-sm font-semibold transition ${i === cur ? "ring-2 ring-brand-500 ring-offset-1 dark:ring-offset-slate-900" : ""} ${s === "full" ? "bg-brand-600 text-white" : s === "partial" ? "bg-brand-200 text-brand-900 dark:bg-brand-800 dark:text-brand-100" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}
                  aria-label={`Câu ${i + 1}`}
                >
                  {i + 1}
                  {flags[i] && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-500 dark:border-slate-900" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-brand-600" /> Đã làm ({stats.done})
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-brand-200" /> Làm dở ({stats.partial})
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-700" /> Chưa làm ({stats.none})
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-full bg-amber-500" /> Cần xem lại ({stats.flagged})
        </span>
      </div>
    </div>
  );

  return (
    <div className="-mt-6 pb-20">
      <div className="sticky top-0 z-40 -mx-4 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Link href="/exams" className="hidden text-sm text-slate-500 hover:text-brand-600 sm:block" title="Thoát (bài vẫn được lưu)">
            ←
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{v.title}</div>
            <div className="text-xs text-slate-500">
              {saveState === "saved" ? "✓ Đã lưu" : saveState === "saving" ? "Đang lưu..." : saveState === "error" ? "⚠ Mất kết nối – đã lưu tạm trên máy, sẽ thử lại" : "Có thay đổi chưa lưu"}
            </div>
          </div>
          <div className={`rounded-xl px-3 py-1.5 font-mono text-lg font-bold tabular-nums ${low ? "animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : "bg-slate-100 dark:bg-slate-800"}`} aria-live="polite" title="Thời gian còn lại">
            ⏱ {mm}:{ss}
          </div>
          <ThemeToggle />
          <button className="btn-ghost hidden px-3 py-1.5 sm:inline-flex" onClick={() => save().then((ok) => toast(ok ? "Đã lưu bài làm." : "Chưa lưu được, sẽ thử lại.", ok ? "success" : "error"))}>
            Lưu bài
          </button>
          <button className="btn-primary px-4 py-1.5" disabled={submitting} onClick={() => setConfirm(true)}>
            Nộp bài
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          <QuestionView key={cur} q={q} index={cur} mode="answer" response={responses[cur]} onChange={(r) => {
            const nr = [...responses];
            nr[cur] = r;
            setResponses(nr);
            update(nr, flags);
          }} />
          <div className="mt-3 flex items-center justify-between gap-2">
            <button className="btn-ghost whitespace-nowrap px-3" disabled={cur === 0} onClick={() => setCur(cur - 1)}>
              ← <span className="hidden sm:inline">Câu trước</span>
            </button>
            <button
              className={`btn ${flags[cur] ? "bg-amber-500 text-white hover:bg-amber-600" : "border border-amber-300 text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-900/20"}`}
              onClick={() => {
                const nf = [...flags];
                nf[cur] = !nf[cur];
                setFlags(nf);
                update(responses, nf);
              }}
            >
              <span className="whitespace-nowrap">{flags[cur] ? "★ Đã đánh dấu" : "☆ Xem lại sau"}</span>
            </button>
            <button className="btn-ghost whitespace-nowrap px-3" disabled={cur === v.questions.length - 1} onClick={() => setCur(cur + 1)}>
              <span className="hidden sm:inline">Câu sau</span> →
            </button>
          </div>
        </div>
        <aside className="hidden lg:block">
          <div className="card sticky top-20 p-4">{navigator}</div>
        </aside>
      </div>

      {/* thanh dưới cho điện thoại / máy tính bảng */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-950/95">
        <button className="btn-ghost w-full" onClick={() => setNavOpen(true)}>
          ☰ Danh sách câu · {stats.done}/{v.questions.length} đã làm{stats.flagged ? ` · ${stats.flagged} cần xem lại` : ""}
        </button>
      </div>
      <Modal open={navOpen} onClose={() => setNavOpen(false)} title="Danh sách câu hỏi">
        {navigator}
      </Modal>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Xác nhận nộp bài"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setConfirm(false)}>
              Làm tiếp
            </button>
            <button className="btn-primary" disabled={submitting} onClick={() => submit(false)}>
              {submitting ? "Đang nộp..." : "Nộp bài"}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-brand-50 p-3 dark:bg-brand-900/30">
            <div className="text-2xl font-bold text-brand-700 dark:text-brand-300">{stats.done}</div>
            <div className="text-xs text-slate-500">Đã làm</div>
          </div>
          <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <div className="text-2xl font-bold">{stats.none + stats.partial}</div>
            <div className="text-xs text-slate-500">Chưa làm/làm dở</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/30">
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-300">{stats.flagged}</div>
            <div className="text-xs text-slate-500">Cần xem lại</div>
          </div>
        </div>
        {stats.none + stats.partial > 0 && <p className="mt-3 text-sm text-rose-600 dark:text-rose-300">Bạn còn {stats.none + stats.partial} câu chưa hoàn thành. Câu bỏ trống không được tính điểm.</p>}
        <p className="mt-2 text-sm text-slate-500">Sau khi nộp, bạn không thể sửa bài làm.</p>
      </Modal>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Đang mở đề..." />}>
      <AttemptPage />
    </Suspense>
  );
}
