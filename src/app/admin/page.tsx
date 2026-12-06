"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmtScore } from "@/lib/client";
import { PageHeader, Stat } from "@/components/ui";

export default function AdminHome() {
  const [s, setS] = useState<{ exams: number; questions: number; unverified: number; classes: number; students: number; attempts: number; avg: number | null; templates: number } | null>(null);
  useEffect(() => {
    Promise.all([api("admin.exams.list"), api("admin.questions.list"), api("admin.classes.list"), api("admin.users.list"), api("admin.reports"), api("admin.templates.list")])
      .then(([e, q, c, u, r, t]) =>
        setS({
          exams: e.exams.length,
          questions: q.questions.length,
          unverified: q.questions.filter((x: { verified: boolean }) => !x.verified).length,
          classes: c.classes.length,
          students: u.users.filter((x: { role: string }) => x.role === "student").length,
          attempts: r.report.summary.count,
          avg: r.report.summary.count ? r.report.summary.avg : null,
          templates: t.templates.length,
        }),
      )
      .catch(() => {});
  }, []);
  return (
    <div className="page-enter">
      <PageHeader title="Quản trị" subtitle="Quản lý câu hỏi, đề, chuyên đề, lớp học và xem kết quả học sinh." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Đề thi" value={s?.exams ?? "…"} />
        <Stat label="Mẫu câu tự sinh" value={s?.templates ?? "…"} hint="đã kiểm chứng tự động" accent="emerald" />
        <Stat label="Câu ngân hàng" value={s?.questions ?? "…"} hint={s ? `${s.unverified} chưa xác thực` : ""} accent="amber" />
        <Stat label="Học sinh" value={s?.students ?? "…"} hint={s ? `${s.classes} lớp/nhóm` : ""} accent="violet" />
        <Stat label="Lượt làm bài" value={s?.attempts ?? "…"} accent="rose" />
        <Stat label="Điểm TB toàn hệ thống" value={fmtScore(s?.avg)} />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["/admin/pdf", "📄 Nhận dạng đề từ PDF", "Đọc đề PDF/ảnh bằng AI, sinh đề tương tự, lưu thành bộ đề mới để duyệt."],
          ["/admin/ai", "✨ Sinh câu bằng AI", "Chọn chuyên đề, mức độ, loại câu; AI soạn câu và tự giải đối chiếu."],
          ["/admin/exams/edit?id=new", "➕ Tạo đề mới", "Ghép câu từ mẫu tự sinh và ngân hàng; cấu hình thời gian, thang điểm."],
          ["/admin/questions", "📝 Thêm câu hỏi", "Soạn câu có công thức LaTeX, xem trước, kiểm tra tự động, xác thực."],
          ["/admin/classes", "📌 Giao bài cho lớp", "Tạo lớp, chia sẻ mã lớp, giao đề kèm hạn nộp."],
          ["/admin/reports", "📊 Xem báo cáo", "Kết quả theo học sinh, lớp, đề, chuyên đề; xuất CSV mở bằng Excel."],
          ["/admin/topics", "🧭 Sửa chuyên đề", "Thêm/sửa/xoá/sắp xếp chuyên đề, bật tắt mức độ luyện tập."],
          ["/admin/users", "👥 Cấp tài khoản", "Tạo tài khoản, cấp lại mật khẩu cho học sinh/giáo viên."],
          ["/admin/settings", "⚙️ Cài đặt AI", "Nhập khoá Gemini/OpenAI (lưu trên máy chủ Apps Script), chọn mẫu AI."],
        ].map(([h, t, d]) => (
          <Link key={h} href={h} className="card p-5 transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md">
            <div className="font-bold">{t}</div>
            <p className="mt-1 text-sm text-slate-500">{d}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
