"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/Providers";
import { Spinner } from "@/components/ui";

const TABS = [
  { href: "/admin", label: "Tổng quan" },
  { href: "/admin/pdf", label: "Nhận dạng PDF" },
  { href: "/admin/ai", label: "Sinh câu AI" },
  { href: "/admin/questions", label: "Ngân hàng câu hỏi" },
  { href: "/admin/exams", label: "Đề thi" },
  { href: "/admin/topics", label: "Chuyên đề" },
  { href: "/admin/classes", label: "Lớp & giao bài" },
  { href: "/admin/reports", label: "Báo cáo" },
  { href: "/admin/users", label: "Tài khoản" },
  { href: "/admin/settings", label: "Cài đặt AI" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const path = usePathname();
  if (loading) return <Spinner />;
  // Lớp kiểm tra giao diện (máy chủ đã kiểm tra ở middleware và từng API)
  if (!user || user.role !== "teacher")
    return (
      <div className="card mx-auto my-10 max-w-md p-8 text-center">
        <div className="text-4xl">⛔</div>
        <p className="mt-3 font-semibold">Khu vực quản trị chỉ dành cho giáo viên.</p>
        <Link href="/" className="btn-primary mt-4">
          Về trang chủ
        </Link>
      </div>
    );
  return (
    <div>
      <div className="-mx-4 mb-6 overflow-x-auto px-4">
        <nav className="flex w-max gap-1 rounded-xl border border-violet-200 bg-white p-1 dark:border-violet-900 dark:bg-slate-900">
          {TABS.map((t) => {
            const on = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${on ? "bg-violet-600 text-white" : "text-slate-600 hover:bg-violet-50 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </div>
  );
}
