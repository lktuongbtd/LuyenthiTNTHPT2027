"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "./Providers";

const NAV = [
  { href: "/", label: "Trang chủ", icon: "🏠" },
  { href: "/exams", label: "Kho đề", icon: "📚" },
  { href: "/topics", label: "Chuyên đề", icon: "🧭" },
  { href: "/history", label: "Lịch sử làm bài", icon: "🕘" },
  { href: "/account", label: "Tài khoản", icon: "👤" },
];

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    try {
      localStorage.setItem("theme", d ? "dark" : "light");
    } catch {}
  };
  return (
    <button onClick={toggle} className="rounded-xl p-2 text-lg transition hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={dark ? "Chuyển chế độ sáng" : "Chuyển chế độ tối"} title={dark ? "Chế độ sáng" : "Chế độ tối"}>
      {dark ? "☀️" : "🌙"}
    </button>
  );
}

export function Navbar() {
  const path = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  if (path.startsWith("/attempt/")) return null; // màn hình làm bài toàn trang
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-extrabold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 text-sm text-white">∑</span>
            <span className="title-gradient hidden text-base sm:inline">Luyện Toán TN.THPT2027</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${active(n.href) ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
                {n.label}
              </Link>
            ))}
            {user?.role === "teacher" && (
              <Link href="/admin" className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${active("/admin") ? "bg-violet-50 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200" : "text-violet-600 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-slate-800"}`}>
                Quản trị
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            {user ? (
              <button
                className="btn-ghost px-3 py-1.5"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
              >
                Đăng xuất
              </button>
            ) : (
              <Link href="/login" className="btn-primary px-3 py-1.5">
                Đăng nhập
              </Link>
            )}
          </div>
        </div>
      </header>
      {/* thanh điều hướng dưới cho điện thoại */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        {(user?.role === "teacher" ? [...NAV.slice(0, 4), { href: "/admin", label: "Quản trị", icon: "🛠️" }] : NAV).map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active(n.href) ? "text-brand-600 dark:text-brand-300" : "text-slate-500"}`}>
            <span className="text-lg leading-none">{n.icon}</span>
            {n.label.replace(" làm bài", "")}
          </Link>
        ))}
      </nav>
    </>
  );
}
