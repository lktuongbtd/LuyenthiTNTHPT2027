"use client";
import { useEffect, useState } from "react";
import { api, getApiUrl } from "@/lib/client";
import { PageHeader, Spinner } from "@/components/ui";
import { useToast } from "@/components/Providers";

interface Cfg {
  provider: "gemini" | "openai";
  geminiKey: string;
  geminiModel: string;
  openaiKey: string;
  openaiModel: string;
  openaiBase: string;
  allowRegister: boolean;
  guestEnabled: boolean;
  music: { title: string; url: string }[];
  mailQuota: number | null;
}

export default function SettingsPage() {
  const toast = useToast();
  const [c, setC] = useState<Cfg | null>(null);
  const [busy, setBusy] = useState(false);
  const [musicText, setMusicText] = useState("");
  useEffect(() => {
    api<Cfg>("admin.settings.get")
      .then((r) => {
        setC(r);
        setMusicText((r.music || []).map((m) => `${m.title} | ${m.url}`).join("\n"));
      })
      .catch((e) => toast(e.message, "error"));
  }, [toast]);
  if (!c) return <Spinner />;
  const save = async () => {
    setBusy(true);
    try {
      const music = musicText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const k = l.lastIndexOf("|");
          return k > 0 ? { title: l.slice(0, k).trim(), url: l.slice(k + 1).trim() } : { title: "", url: l };
        })
        .filter((m) => /^https?:\/\//.test(m.url));
      await api("admin.settings.save", { ...c, music } as unknown as Record<string, unknown>);
      setC(await api<Cfg>("admin.settings.get"));
      toast("Đã lưu cài đặt.", "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const test = async () => {
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; provider: string }>("ai.ping", {}, { timeoutMs: 120000 });
      toast(r.ok ? `Kết nối AI (${r.provider}) thành công.` : "AI trả lời nhưng không đúng định dạng.", r.ok ? "success" : "error");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page-enter max-w-2xl">
      <PageHeader title="Cài đặt AI & hệ thống" subtitle="Khoá AI được lưu trong Script Properties của Apps Script (phía máy chủ), không nằm trong mã web và không bao giờ được gửi lại trình duyệt." />
      <div className="card space-y-4 p-5">
        <div>
          <label className="label">Nhà cung cấp AI</label>
          <select className="input" value={c.provider} onChange={(e) => setC({ ...c, provider: e.target.value as Cfg["provider"] })}>
            <option value="gemini">Google Gemini (khuyên dùng – đọc PDF trực tiếp)</option>
            <option value="openai">OpenAI hoặc API tương thích OpenAI</option>
          </select>
        </div>
        {c.provider === "gemini" ? (
          <>
            <div>
              <label className="label">Khoá Gemini API</label>
              <input className="input font-mono" placeholder="AIza..." value={c.geminiKey} onChange={(e) => setC({ ...c, geminiKey: e.target.value })} autoComplete="off" />
              <p className="mt-1 text-xs text-slate-500">
                Tạo khoá miễn phí tại aistudio.google.com → Get API key. Để trống hoặc giữ dạng “••••” nếu không đổi.
              </p>
            </div>
            <div>
              <label className="label">Tên mẫu Gemini</label>
              <input className="input font-mono" value={c.geminiModel} onChange={(e) => setC({ ...c, geminiModel: e.target.value })} />
              <p className="mt-1 text-xs text-slate-500">Ví dụ: gemini-3.5-flash. Nếu tên mẫu không còn hoạt động, hệ thống tự thử các mẫu Flash khác.</p>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="label">Khoá API</label>
              <input className="input font-mono" placeholder="sk-..." value={c.openaiKey} onChange={(e) => setC({ ...c, openaiKey: e.target.value })} autoComplete="off" />
            </div>
            <div>
              <label className="label">Tên mẫu</label>
              <input className="input font-mono" placeholder="Tên mẫu có hỗ trợ đọc ảnh/PDF" value={c.openaiModel} onChange={(e) => setC({ ...c, openaiModel: e.target.value })} />
            </div>
            <div>
              <label className="label">Địa chỉ API</label>
              <input className="input font-mono" value={c.openaiBase} onChange={(e) => setC({ ...c, openaiBase: e.target.value })} />
            </div>
          </>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-violet-600" checked={c.allowRegister} onChange={(e) => setC({ ...c, allowRegister: e.target.checked })} /> Cho phép học sinh tự đăng ký tài khoản
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy} onClick={save}>
            Lưu cài đặt
          </button>
          <button className="btn-ghost" disabled={busy} onClick={test}>
            Kiểm tra kết nối AI
          </button>
        </div>
      </div>
      <div className="card mt-4 p-5 text-sm text-slate-600 dark:text-slate-300">
        <div className="mb-1 font-semibold">Máy chủ đang kết nối</div>
        <code className="break-all text-xs">{getApiUrl() || "(chưa cấu hình)"}</code>
      </div>
    </div>
  );
}
