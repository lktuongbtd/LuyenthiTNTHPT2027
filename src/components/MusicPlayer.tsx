"use client";
// Nhạc thư giãn khi ôn bài.
// - 2 bản hòa tấu được TỰ SINH bằng Web Audio (nhạc gốc, không bản quyền, chạy offline).
// - Giáo viên có thể thêm bài từ đường link (YouTube hoặc tệp .mp3) trong Quản trị → Cài đặt AI & hệ thống.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

type Track = { id: string; title: string; kind: "gen-piano" | "gen-flute" | "youtube" | "audio"; url?: string };

const BUILTIN: Track[] = [
  { id: "gen-piano", title: "Piano dịu nhẹ (hòa tấu tự sinh)", kind: "gen-piano" },
  { id: "gen-flute", title: "Sáo trúc & đàn thư thái (tự sinh)", kind: "gen-flute" },
];

function ytId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Bộ sinh nhạc nền: hợp âm pad + nốt rải mềm, có vang (reverb) */
class Ambient {
  ctx: AudioContext;
  master: GainNode;
  wet: ConvolverNode;
  timer: ReturnType<typeof setInterval> | null = null;
  next = 0;
  step = 0;
  style: "piano" | "flute";
  constructor(style: "piano" | "flute", volume: number) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.style = style;
    this.master = this.ctx.createGain();
    this.master.gain.value = volume;
    this.wet = this.ctx.createConvolver();
    const len = this.ctx.sampleRate * 3;
    const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.wet.buffer = ir;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.55;
    this.wet.connect(wetGain).connect(this.master);
    this.master.connect(this.ctx.destination);
  }
  private out(node: AudioNode) {
    node.connect(this.master);
    node.connect(this.wet);
  }
  private note(freq: number, t: number, dur: number, gain: number, type: OscillatorType, vibrato = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = type;
    o.frequency.value = freq;
    if (vibrato) {
      const lfo = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lfo.frequency.value = 5;
      lg.gain.value = vibrato;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.5);
    }
    f.type = "lowpass";
    f.frequency.value = this.style === "piano" ? 2400 : 1800;
    g.gain.setValueAtTime(0, t);
    if (this.style === "piano" && type !== "triangle") {
      g.gain.linearRampToValueAtTime(gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    } else {
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.6, dur / 3));
      g.gain.linearRampToValueAtTime(0, t + dur);
    }
    o.connect(f).connect(g);
    this.out(g);
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  private schedule() {
    const beat = this.style === "piano" ? 0.5 : 0.75;
    // vòng hợp âm I – vi – IV – V (giọng Đô trưởng) cho piano; điệu ngũ cung cho sáo
    const chords = [
      [48, 52, 55, 59],
      [45, 48, 52, 55],
      [41, 45, 48, 52],
      [43, 47, 50, 52],
    ];
    const penta = [60, 62, 64, 67, 69, 72, 74, 76];
    while (this.next < this.ctx.currentTime + 0.6) {
      const t = this.next;
      const bar = Math.floor(this.step / 8) % 4;
      const ch = chords[bar];
      if (this.step % 8 === 0) for (const n of ch) this.note(hz(n), t, beat * 8.2, 0.035, "triangle");
      if (this.style === "piano") {
        if (Math.random() < 0.82) {
          const pool = [...ch.map((n) => n + 12), ...ch.map((n) => n + 24)];
          this.note(hz(pool[Math.floor(Math.random() * pool.length)]), t, 2.2, 0.07, "sine");
        }
      } else if (this.step % 2 === 0 && Math.random() < 0.7) {
        const idx = Math.max(0, Math.min(penta.length - 1, Math.round((penta.length - 1) / 2 + Math.sin(this.step / 5) * 3 + (Math.random() * 2 - 1))));
        this.note(hz(penta[idx]), t, beat * 2.6, 0.06, "sine", 3);
      }
      this.step++;
      this.next += beat;
    }
  }
  start() {
    this.next = this.ctx.currentTime + 0.1;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 200);
  }
  setVolume(v: number) {
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    setTimeout(() => this.ctx.close(), 800);
  }
}

export function MusicPlayer() {
  const [open, setOpen] = useState(false);
  const [tracks, setTracks] = useState<Track[]>(BUILTIN);
  const [cur, setCur] = useState<Track | null>(null);
  const [vol, setVol] = useState(0.5);
  const gen = useRef<Ambient | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      const v = Number(localStorage.getItem("ltt-music-vol"));
      if (v > 0 && v <= 1) setVol(v);
    } catch {}
    api<{ music: { title: string; url: string }[] }>("public.config")
      .then((r) =>
        setTracks([
          ...BUILTIN,
          ...(r.music || []).map((m, i) => ({ id: "t" + i, title: m.title || "Bài hát " + (i + 1), url: m.url, kind: ytId(m.url) ? ("youtube" as const) : ("audio" as const) })),
        ]),
      )
      .catch(() => {});
    return () => gen.current?.stop();
  }, []);

  useEffect(() => {
    gen.current?.setVolume(vol * 0.9);
    if (audio.current) audio.current.volume = vol;
    try {
      localStorage.setItem("ltt-music-vol", String(vol));
    } catch {}
  }, [vol]);

  const play = (t: Track) => {
    gen.current?.stop();
    gen.current = null;
    if (t.kind === "gen-piano" || t.kind === "gen-flute") {
      const a = new Ambient(t.kind === "gen-piano" ? "piano" : "flute", vol * 0.9);
      a.start();
      gen.current = a;
    }
    setCur(t);
  };
  const stop = () => {
    gen.current?.stop();
    gen.current = null;
    setCur(null);
  };

  return (
    <div className="fixed bottom-[5.5rem] right-3 z-[60] flex flex-col items-end md:bottom-6 md:left-6 md:right-auto md:items-start">
      {open && (
        <div className="mb-2 w-72 animate-fadeUp rounded-2xl bg-white/95 p-3 shadow-2xl ring-1 ring-slate-200 backdrop-blur dark:bg-slate-900/95 dark:ring-slate-700">
          <div className="mb-2 flex items-center justify-between">
            <b className="text-sm">🎵 Nhạc thư giãn</b>
            <button className="text-xs text-slate-500" onClick={() => setOpen(false)}>
              Thu gọn
            </button>
          </div>
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {tracks.map((t) => (
              <li key={t.id}>
                <button onClick={() => (cur?.id === t.id ? stop() : play(t))} className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition ${cur?.id === t.id ? "bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`}>
                  <span>{cur?.id === t.id ? "⏸" : "▶"}</span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  {(t.kind === "youtube" || t.kind === "audio") && <span className="text-[10px] opacity-70">{t.kind === "youtube" ? "YouTube" : "MP3"}</span>}
                </button>
              </li>
            ))}
          </ul>
          {cur?.kind === "youtube" && (
            <iframe className="mt-2 aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${ytId(cur.url!)}?autoplay=1&loop=1&playlist=${ytId(cur.url!)}`} allow="autoplay; encrypted-media" title={cur.title} />
          )}
          {cur?.kind === "audio" && <audio ref={audio} className="mt-2 w-full" src={cur.url} autoPlay loop controls onLoadedData={(e) => (e.currentTarget.volume = vol)} />}
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            🔈
            <input type="range" min={0.05} max={1} step={0.05} value={vol} onChange={(e) => setVol(Number(e.target.value))} className="flex-1 accent-fuchsia-600" aria-label="Âm lượng" />
            🔊
          </label>
          {tracks.length === BUILTIN.length && <p className="mt-1 text-[11px] text-slate-400">Giáo viên có thể thêm bài hát (link YouTube/MP3) trong mục Cài đặt.</p>}
        </div>
      )}
      <button
        onClick={() => setOpen(!open)}
        className={`grid h-11 w-11 place-items-center rounded-full text-lg opacity-90 md:h-12 md:w-12 md:text-xl md:opacity-100 text-white shadow-lg transition hover:scale-105 ${cur ? "animate-pulse" : ""}`}
        style={{ background: "linear-gradient(135deg,#ec4899,#8b5cf6)" }}
        aria-label="Nhạc thư giãn"
        title="Nhạc thư giãn"
      >
        {cur ? "🎶" : "🎵"}
      </button>
    </div>
  );
}
