"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { api, fmtDate, fmtScore } from "@/lib/client";
import { Spinner, ErrorBox, Modal } from "@/components/ui";
import { useAuth, useToast } from "@/components/Providers";
import { examGradient } from "@/lib/palette";
import { addGuest, guestProfile, saveGuestProfile } from "@/lib/guest";

interface Summary {
  id: string;
  code: string;
  title: string;
  description: string;
  duration: number;
  questionCount: number;
  counts: { mcq: number; tf: number; sa: number };
  parentId?: string;
  createdAt: string;
  guest?: boolean;
  color?: number;
  number?: number;
}
interface Detail {
  exam: Summary;
  points: { mcq: number; tf: number[]; sa: number };
  problems: string[];
  parent: Summary | null;
  variants: Summary[];
  attempts: { id: string; status: string; startedAt: string; submittedAt?: string; score10: number | null }[];
}

function ExamDetail() {
  const sp = useSearchParams();
  const id = sp.get("id") || "";
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);
  const [gp, setGp] = useState({ name: "", className: "", teacherEmail: "" });
  useEffect(() => setGp(guestProfile()), []);

  const load = useCallback(() => {
    setErr("");
    api<Detail>("exams.get", { id })
      .then(setD)
      .catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load, user?.id]);

  const inProgress = d?.attempts.find((a) => a.status === "in_progress");

  const startGuest = async () => {
    setBusy(true);
    try {
      saveGuestProfile(gp);
      const r = await api<{ attempt: { id: string; key: string } }>("guest.start", { examId: id, ...gp });
      addGuest({ id: r.attempt.id, key: r.attempt.key, examId: id, title: `${d!.exam.code} · ${d!.exam.title}`, color: d!.exam.color, startedAt: new Date().toISOString() });
      router.push(`/attempt?id=${r.attempt.id}&g=1`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  };

  const start = async (fresh = false) => {
    if (!user) {
      if (d?.exam.guest) return setGuestOpen(true);
      return router.push(`/login?next=${encodeURIComponent("/exams/view?id=" + id)}`);
    }
    setBusy(true);
    try {
      const r = await api("attempts.create", { examId: id, assignmentId: sp.get("assignment") || undefined, fresh });
      router.push(`/attempt?id=${r.attempt.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  };

  const makeVariant = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent("/exams/view?id=" + id)}`);
    setBusy(true);
    try {
      const r = await api("exams.variant", { id });
      toast("Đã tạo đề tương đương và xác thực xong!", "success");
      router.push(`/exams/view?id=${r.exam.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  if (err) return <ErrorBox message={err} onRetry={load} />;
  if (!d) return <Spinner />;
  const e = d.exam;
  const maxScore = e.counts.mcq * d.points.mcq + e.counts.tf * d.points.tf[4] + e.counts.sa * d.points.sa;

  return (
    <div className="page-enter grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Link href="/exams" className="text-sm text-slate-500 hover:text-brand-600">
          ← Kho đề
        </Link>
        <div className="card mt-2 overflow-hidden">
          <div className="relative p-6 text-white" style={{ background: examGradient(e.color) }}>
            <div className="pointer-events-none absolute -right-2 -top-8 select-none text-[130px] font-black leading-none opacity-20">{e.number ?? "∑"}</div>
            <span className="rounded-full bg-white/25 px-3 py-1 font-mono text-xs font-semibold">{e.code}</span>
            {e.guest && <span className="ml-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-slate-800">Luyện không cần đăng nhập</span>}
            <h1 className="relative mt-3 text-3xl font-extrabold">{e.title}</h1>
          </div>
          <div className="p-6 pt-4">
          {d.parent && (
            <p className="mt-1 text-sm text-slate-500">
              Đề tương đương của{" "}
              <Link href={`/exams/view?id=${d.parent.id}`} className="font-semibold text-brand-600">
                {d.parent.code}
              </Link>
            </p>
          )}
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{e.description}</p>
          {d.problems.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
              Đề đang chờ duyệt ({d.problems.length} câu chưa xác thực) nên học sinh chưa làm được. Giáo viên có thể làm thử.{" "}
              <Link href={`/admin/exams/edit?id=${e.id}`} className="font-semibold underline">
                Mở trang duyệt đề
              </Link>
            </div>
          )}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["⏱️", `${e.duration} phút`, "Thời gian"],
              ["❓", `${e.questionCount} câu`, "Số câu"],
              ["🎯", `${String(Math.round(maxScore * 100) / 100).replace(".", ",")} điểm`, "Tổng điểm"],
              ["🔁", `${d.attempts.filter((a) => a.status === "submitted").length} lần`, "Bạn đã làm"],
            ].map(([i, v, l]) => (
              <div key={l} className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
                <div className="text-lg">{i}</div>
                <div className="font-bold">{v}</div>
                <div className="text-xs text-slate-500">{l}</div>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
            <div className="mb-2 font-semibold">Cấu trúc & cách tính điểm</div>
            <ul className="list-inside list-disc space-y-1 text-slate-600 dark:text-slate-300">
              <li>
                Phần I – {e.counts.mcq} câu trắc nghiệm nhiều phương án: mỗi câu đúng {String(d.points.mcq).replace(".", ",")} điểm.
              </li>
              <li>
                Phần II – {e.counts.tf} câu đúng/sai (4 ý): đúng 1/2/3/4 ý được {d.points.tf.slice(1).map((x) => String(x).replace(".", ",")).join(" / ")} điểm.
              </li>
              <li>
                Phần III – {e.counts.sa} câu trả lời ngắn: mỗi câu đúng {String(d.points.sa).replace(".", ",")} điểm.
              </li>
              <li>Hết giờ hệ thống tự động nộp bài; bài làm được tự động lưu liên tục.</li>
            </ul>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            {inProgress ? (
              <>
                <button className="btn-primary px-6 py-3" disabled={busy} onClick={() => router.push(`/attempt?id=${inProgress.id}`)}>
                  ▶ Tiếp tục bài đang làm
                </button>
                <button className="btn-ghost px-5 py-3" disabled={busy} onClick={() => setConfirm(true)}>
                  Làm lại từ đầu
                </button>
              </>
            ) : (
              <button className="btn px-7 py-3 text-base text-white shadow-lg hover:brightness-110" style={{ background: examGradient(e.color) }} disabled={busy} onClick={() => start(false)}>
                {busy ? "Đang chuẩn bị đề..." : !user && e.guest ? "▶ Luyện ngay – không cần đăng nhập" : "▶ Bắt đầu làm bài"}
              </button>
            )}
            {user && (
              <button className="btn-ghost px-5 py-3" disabled={busy} onClick={makeVariant}>
                ♾️ Tạo đề tương đương
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
      <aside className="space-y-4">
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Lịch sử làm đề này</h2>
          {d.attempts.length ? (
            <ul className="space-y-2 text-sm">
              {d.attempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">{fmtDate(a.submittedAt || a.startedAt)}</span>
                  {a.status === "submitted" ? (
                    <Link href={`/result?id=${a.id}`} className="font-semibold text-brand-600">
                      {fmtScore(a.score10)} điểm →
                    </Link>
                  ) : (
                    <Link href={`/attempt?id=${a.id}`} className="font-semibold text-amber-600">
                      Đang làm →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{user ? "Bạn chưa làm đề này." : e.guest ? "Em có thể luyện ngay mà không cần đăng nhập. Bài luyện được lưu trong mục Lịch sử trên máy này." : "Đăng nhập để làm bài và lưu kết quả."}</p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Đề tương đương</h2>
          {d.variants.length ? (
            <ul className="space-y-2 text-sm">
              {d.variants.map((v) => (
                <li key={v.id}>
                  <Link href={`/exams/view?id=${v.id}`} className="font-medium text-brand-600 hover:underline">
                    {v.code}
                  </Link>
                  <span className="text-slate-400"> · {fmtDate(v.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Chưa có. Bấm “Tạo đề tương đương” để có đề mới cùng dạng, khác số liệu.</p>
          )}
        </div>
      </aside>
      <Modal
        open={guestOpen}
        onClose={() => setGuestOpen(false)}
        title="Luyện ngay – không cần đăng nhập"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setGuestOpen(false)}>
              Huỷ
            </button>
            <button className="btn-primary" disabled={busy} onClick={startGuest}>
              {busy ? "Đang mở đề..." : "Bắt đầu"}
            </button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">Điền thông tin (không bắt buộc). Nếu nhập email thầy/cô, điểm sẽ được <b>tự động gửi</b> cho thầy/cô ngay khi em nộp bài.</p>
        <div className="space-y-2">
          <input className="input" placeholder="Họ và tên" value={gp.name} onChange={(x) => setGp({ ...gp, name: x.target.value })} />
          <input className="input" placeholder="Lớp (VD: 12A1)" value={gp.className} onChange={(x) => setGp({ ...gp, className: x.target.value })} />
          <input className="input" type="email" placeholder="Email thầy/cô (để gửi điểm)" value={gp.teacherEmail} onChange={(x) => setGp({ ...gp, teacherEmail: x.target.value })} />
        </div>
        <p className="mt-2 text-xs text-slate-500">Thông tin được nhớ trên máy này cho lần sau. Bài làm tự lưu; nếu lỡ đóng trang, mở lại mục Lịch sử để làm tiếp.</p>
      </Modal>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Làm lại từ đầu?"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setConfirm(false)}>
              Huỷ
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                setConfirm(false);
                start(true);
              }}
            >
              Bắt đầu lượt mới
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Bài đang làm dở vẫn được giữ trong Lịch sử (và sẽ tự nộp khi hết giờ). Bạn muốn bắt đầu một lượt làm mới?</p>
      </Modal>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ExamDetail />
    </Suspense>
  );
}
