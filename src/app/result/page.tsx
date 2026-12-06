"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { api, fmtDuration, fmtScore, fmtDate } from "@/lib/client";
import { QuestionView, TOPIC_NAMES } from "@/components/QuestionView";
import { Spinner, ErrorBox, Stat, Bar } from "@/components/ui";
import { useAuth, useToast } from "@/components/Providers";
import type { Question, Response, AttemptResult } from "@/lib/types";
import { guestKey, updateGuest, siteUrl, guestProfile, saveGuestProfile, addGuest } from "@/lib/guest";

interface View {
  id: string;
  title: string;
  mode: "exam" | "practice";
  examId?: string;
  topicId?: string;
  status: string;
  startedAt: string;
  submittedAt?: string;
  questions: Question[];
  responses: Response[];
  flags: boolean[];
  result?: AttemptResult;
  guest?: { name?: string; className?: string; teacherEmail?: string; mailedAt?: string; mailError?: string };
}

function ResultPage() {
  const sp = useSearchParams();
  const id = sp.get("id") || "";
  const isGuest = sp.get("g") === "1";
  const [mailForm, setMailForm] = useState({ name: "", className: "", teacherEmail: "" });
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const [v, setV] = useState<View | null>(null);
  const [student, setStudent] = useState<{ id: string; name: string } | null>(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState<"all" | "wrong" | "flag">("all");
  const [busy, setBusy] = useState(false);
  const [topics, setTopics] = useState<Record<string, { id: string; name: string }>>({});

  useEffect(() => {
    (isGuest ? api<{ attempt: View; student: null }>("guest.get", { id, key: guestKey(id), site: siteUrl() }) : api<{ attempt: View; student: { id: string; name: string } | null }>("attempts.get", { id }))
      .then((r) => {
        if (r.attempt.status !== "submitted") return router.replace(`/attempt?id=${id}${isGuest ? "&g=1" : ""}`);
        setV(r.attempt);
        setStudent(r.student);
        if (isGuest) {
          updateGuest(id, { score10: r.attempt.result?.score10, submittedAt: r.attempt.submittedAt });
          const p = guestProfile();
          setMailForm({ name: r.attempt.guest?.name || p.name, className: r.attempt.guest?.className || p.className, teacherEmail: r.attempt.guest?.teacherEmail || p.teacherEmail });
        }
      })
      .catch((e) => setErr(e.message));
    api<{ topics: { id: string; key: string; name: string }[] }>("topics.list")
      .then((r) => setTopics(Object.fromEntries(r.topics.map((t) => [t.key, { id: t.id, name: t.name }]))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, router]);

  const byTopic = useMemo(() => {
    if (!v?.result) return [];
    const m: Record<string, { earned: number; max: number; n: number }> = {};
    v.questions.forEach((q, i) => {
      const r = v.result!.perQuestion[i];
      const t = (m[q.topic] ||= { earned: 0, max: 0, n: 0 });
      t.earned += r.score;
      t.max += r.max;
      t.n++;
    });
    return Object.entries(m)
      .map(([k, x]) => ({ key: k, rate: x.max ? x.earned / x.max : 0, n: x.n }))
      .sort((a, b) => a.rate - b.rate);
  }, [v]);

  if (err) return <ErrorBox message={err} />;
  if (!v || !v.result) return <Spinner label="Đang chấm bài..." />;
  const r = v.result;
  const isOwner = !student || student.id === user?.id;
  const names = Object.fromEntries(Object.entries(topics).map(([k, t]) => [k, t.name]));
  const topicNames = { ...TOPIC_NAMES, ...names };

  const sendMail = async () => {
    setBusy(true);
    try {
      saveGuestProfile(mailForm);
      const r = await api<{ mailedAt: string; teacherEmail: string }>("guest.mail", { id, key: guestKey(id), site: siteUrl(), ...mailForm });
      setV({ ...v, guest: { ...v.guest, ...mailForm, mailedAt: r.mailedAt, mailError: undefined } });
      toast(`Đã gửi điểm tới thầy/cô (${r.teacherEmail}).`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const redo = async () => {
    setBusy(true);
    if (isGuest && v.examId) {
      try {
        const p = guestProfile();
        const r = await api<{ attempt: { id: string; key: string } }>("guest.start", { examId: v.examId, ...p });
        addGuest({ id: r.attempt.id, key: r.attempt.key, examId: v.examId, title: v.title, startedAt: new Date().toISOString() });
        router.push(`/attempt?id=${r.attempt.id}&g=1`);
      } catch (e) {
        toast((e as Error).message, "error");
        setBusy(false);
      }
      return;
    }
    try {
      const res = await api("attempts.create", v.examId ? { examId: v.examId, fresh: true } : { topicId: v.topicId });
      router.push(`/attempt?id=${res.attempt.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  };
  const variant = async () => {
    if (!v.examId) return;
    setBusy(true);
    try {
      const res = await api("exams.variant", { id: v.examId });
      toast("Đã tạo đề tương đương (đã xác thực toàn bộ câu hỏi).", "success");
      router.push(`/exams/view?id=${res.exam.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  };

  const shown = v.questions.map((q, i) => i).filter((i) => (filter === "wrong" ? !r.perQuestion[i].correct : filter === "flag" ? v.flags[i] : true));
  const weak = byTopic.filter((t) => t.rate < 0.6);

  return (
    <div className="page-enter">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-600 to-violet-600 p-6 text-white">
          <div className="text-sm opacity-80">{student && !isOwner ? `Bài làm của ${student.name} · ` : ""}Kết quả bài làm</div>
          <h1 className="mt-1 text-xl font-bold sm:text-2xl">{v.title}</h1>
          <div className="mt-4 flex flex-wrap items-end gap-6">
            <div>
              <div className="text-6xl font-extrabold leading-none">{fmtScore(r.score10)}</div>
              <div className="mt-1 text-sm opacity-80">điểm (thang 10)</div>
            </div>
            <div className="text-sm opacity-90">
              Điểm thô {fmtScore(r.score)}/{fmtScore(r.max)} · Nộp lúc {fmtDate(v.submittedAt)}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <Stat label="Câu đúng hoàn toàn" value={r.correctCount} accent="emerald" />
          <Stat label="Câu sai / chưa đủ ý" value={r.wrongCount} accent="rose" />
          <Stat label="Bỏ trống" value={r.blankCount} accent="amber" />
          <Stat label="Thời gian làm bài" value={<span className="text-lg">{fmtDuration(r.durationSec)}</span>} accent="violet" />
        </div>
        {isOwner && (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 p-4 dark:border-slate-800">
            <button className="btn-primary" disabled={busy} onClick={redo}>
              🔁 Làm lại {v.examId ? "đề" : "bài luyện"}
            </button>
            {v.examId && !isGuest && (
              <button className="btn-ghost" disabled={busy} onClick={variant}>
                ♾️ Tạo đề tương đương
              </button>
            )}
            <Link className="btn-ghost" href="/exams">
              📚 Kho đề
            </Link>
            <Link className="btn-ghost" href="/history">
              🕘 Lịch sử
            </Link>
          </div>
        )}
      </div>

      {isGuest && (
        <div className={`card mt-4 p-5 ${v.guest?.mailedAt ? "border-emerald-300" : "border-indigo-200"}`}>
          {v.guest?.mailedAt ? (
            <p className="text-sm">
              ✅ Đã gửi điểm tới thầy/cô <b>{v.guest.teacherEmail}</b> lúc {fmtDate(v.guest.mailedAt)}.
            </p>
          ) : (
            <>
              <div className="mb-2 font-bold">📧 Gửi điểm cho thầy/cô</div>
              {v.guest?.mailError && <p className="mb-2 text-sm text-rose-600">{v.guest.mailError}</p>}
              <div className="grid gap-2 sm:grid-cols-4">
                <input className="input" placeholder="Họ và tên" value={mailForm.name} onChange={(x) => setMailForm({ ...mailForm, name: x.target.value })} />
                <input className="input" placeholder="Lớp" value={mailForm.className} onChange={(x) => setMailForm({ ...mailForm, className: x.target.value })} />
                <input className="input" type="email" placeholder="Email thầy/cô" value={mailForm.teacherEmail} onChange={(x) => setMailForm({ ...mailForm, teacherEmail: x.target.value })} />
                <button className="btn-primary" disabled={busy || !mailForm.teacherEmail} onClick={sendMail}>
                  Gửi điểm
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">Chỉ gửi được tới email đã đăng ký tài khoản giáo viên trên hệ thống.</p>
            </>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-lg font-bold">Đáp án & lời giải</h2>
            {(
              [
                ["all", `Tất cả (${v.questions.length})`],
                ["wrong", `Câu sai (${v.questions.length - r.correctCount})`],
                ["flag", `Đã đánh dấu (${v.flags.filter(Boolean).length})`],
              ] as const
            ).map(([k, t]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === k ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"}`}>
                {t}
              </button>
            ))}
          </div>
          <div className="space-y-4">
            {shown.map((i) => (
              <QuestionView key={i} q={v.questions[i]} index={i} mode="review" response={v.responses[i]} result={r.perQuestion[i]} topicNames={topicNames} />
            ))}
            {!shown.length && <p className="card p-6 text-center text-sm text-slate-500">Không có câu nào trong mục này.</p>}
          </div>
        </div>
        <aside className="space-y-4">
          <div className="card p-5 lg:sticky lg:top-20">
            <h3 className="mb-3 font-bold">Kết quả theo chuyên đề</h3>
            <ul className="space-y-3">
              {byTopic.map((t) => (
                <li key={t.key}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{topicNames[t.key] || t.key}</span>
                    <span className="text-slate-500">{Math.round(t.rate * 100)}%</span>
                  </div>
                  <Bar value={t.rate} color={t.rate < 0.5 ? "bg-rose-500" : t.rate < 0.75 ? "bg-amber-500" : "bg-emerald-500"} />
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-900/20">
              <div className="mb-1 font-semibold">💡 Gợi ý ôn tập</div>
              {weak.length ? (
                <ul className="space-y-1">
                  {weak.map((t) => (
                    <li key={t.key}>
                      {topics[t.key] ? (
                        <Link href={`/topics/view?id=${topics[t.key].id}`} className="font-medium text-brand-700 hover:underline dark:text-brand-300">
                          Ôn lại: {topicNames[t.key]} →
                        </Link>
                      ) : (
                        topicNames[t.key]
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-600 dark:text-slate-300">Bạn làm tốt các chuyên đề trong đề này. Hãy thử đề tương đương hoặc mức độ vận dụng cao hơn.</p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner label="Đang tải kết quả..." />}>
      <ResultPage />
    </Suspense>
  );
}
