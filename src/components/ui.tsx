"use client";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

export function Spinner({ label = "Đang tải dữ liệu..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500" role="status">
      <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-brand-200 border-t-brand-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card mx-auto my-8 max-w-lg border-rose-200 p-6 text-center dark:border-rose-900">
      <div className="mb-2 text-3xl">⚠️</div>
      <p className="mb-4 text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card p-8 text-center">
      <div className="mb-2 text-4xl">📭</div>
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, accent = "brand" }: { label: string; value: ReactNode; hint?: ReactNode; accent?: "brand" | "emerald" | "amber" | "rose" | "violet" }) {
  const colors: Record<string, string> = {
    brand: "from-brand-500/10 text-brand-700 dark:text-brand-300",
    emerald: "from-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    amber: "from-amber-500/10 text-amber-700 dark:text-amber-300",
    rose: "from-rose-500/10 text-rose-700 dark:text-rose-300",
    violet: "from-violet-500/10 text-violet-700 dark:text-violet-300",
  };
  return (
    <div className={`card bg-gradient-to-br to-transparent p-4 ${colors[accent]}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className="card max-h-[90vh] w-full max-w-lg animate-fadeUp overflow-y-auto rounded-b-none p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-3 text-lg font-bold">{title}</h2>
        <div>{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function LevelBadge({ level }: { level: string }) {
  const map: Record<string, [string, string]> = {
    NB: ["Nhận biết", "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"],
    TH: ["Thông hiểu", "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300"],
    VD: ["Vận dụng", "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"],
    VDC: ["Vận dụng cao", "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"],
  };
  const [t, c] = map[level] || [level, "bg-slate-100 text-slate-600"];
  return <span className={`chip ${c}`}>{t}</span>;
}

export function NeedLogin({ next }: { next: string }) {
  return (
    <div className="card mx-auto my-10 max-w-md p-8 text-center">
      <div className="mb-3 text-4xl">🔐</div>
      <p className="mb-4 font-semibold">Bạn cần đăng nhập để sử dụng chức năng này.</p>
      <div className="flex justify-center gap-2">
        <Link className="btn-primary" href={`/login?next=${encodeURIComponent(next)}`}>
          Đăng nhập
        </Link>
        <Link className="btn-ghost" href="/register">
          Đăng ký
        </Link>
      </div>
    </div>
  );
}

/** Biểu đồ đường SVG đơn giản cho tiến bộ điểm số */
export function LineChart({ data, max = 10, height = 180 }: { data: { label: string; value: number }[]; max?: number; height?: number }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-slate-500">Chưa có dữ liệu.</p>;
  const W = 600,
    H = height,
    p = 30;
  const x = (i: number) => (data.length === 1 ? W / 2 : p + (i * (W - 2 * p)) / (data.length - 1));
  const y = (v: number) => H - p - (v / max) * (H - 2 * p);
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-slate-400" role="img" aria-label="Biểu đồ tiến bộ">
      {[0, 2.5, 5, 7.5, 10].map((g) => (
        <g key={g}>
          <line x1={p} x2={W - p} y1={y(g)} y2={y(g)} stroke="currentColor" strokeOpacity=".2" />
          <text x={p - 6} y={y(g) + 4} fontSize="11" textAnchor="end" fill="currentColor">
            {g}
          </text>
        </g>
      ))}
      <path d={`${path}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="#3563f2" fillOpacity=".08" />
      <path d={path} fill="none" stroke="#3563f2" strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(d.value)} r="4" fill="#3563f2">
            <title>{`${d.label}: ${d.value}`}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

export function Bar({ value, color = "bg-brand-500" }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: pct + "%" }} />
    </div>
  );
}
