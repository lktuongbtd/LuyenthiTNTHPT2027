/*
 * NGÂN HÀNG MẪU CÂU HỎI THAM SỐ HOÁ
 * Mỗi mẫu sinh câu hỏi + đáp án + lời giải từ một hạt giống (seed). Đáp án được TÍNH bằng code,
 * nhiều mẫu có thêm hàm check() kiểm chứng độc lập (tích phân số, lấy mẫu, đếm trực tiếp...).
 * Đổi seed => đề tương đương: giữ dạng toán, mức độ, thay số liệu; điều kiện được kiểm tra lại.
 */
import type { Level, QType, TableData } from "../types";
import {
  type Rng,
  frac,
  dec,
  decText,
  round,
  poly,
  shift,
  signed,
  pt3,
  plane,
  sqrtTex,
  sqrtFrac,
  dot,
  cross,
  sub,
  comb,
  simpson,
  approxEq,
  gcd,
} from "./util";
import { graphSVG, bbtSVG, pyramidSVG, boxSheetSVG, cubeSVG } from "./figures";

export type TopicKey = "dao-ham" | "tich-phan" | "oxyz" | "thong-ke" | "xac-suat" | "mu-log" | "hhkg" | "lg-day-so";

export interface Gen {
  type: QType;
  stem: string;
  options?: string[];
  answer?: number;
  statements?: string[];
  tfAnswers?: boolean[];
  saAnswer?: number;
  saDecimals?: number;
  solution: string;
  figure?: string;
  solutionFigure?: string;
  table?: TableData;
  check?: () => boolean;
}

export interface Template {
  id: string;
  topic: TopicKey;
  level: Level;
  type: QType;
  title: string;
  gen: (r: Rng) => Gen;
}

export class Retry extends Error {}
const need = (c: boolean) => {
  if (!c) throw new Retry("retry");
};
const m = (s: string | number) => `$${s}$`;

function mcq(r: Rng, stem: string, correct: string, wrong: string[], solution: string, extra: Partial<Gen> = {}): Gen {
  const all = [correct, ...wrong];
  need(new Set(all).size === 4);
  const options = r.shuffle(all);
  return { type: "mcq", stem, options, answer: options.indexOf(correct), solution, ...extra };
}

interface TFItem {
  t: string;
  f: string;
  why: string;
}
function tf(r: Rng, stem: string, items: TFItem[], intro: string, extra: Partial<Gen> = {}): Gen {
  need(items.length === 4 && items.every((it) => it.t !== it.f));
  const ans = items.map(() => r.bool());
  if (ans.every((x) => x)) ans[r.int(0, 3)] = false;
  if (ans.every((x) => !x)) ans[r.int(0, 3)] = true;
  const statements = items.map((it, i) => (ans[i] ? it.t : it.f));
  const solution =
    (intro ? intro + "\n\n" : "") + items.map((it, i) => `**${"abcd"[i]}) ${ans[i] ? "Đúng" : "Sai"}.** ${it.why}`).join("\n\n");
  return { type: "tf", stem, statements, tfAnswers: ans, solution, ...extra };
}

function sa(stem: string, value: number, decimals: number, solution: string, extra: Partial<Gen> = {}): Gen {
  return { type: "sa", stem, saAnswer: round(value, decimals), saDecimals: decimals, solution, ...extra };
}

const iv = (a: string | number, b: string | number, l = "(", rr = ")") => `\\left${l}${a};\\,${b}\\right${rr}`;
const INF = "+\\infty",
  NINF = "-\\infty";
const roundNote = (d: number) => (d === 0 ? "" : d === 1 ? " (làm tròn kết quả đến hàng phần mười)" : " (làm tròn kết quả đến hàng phần trăm)");

// Bảng số liệu ghép nhóm dùng chung
function groupedData(r: Rng, widths: number[], starts: number[], fmin = 2, fmax = 12) {
  const w = r.pick(widths);
  const s = r.pick(starts);
  const f = Array.from({ length: 5 }, () => r.int(fmin, fmax));
  const lows = f.map((_, i) => s + i * w);
  const mids = lows.map((l) => l + w / 2);
  const n = f.reduce((a, b) => a + b, 0);
  const mean = f.reduce((acc, fi, i) => acc + fi * mids[i], 0) / n;
  const table: TableData = {
    head: ["Nhóm", ...lows.map((l) => m(`[${l};\\,${l + w})`))],
    rows: [["Tần số", ...f.map(String)]],
  };
  return { w, s, f, lows, mids, n, mean, table };
}

export const TEMPLATES: Template[] = [
  // ======================= ỨNG DỤNG ĐẠO HÀM =======================
  {
    id: "DH-DONGBIEN",
    topic: "dao-ham",
    level: "NB",
    type: "mcq",
    title: "Khoảng đơn điệu của hàm bậc ba",
    gen(r) {
      const p = r.int(1, 3),
        q = r.int(-5, 5);
      const f = poly([
        [1, "x^3"],
        [-3 * p * p, "x"],
        [q, ""],
      ]);
      const inc = r.bool();
      const fx = (x: number) => x ** 3 - 3 * p * p * x + q;
      const sol =
        `Tập xác định $D=\\mathbb{R}$. Ta có $y' = 3x^2 - ${3 * p * p} = 3(x-${p})(x+${p})$.\n\n` +
        `$y'=0 \\Leftrightarrow x = -${p}$ hoặc $x = ${p}$. Vì hệ số của $x^2$ trong $y'$ dương nên $y'>0$ ngoài khoảng hai nghiệm và $y'<0$ trong khoảng hai nghiệm (xem bảng biến thiên).\n\n` +
        `Vậy hàm số đồng biến trên ${m(iv(NINF, -p))} và ${m(iv(p, INF))}; nghịch biến trên ${m(iv(-p, p))}.`;
      const solutionFigure = bbtSVG({
        xs: ["−∞", `−${p}`, `${p}`, "+∞"],
        signs: ["+", "-", "+"],
        zeros: [1, 2],
        values: [
          { text: "−∞", pos: "bottom" },
          { text: String(fx(-p)).replace("-", "−"), pos: "top" },
          { text: String(fx(p)).replace("-", "−"), pos: "bottom" },
          { text: "+∞", pos: "top" },
        ],
      });
      if (inc)
        return mcq(r, `Hàm số ${m(`y = ${f}`)} đồng biến trên khoảng nào dưới đây?`, m(iv(p, INF)), [m(iv(-p, p)), m(iv(NINF, p)), m(iv(-p, INF))], sol, { solutionFigure });
      return mcq(r, `Hàm số ${m(`y = ${f}`)} nghịch biến trên khoảng nào dưới đây?`, m(iv(-p, p)), [m(iv(p, INF)), m(iv(NINF, -p)), m(iv(-p, INF))], sol, { solutionFigure });
    },
  },
  {
    id: "DH-BBT-CUCTRI",
    topic: "dao-ham",
    level: "NB",
    type: "mcq",
    title: "Đọc cực trị từ bảng biến thiên",
    gen(r) {
      const a = r.int(-3, 0),
        b = a + r.int(1, 3);
      const M = r.int(1, 5),
        mm = M - r.int(2, 6);
      const T = (x: number) => String(x).replace("-", "−");
      const figure = bbtSVG({
        xs: ["−∞", T(a), T(b), "+∞"],
        signs: ["+", "-", "+"],
        zeros: [1, 2],
        values: [
          { text: "−∞", pos: "bottom" },
          { text: T(M), pos: "top" },
          { text: T(mm), pos: "bottom" },
          { text: "+∞", pos: "top" },
        ],
        fname: "f",
      });
      const askMax = r.bool();
      const base = `Cho hàm số ${m("y=f(x)")} có bảng biến thiên như hình vẽ. `;
      const sol =
        `Từ bảng biến thiên: $f'(x)$ đổi dấu từ $+$ sang $-$ khi qua $x=${a}$ nên hàm số đạt cực đại tại $x=${a}$, giá trị cực đại $y_{\\text{CĐ}}=${M}$.\n\n` +
        `$f'(x)$ đổi dấu từ $-$ sang $+$ khi qua $x=${b}$ nên hàm số đạt cực tiểu tại $x=${b}$, giá trị cực tiểu $y_{\\text{CT}}=${mm}$.\n\n` +
        `Lưu ý phân biệt *điểm cực trị* (giá trị của $x$) và *giá trị cực trị* (giá trị của $y$).`;
      if (askMax) return mcq(r, base + "Giá trị cực đại của hàm số đã cho bằng", m(M), [m(mm), m(a), m(b)], sol, { figure });
      return mcq(r, base + "Hàm số đã cho đạt cực tiểu tại", m(`x = ${b}`), [m(`x = ${a}`), m(`x = ${mm}`), m(`x = ${M}`)], sol, { figure });
    },
  },
  {
    id: "DH-GTLN",
    topic: "dao-ham",
    level: "TH",
    type: "mcq",
    title: "GTLN – GTNN trên đoạn",
    gen(r) {
      const c = r.int(-4, 5),
        al = r.int(-3, 0),
        be = r.int(1, 3);
      const f = (x: number) => x ** 3 - 3 * x + c;
      const pts = [al, be, -1, 1].filter((x, i, arr) => x >= al && x <= be && arr.indexOf(x) === i);
      const vals = pts.map(f);
      const mx = Math.max(...vals),
        mn = Math.min(...vals);
      need(mx !== mn);
      const askMax = r.bool();
      const correct = askMax ? mx : mn;
      const pool = Array.from(new Set([askMax ? mn : mx, ...vals, correct + 2, correct - 2, correct + 4])).filter((v) => v !== correct);
      need(pool.length >= 3);
      const crit = [-1, 1].filter((x) => x > al && x < be);
      const sol =
        `Hàm số $f(x)=${poly([
          [1, "x^3"],
          [-3, "x"],
          [c, ""],
        ])}$ liên tục trên đoạn $[${al};\\,${be}]$.\n\n` +
        `$f'(x)=3x^2-3$; $f'(x)=0 \\Leftrightarrow x=\\pm 1$. Các nghiệm thuộc khoảng $(${al};\\,${be})$: ${crit.length ? crit.map((x) => `$x=${x}$`).join(", ") : "không có"}.\n\n` +
        `Tính: ${pts.map((x) => `$f(${x})=${f(x)}$`).join("; ")}.\n\n` +
        `So sánh các giá trị: $\\max\\limits_{[${al};${be}]} f(x)=${mx}$, $\\min\\limits_{[${al};${be}]} f(x)=${mn}$.`;
      const g = mcq(
        r,
        `${askMax ? "Giá trị lớn nhất" : "Giá trị nhỏ nhất"} của hàm số ${m(
          `f(x)=${poly([
            [1, "x^3"],
            [-3, "x"],
            [c, ""],
          ])}`,
        )} trên đoạn ${m(`[${al};\\,${be}]`)} bằng`,
        m(correct),
        pool.slice(0, 3).map(m),
        sol,
      );
      g.check = () => {
        let best = askMax ? -Infinity : Infinity;
        for (let i = 0; i <= 6000; i++) {
          const v = f(al + ((be - al) * i) / 6000);
          best = askMax ? Math.max(best, v) : Math.min(best, v);
        }
        return Math.abs(best - correct) < 1e-3;
      };
      return g;
    },
  },
  {
    id: "DH-TIEMCAN",
    topic: "dao-ham",
    level: "NB",
    type: "mcq",
    title: "Tiệm cận của hàm phân thức bậc nhất",
    gen(r) {
      const a = r.intNZ(-4, 4),
        d = r.intNZ(-4, 4),
        b = r.int(-5, 5);
      need(a * d - b !== 0);
      const y = `y=\\dfrac{${poly([
        [a, "x"],
        [b, ""],
      ])}}{${poly([
        [1, "x"],
        [d, ""],
      ])}}`;
      const horiz = r.bool();
      const sol =
        `Điều kiện xác định: $x \\ne ${-d}$. Vì $${a}\\cdot ${d < 0 ? `(${d})` : d} - ${b < 0 ? `(${b})` : b} \\ne 0$ nên hàm số không suy biến.\n\n` +
        `$\\lim\\limits_{x\\to\\pm\\infty} y = \\dfrac{${a}}{1} = ${a}$ nên tiệm cận ngang là $y=${a}$.\n\n` +
        `$\\lim\\limits_{x\\to (${-d})^{+}} y$ và $\\lim\\limits_{x\\to (${-d})^{-}} y$ là vô cực nên tiệm cận đứng là $x=${-d}$.`;
      if (horiz) return mcq(r, `Đường tiệm cận ngang của đồ thị hàm số ${m(y)} là`, m(`y = ${a}`), [m(`x = ${-d}`), m(`x = ${a}`), m(`y = ${d}`)], sol);
      return mcq(r, `Đường tiệm cận đứng của đồ thị hàm số ${m(y)} là`, m(`x = ${-d}`), [m(`x = ${d}`), m(`y = ${a}`), m(`y = ${-d}`)], sol);
    },
  },
  {
    id: "DH-DOTHI",
    topic: "dao-ham",
    level: "NB",
    type: "mcq",
    title: "Đọc cực trị từ đồ thị",
    gen(r) {
      const h = r.int(-1, 1),
        k = r.int(-1, 1);
      const f = (x: number) => (x - h) ** 3 - 3 * (x - h) + k;
      const figure = graphSVG(f, {
        xmin: -4,
        xmax: 4,
        ymin: -4.5,
        ymax: 4.5,
        points: [
          { x: h - 1, y: k + 2 },
          { x: h + 1, y: k - 2 },
        ],
        fname: "y = f(x)",
      });
      const askMinPt = r.bool();
      const sol =
        `Quan sát đồ thị: đồ thị đi lên rồi đi xuống tại điểm $(${h - 1};\\,${k + 2})$ nên hàm số đạt cực đại tại $x=${h - 1}$, giá trị cực đại bằng $${k + 2}$.\n\n` +
        `Đồ thị đi xuống rồi đi lên tại điểm $(${h + 1};\\,${k - 2})$ nên hàm số đạt cực tiểu tại $x=${h + 1}$, giá trị cực tiểu bằng $${k - 2}$.`;
      const stem = `Cho hàm số ${m("y=f(x)")} có đồ thị như hình vẽ. `;
      const g = askMinPt
        ? mcq(r, stem + "Hàm số đã cho đạt cực tiểu tại điểm", m(`x = ${h + 1}`), [m(`x = ${h - 1}`), m(`x = ${k - 2}`), m(`x = ${k + 2}`)], sol, { figure })
        : mcq(r, stem + "Giá trị cực đại của hàm số đã cho bằng", m(k + 2), [m(k - 2), m(h - 1), m(h + 1)], sol, { figure });
      g.check = () => Math.abs(f(h - 1) - (k + 2)) < 1e-9 && Math.abs(f(h + 1) - (k - 2)) < 1e-9;
      return g;
    },
  },
  {
    id: "DH-THAMSO-DONGBIEN",
    topic: "dao-ham",
    level: "VD",
    type: "sa",
    title: "Tham số để hàm bậc ba đồng biến trên ℝ",
    gen(r) {
      const p = r.pick([1, 2, -1, -2]),
        K = r.pick([10, 15, 20]),
        q = r.int(-3, 3);
      need(3 * p * p <= K);
      const count = K - 3 * p * p + 1;
      const f = `y = x^3 ${signed(3 * p)}x^2 + mx ${signed(q)}`.replace("+ 0", "");
      const sol =
        `Tập xác định $D=\\mathbb{R}$, $y' = 3x^2 ${signed(6 * p)}x + m$.\n\n` +
        `Hàm số đồng biến trên $\\mathbb{R}$ $\\Leftrightarrow y'\\ge 0,\\ \\forall x\\in\\mathbb{R}$ (dấu bằng chỉ xảy ra tại hữu hạn điểm) $\\Leftrightarrow \\Delta' = ${9 * p * p} - 3m \\le 0 \\Leftrightarrow m \\ge ${3 * p * p}$.\n\n` +
        `Kết hợp $m\\in[-${K};\\,${K}]$, $m\\in\\mathbb{Z}$: $m\\in\\{${3 * p * p};\\,${3 * p * p + 1};\\,\\dots;\\,${K}\\}$, có $${K} - ${3 * p * p} + 1 = ${count}$ giá trị.`;
      const g = sa(`Có bao nhiêu giá trị nguyên của tham số ${m("m")} thuộc đoạn ${m(`[-${K};\\,${K}]`)} để hàm số ${m(f)} đồng biến trên ${m("\\mathbb{R}")}?`, count, 0, sol);
      g.check = () => {
        let c = 0;
        for (let mm = -K; mm <= K; mm++) {
          // giá trị nhỏ nhất của y' = 3x^2+6px+m tính bằng lấy mẫu dày
          let mn = Infinity;
          for (let i = 0; i <= 4000; i++) {
            const x = -10 + (20 * i) / 4000;
            mn = Math.min(mn, 3 * x * x + 6 * p * x + mm);
          }
          if (mn >= -1e-6) c++;
        }
        return c === count;
      };
      return g;
    },
  },
  {
    id: "DH-LOINHUAN",
    topic: "dao-ham",
    level: "VD",
    type: "sa",
    title: "Bài toán tối ưu lợi nhuận",
    gen(r) {
      const k = r.int(2, 5),
        c = r.int(10, 50);
      const P = (x: number) => -(x ** 3) + 3 * k * x * x + c;
      const best = 4 * k ** 3 + c;
      const sol =
        `Xét $P(x)=-x^3+${3 * k}x^2+${c}$ trên đoạn $[0;\\,${3 * k}]$.\n\n` +
        `$P'(x)=-3x^2+${6 * k}x=-3x(x-${2 * k})$; $P'(x)=0\\Leftrightarrow x=0$ hoặc $x=${2 * k}$.\n\n` +
        `$P(0)=${c}$, $P(${2 * k})=-${8 * k ** 3}+${12 * k ** 3}+${c}=${best}$, $P(${3 * k})=${P(3 * k)}$.\n\n` +
        `Vậy lợi nhuận lớn nhất là $${best}$ triệu đồng, đạt khi sản xuất $${2 * k}$ trăm sản phẩm.`;
      const g = sa(
        `Một xưởng sản xuất mỗi tuần ${m("x")} trăm sản phẩm ${m(`(0\\le x\\le ${3 * k})`)} thì lợi nhuận thu được là ${m(`P(x)=-x^3+${3 * k}x^2+${c}`)} (triệu đồng). Lợi nhuận lớn nhất mỗi tuần của xưởng là bao nhiêu triệu đồng?`,
        best,
        0,
        sol,
      );
      g.check = () => {
        let mx = -Infinity;
        for (let i = 0; i <= 9000; i++) mx = Math.max(mx, P((3 * k * i) / 9000));
        return Math.abs(mx - best) < 1e-3;
      };
      return g;
    },
  },
  {
    id: "DH-TF-KHAOSAT",
    topic: "dao-ham",
    level: "TH",
    type: "tf",
    title: "Khảo sát hàm bậc ba (đúng/sai)",
    gen(r) {
      const r1 = r.int(-3, 1),
        r2 = r1 + 2 * r.int(1, 2),
        d = r.int(-4, 4);
      const s = r1 + r2,
        P = r1 * r2;
      const B = (-3 * s) / 2,
        C = 3 * P;
      const f = (x: number) => x ** 3 + B * x * x + C * x + d;
      const fs = poly([
        [1, "x^3"],
        [B, "x^2"],
        [C, "x"],
        [d, ""],
      ]);
      const fpT = poly([
        [3, "x^2"],
        [-3 * s, "x"],
        [3 * P, ""],
      ]);
      const fpF = poly([
        [3, "x^2"],
        [-3 * s, "x"],
        [3 * P + 3, ""],
      ]);
      const al = r1 - 2,
        be = r2;
      const cand = [al, r1, r2].map((x) => ({ x, v: f(x) }));
      const sorted = cand.map((c) => c.v).sort((a, b) => a - b);
      need(sorted[0] !== sorted[1]);
      const mn = sorted[0];
      const items: TFItem[] = [
        { t: `$f'(x) = ${fpT}$.`, f: `$f'(x) = ${fpF}$.`, why: `$f'(x)=3x^2 + ${2 * B < 0 ? `(${2 * B})` : 2 * B}x + ${C < 0 ? `(${C})` : C} = ${fpT} = 3(x ${signed(-r1)})(x ${signed(-r2)})$.`.replace(/x \+ 0|x - 0/g, "x") },
        {
          t: `Hàm số nghịch biến trên khoảng $(${r1};\\,${r2})$.`,
          f: `Hàm số đồng biến trên khoảng $(${r1};\\,${r2})$.`,
          why: `$f'(x)=0 \\Leftrightarrow x=${r1}$ hoặc $x=${r2}$; $f'(x)<0$ với mọi $x\\in(${r1};\\,${r2})$ nên hàm số nghịch biến trên khoảng này.`,
        },
        {
          t: `Giá trị cực đại của hàm số bằng $${f(r1)}$.`,
          f: `Giá trị cực đại của hàm số bằng $${f(r2)}$.`,
          why: `$f'$ đổi dấu từ $+$ sang $-$ qua $x=${r1}$ nên $y_{\\text{CĐ}}=f(${r1})=${f(r1)}$ (còn $f(${r2})=${f(r2)}$ là giá trị cực tiểu).`,
        },
        {
          t: `Giá trị nhỏ nhất của hàm số trên đoạn $[${al};\\,${be}]$ bằng $${mn}$.`,
          f: `Giá trị nhỏ nhất của hàm số trên đoạn $[${al};\\,${be}]$ bằng $${sorted[1]}$.`,
          why: `Trên $[${al};\\,${be}]$ xét các giá trị ${cand.map((c) => `$f(${c.x})=${c.v}$`).join(", ")}. Giá trị nhỏ nhất là $${mn}$.`,
        },
      ];
      const g = tf(r, `Cho hàm số ${m(`f(x)=${fs}`)}. Xét tính đúng/sai của các mệnh đề sau:`, items, "", {
        solutionFigure: graphSVG(f, { xmin: r1 - 3, xmax: r2 + 2, ymin: Math.min(-2, f(r2) - 3), ymax: Math.max(2, f(r1) + 3), points: [{ x: r1, y: f(r1) }, { x: r2, y: f(r2) }] }),
      });
      g.check = () => {
        let best = Infinity;
        for (let i = 0; i <= 6000; i++) best = Math.min(best, f(al + ((be - al) * i) / 6000));
        const h = 1e-5;
        const der = (f(r1 + h) - f(r1 - h)) / (2 * h);
        return Math.abs(best - mn) < 1e-3 && Math.abs(der) < 1e-4;
      };
      return g;
    },
  },
  {
    id: "DH-TF-HOP",
    topic: "dao-ham",
    level: "VD",
    type: "tf",
    title: "Bài toán thể tích hộp lớn nhất (đúng/sai)",
    gen(r) {
      const t = r.pick([2, 3, 4, 5]);
      const a = 6 * t;
      const V = (x: number) => x * (a - 2 * x) ** 2;
      const vmax = V(t);
      const items: TFItem[] = [
        {
          t: `Thể tích hộp là $V(x)=x(${a}-2x)^2$ với $0<x<${a / 2}$.`,
          f: `Thể tích hộp là $V(x)=x(${a}-x)^2$ với $0<x<${a}$.`,
          why: `Đáy hộp là hình vuông cạnh $${a}-2x$, chiều cao $x$ nên $V(x)=x(${a}-2x)^2$, điều kiện $0<x<${a / 2}$.`,
        },
        {
          t: `$V'(x)=0$ tại $x=${t}$ thuộc khoảng xác định.`,
          f: `$V'(x)=0$ tại $x=${frac(a, 4)}$ thuộc khoảng xác định.`,
          why: `$V'(x)=(${a}-2x)^2-4x(${a}-2x)=(${a}-2x)(${a}-6x)$. Trên $(0;\\,${a / 2})$, $V'(x)=0\\Leftrightarrow x=${t}$.`,
        },
        {
          t: `Thể tích lớn nhất của hộp là $${vmax}\\ \\text{cm}^3$.`,
          f: `Thể tích lớn nhất của hộp là $${dec(V(a / 4), 2)}\\ \\text{cm}^3$.`,
          why: `$V'$ đổi dấu từ $+$ sang $-$ qua $x=${t}$ nên $V_{\\max}=V(${t})=${t}\\cdot ${a - 2 * t}^2=${vmax}\\ \\text{cm}^3$.`,
        },
        {
          t: `Nếu cắt $x=1$ cm thì thể tích hộp là $${(a - 2) ** 2}\\ \\text{cm}^3$.`,
          f: `Nếu cắt $x=1$ cm thì thể tích hộp là $${a * a - 4}\\ \\text{cm}^3$.`,
          why: `$V(1)=1\\cdot(${a}-2)^2=${(a - 2) ** 2}\\ \\text{cm}^3$.`,
        },
      ];
      const g = tf(
        r,
        `Từ một tấm bìa hình vuông cạnh ${m(`${a}`)} cm, người ta cắt bỏ bốn hình vuông bằng nhau cạnh ${m("x")} (cm) ở bốn góc rồi gấp lại thành một chiếc hộp không nắp (hình vẽ). Xét tính đúng/sai của các mệnh đề sau:`,
        items,
        "",
        { figure: boxSheetSVG(`${a} cm`) },
      );
      g.check = () => {
        let mx = 0;
        for (let i = 1; i < 9000; i++) mx = Math.max(mx, V((a / 2) * (i / 9000)));
        return Math.abs(mx - vmax) < 1e-2;
      };
      return g;
    },
  },

  // ======================= NGUYÊN HÀM – TÍCH PHÂN =======================
  {
    id: "TP-NGUYENHAM",
    topic: "tich-phan",
    level: "NB",
    type: "mcq",
    title: "Họ nguyên hàm cơ bản",
    gen(r) {
      if (r.bool()) {
        const a = r.intNZ(-3, 3),
          b = r.intNZ(-4, 4),
          c = r.intNZ(-5, 5);
        const f = poly([
          [3 * a, "x^2"],
          [2 * b, "x"],
          [c, ""],
        ]);
        const F = poly([
          [a, "x^3"],
          [b, "x^2"],
          [c, "x"],
        ]);
        const sol = `Áp dụng $\\displaystyle\\int x^n\\,dx=\\dfrac{x^{n+1}}{n+1}+C$ $(n\\ne -1)$:\n\n$$\\int (${f})\\,dx = ${3 * a}\\cdot\\dfrac{x^3}{3} ${signed(2 * b)}\\cdot\\dfrac{x^2}{2} ${signed(c)}x + C = ${F} + C.$$`;
        return mcq(
          r,
          `Họ tất cả các nguyên hàm của hàm số ${m(`f(x)=${f}`)} là`,
          m(`${F} + C`),
          [
            m(
              `${poly([
                [6 * a, "x"],
                [2 * b, ""],
              ])} + C`,
            ),
            m(
              `${poly([
                [3 * a, "x^3"],
                [2 * b, "x^2"],
                [c, "x"],
              ])} + C`,
            ),
            m(
              `${poly([
                [a, "x^3"],
                [b, "x^2"],
                [c, ""],
              ])} + C`,
            ),
          ],
          sol,
        );
      }
      const a = r.int(1, 5),
        b = r.int(1, 5);
      const f = `${a === 1 ? "" : a}\\cos x - ${b === 1 ? "" : b}\\sin x`;
      const F = (sa: number, sb: number) =>
        `${poly([
          [sa * a, "\\sin x"],
          [sb * b, "\\cos x"],
        ])} + C`;
      const sol = `Ta có $\\displaystyle\\int \\cos x\\,dx=\\sin x + C$ và $\\displaystyle\\int \\sin x\\,dx=-\\cos x + C$.\n\nDo đó $\\displaystyle\\int (${f})\\,dx = ${a === 1 ? "" : a}\\sin x - ${b === 1 ? "" : b}(-\\cos x) + C = ${F(1, 1)}$.`;
      return mcq(r, `Họ tất cả các nguyên hàm của hàm số ${m(`f(x)=${f}`)} là`, m(F(1, 1)), [m(F(-1, -1)), m(F(1, -1)), m(F(-1, 1))], sol);
    },
  },
  {
    id: "TP-TINHCHAT",
    topic: "tich-phan",
    level: "NB",
    type: "mcq",
    title: "Tính chất tích phân",
    gen(r) {
      const be = r.int(1, 3),
        A = r.intNZ(-5, 5),
        B = r.intNZ(-5, 5),
        p = r.intNZ(-3, 3),
        q = r.intNZ(-3, 3);
      const ans = p * A + q * B;
      const integrand = poly([
        [p, "f(x)"],
        [q, "g(x)"],
      ]);
      const sol = `Theo tính chất tuyến tính của tích phân:\n\n$$\\int_0^{${be}} \\big[${integrand}\\big]dx = ${p === 1 ? "" : p === -1 ? "-" : p}\\int_0^{${be}} f(x)\\,dx ${q < 0 ? "-" : "+"} ${Math.abs(q) === 1 ? "" : Math.abs(q)}\\int_0^{${be}} g(x)\\,dx = ${p}\\cdot(${A}) ${signed(q)}\\cdot(${B}) = ${ans}.$$`;
      return mcq(
        r,
        `Cho ${m(`\\displaystyle\\int_0^{${be}} f(x)\\,dx = ${A}`)} và ${m(`\\displaystyle\\int_0^{${be}} g(x)\\,dx = ${B}`)}. Giá trị của ${m(`\\displaystyle\\int_0^{${be}} \\big[${integrand}\\big]dx`)} bằng`,
        m(ans),
        [m(p * A - q * B), m(A + B), m(p * B + q * A)],
        sol,
      );
    },
  },
  {
    id: "TP-DIENTICH",
    topic: "tich-phan",
    level: "TH",
    type: "mcq",
    title: "Diện tích hình phẳng",
    gen(r) {
      const k = r.int(2, 6);
      const S = frac(k ** 3, 6);
      const sol =
        `Phương trình hoành độ giao điểm: $x^2 = ${k}x \\Leftrightarrow x=0$ hoặc $x=${k}$. Trên $[0;\\,${k}]$ ta có $${k}x \\ge x^2$.\n\n` +
        `$$S=\\int_0^{${k}} (${k}x - x^2)\\,dx = \\left(\\dfrac{${k}x^2}{2}-\\dfrac{x^3}{3}\\right)\\Bigg|_0^{${k}} = ${frac(k ** 3, 2)} - ${frac(k ** 3, 3)} = ${S}.$$`;
      const g = mcq(
        r,
        `Diện tích hình phẳng giới hạn bởi parabol ${m("y=x^2")} và đường thẳng ${m(`y=${k}x`)} bằng`,
        m(S),
        [m(frac(k ** 3, 3)), m(frac(k ** 3, 2)), m(frac(k ** 2, 6))],
        sol,
        { figure: graphSVG((x) => x * x, { xmin: -1.5, xmax: k + 1, ymin: -1.5, ymax: k * k + 2, points: [{ x: k, y: k * k }], fname: "y = x²" }).replace("</svg>", "") + linePath(k) },
      );
      g.check = () => approxEq(simpson((x) => k * x - x * x, 0, k), k ** 3 / 6);
      return g;
    },
  },
  {
    id: "TP-THETICH",
    topic: "tich-phan",
    level: "TH",
    type: "mcq",
    title: "Thể tích khối tròn xoay",
    gen(r) {
      const a = r.int(1, 6);
      const sol = `Thể tích khối tròn xoay khi quay hình phẳng quanh trục $Ox$:\n\n$$V=\\pi\\int_0^{${a}} (\\sqrt{x})^2\\,dx=\\pi\\int_0^{${a}} x\\,dx=\\pi\\cdot\\dfrac{x^2}{2}\\Bigg|_0^{${a}}=${frac(a * a, 2, "\\pi")}.$$`;
      const g = mcq(
        r,
        `Cho hình phẳng ${m("(H)")} giới hạn bởi đồ thị hàm số ${m("y=\\sqrt{x}")}, trục hoành và hai đường thẳng ${m("x=0")}, ${m(`x=${a}`)}. Thể tích khối tròn xoay tạo thành khi quay ${m("(H)")} quanh trục ${m("Ox")} bằng`,
        m(frac(a * a, 2, "\\pi")),
        [m(frac(a * a, 2)), m(frac(a * a, 1, "\\pi")), m(frac(a ** 3, 3, "\\pi"))],
        sol,
      );
      g.check = () => approxEq(Math.PI * simpson((x) => x, 0, a), (Math.PI * a * a) / 2);
      return g;
    },
  },
  {
    id: "TP-TINH-TP",
    topic: "tich-phan",
    level: "TH",
    type: "sa",
    title: "Tính tích phân đa thức",
    gen(r) {
      const l = r.int(0, 1),
        u = l + r.int(1, 2),
        b = r.int(-4, 4),
        c = r.int(-4, 5);
      const F = (x: number) => x ** 3 - b * x * x + c * x;
      const val = F(u) - F(l);
      const integ = poly([
        [3, "x^2"],
        [-2 * b, "x"],
        [c, ""],
      ]);
      const Fs = poly([
        [1, "x^3"],
        [-b, "x^2"],
        [c, "x"],
      ]);
      const sol = `Một nguyên hàm của $${integ}$ là $F(x)=${Fs}$.\n\n$$\\int_{${l}}^{${u}} (${integ})\\,dx = F(${u})-F(${l}) = ${F(u)} - ${F(l) < 0 ? `(${F(l)})` : F(l)} = ${val}.$$`;
      const g = sa(`Tính ${m(`\\displaystyle I=\\int_{${l}}^{${u}} \\left(${integ}\\right)dx`)}.`, val, 0, sol);
      g.check = () => approxEq(simpson((x) => 3 * x * x - 2 * b * x + c, l, u), val);
      return g;
    },
  },
  {
    id: "TP-CONG-PARABOL",
    topic: "tich-phan",
    level: "VD",
    type: "sa",
    title: "Diện tích cổng parabol",
    gen(r) {
      const w = r.int(2, 4),
        h = r.pick([3, 4, 5, 6, 8]);
      const S = (4 * w * h) / 3;
      need(decText(S, 1).length <= 4);
      const k = frac(h, w * w);
      const sol =
        `Chọn hệ trục $Oxy$ với $O$ là trung điểm chân cổng, trục $Oy$ là trục đối xứng. Parabol đi qua đỉnh $(0;\\,${h})$ và hai chân $(\\pm ${w};\\,0)$ nên có phương trình $y=${h}-${k}x^2$.\n\n` +
        `$$S=\\int_{-${w}}^{${w}}\\left(${h}-${k}x^2\\right)dx = 2\\left(${h}x-${frac(h, 3 * w * w)}x^3\\right)\\Bigg|_0^{${w}} = 2\\left(${h * w}-${frac(h * w, 3)}\\right)=${frac(4 * w * h, 3)}\\approx ${dec(S, 1)}\\ (\\text{m}^2).$$`;
      const g = sa(`Một chiếc cổng có dạng parabol, khoảng cách giữa hai chân cổng là ${m(`${2 * w}`)} m, chiều cao của cổng là ${m(`${h}`)} m. Tính diện tích mặt cổng (đơn vị ${m("\\text{m}^2")})${roundNote(1)}.`, S, 1, sol, {
        figure: graphSVG((x) => h - (h / (w * w)) * x * x, { xmin: -w - 1.5, xmax: w + 1.5, ymin: -1, ymax: h + 1.5, points: [{ x: 0, y: h, guides: false }, { x: -w, y: 0, guides: false }, { x: w, y: 0, guides: false }] }),
      });
      g.check = () => approxEq(simpson((x) => h - (h / (w * w)) * x * x, -w, w), S);
      return g;
    },
  },
  {
    id: "TP-TF-CHUYENDONG",
    topic: "tich-phan",
    level: "TH",
    type: "tf",
    title: "Ứng dụng tích phân trong chuyển động (đúng/sai)",
    gen(r) {
      const k = r.pick([2, 4, 5, 8, 10]),
        T = r.int(2, 6);
      const v0 = k * T;
      const v = (t: number) => v0 - k * t;
      const sStop = (k * T * T) / 2;
      const items: TFItem[] = [
        { t: `Ô tô dừng hẳn sau $${T}$ giây kể từ lúc đạp phanh.`, f: `Ô tô dừng hẳn sau $${T + 1}$ giây kể từ lúc đạp phanh.`, why: `$v(t)=0\\Leftrightarrow ${v0}-${k}t=0\\Leftrightarrow t=${T}$ (giây).` },
        { t: `Vận tốc của ô tô tại thời điểm $t=1$ giây là $${v0 - k}$ m/s.`, f: `Vận tốc của ô tô tại thời điểm $t=1$ giây là $${v0 + k}$ m/s.`, why: `$v(1)=${v0}-${k}=${v0 - k}$ (m/s).` },
        {
          t: `Quãng đường ô tô đi được từ lúc đạp phanh đến khi dừng hẳn là $${dec(sStop)}$ m.`,
          f: `Quãng đường ô tô đi được từ lúc đạp phanh đến khi dừng hẳn là $${dec(2 * sStop)}$ m.`,
          why: `$s=\\displaystyle\\int_0^{${T}}(${v0}-${k}t)\\,dt=\\left(${v0}t-${frac(k, 2)}t^2\\right)\\Big|_0^{${T}}=${dec(sStop)}$ (m).`,
        },
        {
          t: `Trong giây cuối cùng trước khi dừng, ô tô đi được $${dec(k / 2)}$ m.`,
          f: `Trong giây cuối cùng trước khi dừng, ô tô đi được $${dec(k)}$ m.`,
          why: `$\\displaystyle\\int_{${T - 1}}^{${T}}(${v0}-${k}t)\\,dt=${v0}\\cdot 1-${frac(k, 2)}\\left(${T}^2-${T - 1}^2\\right)=${dec(k / 2)}$ (m).`,
        },
      ];
      const g = tf(r, `Một ô tô đang chạy với vận tốc ${m(`${v0}`)} m/s thì người lái đạp phanh; từ thời điểm đó ô tô chuyển động chậm dần đều với vận tốc ${m(`v(t)=${v0}-${k}t`)} (m/s), trong đó ${m("t")} là thời gian (giây) tính từ lúc đạp phanh.`, items, "");
      g.check = () => approxEq(simpson(v, 0, T), sStop) && approxEq(simpson(v, T - 1, T), k / 2);
      return g;
    },
  },

  // ======================= TOẠ ĐỘ OXYZ =======================
  {
    id: "OXYZ-VECTO",
    topic: "oxyz",
    level: "NB",
    type: "mcq",
    title: "Toạ độ vectơ",
    gen(r) {
      const A = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)],
        B = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)];
      const AB = sub(B, A);
      need(AB.some((x) => x !== 0));
      const sol = `$\\overrightarrow{AB}=(x_B-x_A;\\,y_B-y_A;\\,z_B-z_A)=${pt3(AB)}$.`;
      return mcq(
        r,
        `Trong không gian ${m("Oxyz")}, cho hai điểm ${m(`A${pt3(A)}`)} và ${m(`B${pt3(B)}`)}. Toạ độ vectơ ${m("\\overrightarrow{AB}")} là`,
        m(pt3(AB)),
        [m(pt3(sub(A, B))), m(pt3(A.map((x, i) => x + B[i]))), m(pt3([AB[0], A[1] + B[1], AB[2]]))],
        sol,
      );
    },
  },
  {
    id: "OXYZ-MATCAU",
    topic: "oxyz",
    level: "NB",
    type: "mcq",
    title: "Tâm và bán kính mặt cầu",
    gen(r) {
      const I = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)],
        R = r.int(2, 5);
      need(I.some((x) => x !== 0));
      const eq = `(${shift("x", I[0])})^2+(${shift("y", I[1])})^2+(${shift("z", I[2])})^2=${R * R}`.replace(/\(x\)\^2/g, "x^2").replace(/\(y\)\^2/g, "y^2").replace(/\(z\)\^2/g, "z^2");
      const neg = I.map((x) => -x);
      const sol = `Mặt cầu $(x-a)^2+(y-b)^2+(z-c)^2=R^2$ có tâm $I(a;\\,b;\\,c)$ và bán kính $R$.\n\nĐối chiếu: tâm $I${pt3(I)}$, $R^2=${R * R}\\Rightarrow R=${R}$.`;
      return mcq(
        r,
        `Trong không gian ${m("Oxyz")}, mặt cầu ${m(`(S):\\ ${eq}`)} có tâm ${m("I")} và bán kính ${m("R")} là`,
        m(`I${pt3(I)},\\ R=${R}`),
        [m(`I${pt3(neg)},\\ R=${R}`), m(`I${pt3(I)},\\ R=${R * R}`), m(`I${pt3(neg)},\\ R=${R * R}`)],
        sol,
      );
    },
  },
  {
    id: "OXYZ-MATPHANG",
    topic: "oxyz",
    level: "TH",
    type: "mcq",
    title: "Phương trình mặt phẳng qua điểm, có vectơ pháp tuyến",
    gen(r) {
      const M = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)],
        n = [r.intNZ(-3, 3), r.int(-3, 3), r.intNZ(-3, 3)];
      const d = -dot(n, M);
      need(d !== 0 && M.some((x) => x !== 0));
      const sol = `Mặt phẳng đi qua $M(x_0;y_0;z_0)$ nhận $\\vec n=(a;b;c)$ làm vectơ pháp tuyến có phương trình $a(x-x_0)+b(y-y_0)+c(z-z_0)=0$.\n\nThay số: $${n[0]}(${shift("x", M[0])}) ${signed(n[1])}(${shift("y", M[1])}) ${signed(n[2])}(${shift("z", M[2])})=0 \\Leftrightarrow ${plane(n[0], n[1], n[2], d)}$.`;
      return mcq(
        r,
        `Trong không gian ${m("Oxyz")}, mặt phẳng đi qua điểm ${m(`M${pt3(M)}`)} và có vectơ pháp tuyến ${m(`\\vec n=${pt3(n)}`)} có phương trình là`,
        m(plane(n[0], n[1], n[2], d)),
        [m(plane(n[0], n[1], n[2], -d)), m(plane(M[0], M[1], M[2], -dot(M, n))), m(plane(n[0], n[1], n[2], 0))],
        sol,
      );
    },
  },
  {
    id: "OXYZ-KHOANGCACH",
    topic: "oxyz",
    level: "TH",
    type: "mcq",
    title: "Khoảng cách từ điểm đến mặt phẳng",
    gen(r) {
      const base = r.pick([
        [1, 2, 2],
        [2, 1, 2],
        [2, 2, 1],
        [2, 3, 6],
        [1, 4, 8],
        [4, 4, 7],
      ]);
      const n = base.map((x) => (r.bool() ? x : -x));
      const N = Math.round(Math.sqrt(dot(n, n)));
      const d = r.int(-6, 6),
        M = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
      const num = Math.abs(dot(n, M) + d);
      need(num !== 0);
      const alt = Math.abs(dot(n, M) - d);
      const sol = `$$d\\big(M,(P)\\big)=\\dfrac{|${n[0]}\\cdot(${M[0]}) ${signed(n[1])}\\cdot(${M[1]}) ${signed(n[2])}\\cdot(${M[2]}) ${signed(d)}|}{\\sqrt{${n[0]}^2+${n[1]}^2+${n[2]}^2}}=\\dfrac{${num}}{${N}}${frac(num, N) !== `\\dfrac{${num}}{${N}}` ? `=${frac(num, N)}` : ""}.$$`;
      const g = mcq(
        r,
        `Trong không gian ${m("Oxyz")}, khoảng cách từ điểm ${m(`M${pt3(M)}`)} đến mặt phẳng ${m(`(P):\\ ${plane(n[0], n[1], n[2], d)}`)} bằng`,
        m(frac(num, N)),
        [m(frac(num, N * N)), m(num), m(frac(alt === num ? num + N : alt, N))],
        sol.replace(/\(\-(\d)\)/g, "(-$1)"),
      );
      g.check = () => {
        // chiếu vuông góc: tìm H = M - t n sao cho H thuộc (P)
        const t = (dot(n, M) + d) / dot(n, n);
        const H = M.map((x, i) => x - t * n[i]);
        const len = Math.sqrt(dot(sub(M, H), sub(M, H)));
        return approxEq(len, num / N) && Math.abs(dot(n, H) + d) < 1e-9;
      };
      return g;
    },
  },
  {
    id: "OXYZ-VTCP",
    topic: "oxyz",
    level: "NB",
    type: "mcq",
    title: "Vectơ chỉ phương của đường thẳng",
    gen(r) {
      const P = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)],
        u = [r.intNZ(-4, 4), r.intNZ(-4, 4), r.intNZ(-4, 4)];
      need(P.some((x) => x !== 0) && cross(P, u).some((x) => x !== 0));
      const fr = (v: string, a: number, den: number) => `\\dfrac{${shift(v, a)}}{${den}}`;
      const eq = `${fr("x", P[0], u[0])}=${fr("y", P[1], u[1])}=${fr("z", P[2], u[2])}`;
      const sol = `Đường thẳng $\\dfrac{x-x_0}{a}=\\dfrac{y-y_0}{b}=\\dfrac{z-z_0}{c}$ đi qua $M(x_0;y_0;z_0)$ và có một vectơ chỉ phương $\\vec u=(a;b;c)$.\n\nVậy $d$ có một vectơ chỉ phương là $\\vec u=${pt3(u)}$; còn $${pt3(P)}$ là toạ độ một điểm thuộc $d$.`;
      return mcq(
        r,
        `Trong không gian ${m("Oxyz")}, cho đường thẳng ${m(`d:\\ ${eq}`)}. Vectơ nào dưới đây là một vectơ chỉ phương của ${m("d")}?`,
        m(`\\vec u=${pt3(u)}`),
        [m(`\\vec u=${pt3(P)}`), m(`\\vec u=${pt3(P.map((x) => -x))}`), m(`\\vec u=${pt3([u[0], u[1], -u[2]])}`)],
        sol,
      );
    },
  },
  {
    id: "OXYZ-FLYCAM",
    topic: "oxyz",
    level: "VD",
    type: "sa",
    title: "Khoảng cách trong không gian (thực tế)",
    gen(r) {
      const base = r.pick([
        [1, 2, 2],
        [2, 3, 6],
        [1, 4, 8],
        [4, 4, 7],
        [2, 6, 9],
        [6, 6, 7],
      ]);
      const t = r.int(2, 8);
      const perm = r.shuffle(base).map((x) => x * t * (r.bool() ? 1 : -1));
      const A = [r.int(0, 30), r.int(0, 30), r.int(10, 40)];
      const B = A.map((x, i) => x + perm[i]);
      need(B[2] > 0);
      const N = Math.round(Math.sqrt(dot(base, base)));
      const D = N * t;
      const sol = `$$AB=\\sqrt{(${B[0]}-${A[0]})^2+(${B[1]}-${A[1]})^2+(${B[2]}-${A[2]})^2}=\\sqrt{${perm.map((x) => x * x).join("+")}}=\\sqrt{${D * D}}=${D}\\ (\\text{m}).$$`;
      const g = sa(
        `Trong không gian với hệ trục ${m("Oxyz")} (đơn vị trên mỗi trục là mét), hai chiếc flycam đang ở vị trí ${m(`A${pt3(A)}`)} và ${m(`B${pt3(B)}`)}. Khoảng cách giữa hai flycam là bao nhiêu mét?`,
        D,
        0,
        sol,
      );
      g.check = () => approxEq(Math.hypot(...sub(B, A)), D);
      return g;
    },
  },
  {
    id: "OXYZ-TF-TAMGIAC",
    topic: "oxyz",
    level: "TH",
    type: "tf",
    title: "Tam giác trong không gian (đúng/sai)",
    gen(r) {
      const A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)],
        B = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)],
        C = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)];
      const AB = sub(B, A),
        AC = sub(C, A);
      const nRaw = cross(AB, AC);
      need(nRaw.some((x) => x !== 0));
      const g0 = gcd(gcd(nRaw[0], nRaw[1]), nRaw[2]);
      let n = nRaw.map((x) => x / g0);
      if (n.find((x) => x !== 0)! < 0) n = n.map((x) => -x);
      const d = -dot(n, A);
      const ip = dot(AB, AC);
      const N2 = dot(nRaw, nRaw);
      const shiftD = r.pick([1, 2, -1, -2, 3]);
      const items: TFItem[] = [
        { t: `$\\overrightarrow{AB}=${pt3(AB)}$.`, f: `$\\overrightarrow{AB}=${pt3(sub(A, B))}$.`, why: `$\\overrightarrow{AB}=B-A=${pt3(AB)}$.` },
        {
          t: `$\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${ip}$.`,
          f: `$\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${ip + r.pick([2, -2, 3])}$.`,
          why: `$\\overrightarrow{AC}=${pt3(AC)}$; $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${AB.map((x, i) => `${x < 0 ? `(${x})` : x}\\cdot ${AC[i] < 0 ? `(${AC[i]})` : AC[i]}`).join("+")}=${ip}$.`,
        },
        {
          t: `Mặt phẳng $(ABC)$ có phương trình $${plane(n[0], n[1], n[2], d)}$.`,
          f: `Mặt phẳng $(ABC)$ có phương trình $${plane(n[0], n[1], n[2], d + shiftD)}$.`,
          why: `$\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]=${pt3(nRaw)}$ nên $(ABC)$ có vectơ pháp tuyến $\\vec n=${pt3(n)}$ và đi qua $A${pt3(A)}$: $${plane(n[0], n[1], n[2], d)}$.`,
        },
        {
          t: `Diện tích tam giác $ABC$ bằng $${sqrtFrac(N2, 2)}$.`,
          f: `Diện tích tam giác $ABC$ bằng $${sqrtTex(N2)}$.`,
          why: `$S_{ABC}=\\dfrac12\\left|\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]\\right|=\\dfrac12\\sqrt{${N2}}=${sqrtFrac(N2, 2)}$.`,
        },
      ];
      const g = tf(r, `Trong không gian ${m("Oxyz")}, cho ba điểm ${m(`A${pt3(A)}`)}, ${m(`B${pt3(B)}`)}, ${m(`C${pt3(C)}`)}.`, items, "");
      g.check = () => {
        const a = Math.hypot(...sub(B, C)),
          b = Math.hypot(...AC),
          c = Math.hypot(...AB);
        const s = (a + b + c) / 2;
        const heron = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
        return Math.abs(heron - Math.sqrt(N2) / 2) < 1e-6 && [A, B, C].every((P) => dot(n, P) + d === 0);
      };
      return g;
    },
  },

  // ======================= THỐNG KÊ =======================
  {
    id: "TK-KHOANGBT",
    topic: "thong-ke",
    level: "NB",
    type: "mcq",
    title: "Khoảng biến thiên của mẫu ghép nhóm",
    gen(r) {
      const g = groupedData(r, [2, 5, 10], [10, 20, 30, 40, 150]);
      const R = 5 * g.w;
      const sol = `Khoảng biến thiên của mẫu số liệu ghép nhóm bằng hiệu giữa đầu mút phải của nhóm cuối và đầu mút trái của nhóm đầu: $R=${g.s + 5 * g.w}-${g.s}=${R}$.`;
      return mcq(
        r,
        `Kết quả khảo sát thời gian (phút) tự học mỗi ngày của một nhóm học sinh được cho trong bảng sau. Khoảng biến thiên của mẫu số liệu ghép nhóm này là`,
        m(R),
        [m(4 * g.w), m(g.w), m(3 * g.w)],
        sol,
        { table: g.table },
      );
    },
  },
  {
    id: "TK-TRUNGBINH",
    topic: "thong-ke",
    level: "TH",
    type: "mcq",
    title: "Số trung bình của mẫu ghép nhóm",
    gen(r) {
      const g = groupedData(r, [2, 5, 10], [10, 20, 40, 150]);
      const c = round(g.mean, 2);
      const opts = [c, round(g.mean - g.w / 2, 2), round(g.mean + g.w / 2, 2), round(g.mean + g.w, 2)];
      const sol =
        `Giá trị đại diện các nhóm: ${g.mids.map((x) => `$${dec(x)}$`).join("; ")}. Cỡ mẫu $n=${g.f.join("+")}=${g.n}$.\n\n` +
        `$$\\bar x=\\dfrac{${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}}{${g.n}}\\approx ${dec(g.mean)}.$$`;
      return mcq(r, `Cho mẫu số liệu ghép nhóm về thời gian (phút) sử dụng điện thoại mỗi ngày của một nhóm học sinh như bảng sau. Số trung bình của mẫu số liệu (làm tròn đến hàng phần trăm) là`, m(dec(opts[0])), opts.slice(1).map((x) => m(dec(x))), sol, { table: g.table });
    },
  },
  {
    id: "TK-TF-GHEPNHOM",
    topic: "thong-ke",
    level: "TH",
    type: "tf",
    title: "Các số đặc trưng của mẫu ghép nhóm (đúng/sai)",
    gen(r) {
      const g = groupedData(r, [2, 5, 10], [10, 20, 40, 150], 2, 14);
      const mx = Math.max(...g.f);
      need(g.f.filter((x) => x === mx).length === 1);
      const im = g.f.indexOf(mx);
      const other = (im + r.int(1, 4)) % 5;
      // tứ phân vị thứ nhất
      const q = g.n / 4;
      let cum = 0,
        k = 0;
      while (cum + g.f[k] < q) {
        cum += g.f[k];
        k++;
      }
      const Q1 = g.lows[k] + ((q - cum) / g.f[k]) * g.w;
      const grp = (i: number) => `[${g.lows[i]};\\,${g.lows[i] + g.w})`;
      const items: TFItem[] = [
        { t: `Cỡ mẫu là $n=${g.n}$.`, f: `Cỡ mẫu là $n=${g.n + r.int(1, 3)}$.`, why: `$n=${g.f.join("+")}=${g.n}$.` },
        { t: `Nhóm chứa mốt là $${grp(im)}$.`, f: `Nhóm chứa mốt là $${grp(other)}$.`, why: `Nhóm $${grp(im)}$ có tần số lớn nhất ($${mx}$) nên là nhóm chứa mốt.` },
        {
          t: `Số trung bình của mẫu số liệu xấp xỉ $${dec(g.mean)}$.`,
          f: `Số trung bình của mẫu số liệu xấp xỉ $${dec(g.mean + g.w / 2)}$.`,
          why: `$\\bar x=\\dfrac{${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}}{${g.n}}\\approx ${dec(g.mean)}$.`,
        },
        {
          t: `Tứ phân vị thứ nhất $Q_1\\approx ${dec(Q1)}$.`,
          f: `Tứ phân vị thứ nhất $Q_1\\approx ${dec(Q1 + g.w / 2)}$.`,
          why: `$\\dfrac n4=${dec(q)}$. ${k === 0 ? `Nhóm đầu tiên có tần số $${g.f[0]}\\ge ${dec(q)}$` : `Tần số tích luỹ đến hết nhóm thứ ${k} là $${cum}<${dec(q)}$, đến hết nhóm thứ ${k + 1} là $${cum + g.f[k]}\\ge ${dec(q)}$`} nên $Q_1$ thuộc nhóm $${grp(k)}$.\n\n$Q_1=${g.lows[k]}+\\dfrac{${dec(q)}-${cum}}{${g.f[k]}}\\cdot ${g.w}\\approx ${dec(Q1)}$.`,
        },
      ];
      need(dec(Q1) !== dec(Q1 + g.w / 2) && dec(g.mean) !== dec(g.mean + g.w / 2));
      const res = tf(r, `Bảng sau thống kê thời gian (phút) đi từ nhà đến trường của một nhóm học sinh. Xét tính đúng/sai của các mệnh đề (các giá trị gần đúng được làm tròn đến hàng phần trăm).`, items, "", { table: g.table });
      res.check = () => {
        // kiểm tra Q1 bằng nội suy trên hàm tần số tích luỹ
        let c2 = 0;
        for (let i = 0; i < 5; i++) {
          if (c2 + g.f[i] >= q) return Math.abs(g.lows[i] + ((q - c2) * g.w) / g.f[i] - Q1) < 1e-9 && Q1 >= g.lows[i] && Q1 <= g.lows[i] + g.w;
          c2 += g.f[i];
        }
        return false;
      };
      return res;
    },
  },
  {
    id: "TK-DOLECHCHUAN",
    topic: "thong-ke",
    level: "VD",
    type: "sa",
    title: "Độ lệch chuẩn của mẫu ghép nhóm",
    gen(r) {
      const g = groupedData(r, [2, 3, 4], [10, 20, 30, 50]);
      const ex2 = g.f.reduce((a, fi, i) => a + fi * g.mids[i] ** 2, 0) / g.n;
      const v = ex2 - g.mean ** 2;
      const sd = Math.sqrt(v);
      need(decText(sd, 2).length <= 4);
      const sol =
        `Giá trị đại diện: ${g.mids.map((x) => `$${dec(x)}$`).join("; ")}; $n=${g.n}$.\n\n` +
        `$\\bar x=\\dfrac{1}{${g.n}}\\left(${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}\\right)\\approx ${dec(g.mean, 4)}$.\n\n` +
        `$s^2=\\dfrac{1}{n}\\sum n_i x_i^2-\\bar x^2\\approx ${dec(ex2, 4)}-${dec(g.mean, 4)}^2\\approx ${dec(v, 4)}$.\n\n` +
        `$s=\\sqrt{s^2}\\approx ${dec(sd, 2)}$.`;
      const res = sa(`Cho mẫu số liệu ghép nhóm về chiều dài (cm) của một số chiếc lá như bảng sau. Tính độ lệch chuẩn của mẫu số liệu${roundNote(2)}.`, sd, 2, sol, { table: g.table });
      res.check = () => {
        const v2 = g.f.reduce((a, fi, i) => a + fi * (g.mids[i] - g.mean) ** 2, 0) / g.n;
        return approxEq(Math.sqrt(v2), sd);
      };
      return res;
    },
  },

  // ======================= XÁC SUẤT =======================
  {
    id: "XS-DIEUKIEN",
    topic: "xac-suat",
    level: "TH",
    type: "mcq",
    title: "Xác suất có điều kiện",
    gen(r) {
      const pa = r.pick([40, 50, 60, 80]),
        t = r.pick([25, 50, 75]);
      const pab = (pa * t) / 100;
      need(Number.isInteger(pab));
      const pbChoices = [pab + 10, pab + 20, pab + 30, pab + 40].filter((pb) => pb <= 100 && pa + pb - pab <= 100 && pb !== pa);
      need(pbChoices.length > 0);
      const pb = r.pick(pbChoices);
      const P = (n: number, d: number) => ((n * 100) % d === 0 ? dec(n / d) : frac(n, d));
      const askBA = r.bool();
      const [num, den] = askBA ? [pab, pa] : [pab, pb];
      const sol = askBA
        ? `$P(B\\mid A)=\\dfrac{P(A\\cap B)}{P(A)}=\\dfrac{${dec(pab / 100)}}{${dec(pa / 100)}}=${P(pab, pa)}$.`
        : `$P(A\\mid B)=\\dfrac{P(A\\cap B)}{P(B)}=\\dfrac{${dec(pab / 100)}}{${dec(pb / 100)}}=${P(pab, pb)}$.`;
      const wrongs = askBA ? [P(pab, pb), dec((pa * pb) / 10000, 4), P(pa, 100)] : [P(pab, pa), dec((pa * pb) / 10000, 4), P(pb, 100)];
      return mcq(
        r,
        `Cho hai biến cố ${m("A")}, ${m("B")} với ${m(`P(A)=${dec(pa / 100)}`)}, ${m(`P(B)=${dec(pb / 100)}`)} và ${m(`P(A\\cap B)=${dec(pab / 100)}`)}. Giá trị của ${m(askBA ? "P(B\\mid A)" : "P(A\\mid B)")} bằng`,
        m(P(num, den)),
        wrongs.map(m),
        sol,
      );
    },
  },
  {
    id: "XS-TF-TOANPHAN",
    topic: "xac-suat",
    level: "VD",
    type: "tf",
    title: "Công thức xác suất toàn phần và Bayes (đúng/sai)",
    gen(r) {
      const al = r.pick([40, 55, 60, 70]),
        p1 = r.pick([2, 3, 4, 5]),
        p2 = r.pick([1, 2, 6]);
      need(p1 !== p2);
      const PD = (al * p1 + (100 - al) * p2) / 10000;
      const post = (al * p1) / (al * p1 + (100 - al) * p2);
      const wrongPost = post + (post < 0.85 ? 0.1 : -0.1);
      const avg = (p1 + p2) / 200;
      need(Math.abs(avg - PD) > 1e-9);
      const items: TFItem[] = [
        { t: `Xác suất để sản phẩm được chọn do máy I sản xuất là $${dec(al / 100)}$.`, f: `Xác suất để sản phẩm được chọn do máy I sản xuất là $${dec((100 - al) / 100)}$.`, why: `Máy I sản xuất $${al}\\%$ tổng số sản phẩm nên $P(A)=${dec(al / 100)}$.` },
        {
          t: `Xác suất để sản phẩm được chọn là phế phẩm bằng $${dec(PD, 4)}$.`,
          f: `Xác suất để sản phẩm được chọn là phế phẩm bằng $${dec(avg, 4)}$.`,
          why: `Gọi $A$: "sản phẩm do máy I sản xuất", $D$: "sản phẩm là phế phẩm". Theo công thức xác suất toàn phần: $P(D)=P(A)P(D\\mid A)+P(\\bar A)P(D\\mid\\bar A)=${dec(al / 100)}\\cdot ${dec(p1 / 100)}+${dec((100 - al) / 100)}\\cdot ${dec(p2 / 100)}=${dec(PD, 4)}$.`,
        },
        {
          t: `Biết sản phẩm do máy II sản xuất, xác suất nó là phế phẩm bằng $${dec(p2 / 100)}$.`,
          f: `Biết sản phẩm do máy II sản xuất, xác suất nó là phế phẩm bằng $${dec(((100 - al) * p2) / 10000, 4)}$.`,
          why: `Đây là xác suất có điều kiện $P(D\\mid\\bar A)=${dec(p2 / 100)}$ (tỉ lệ phế phẩm của máy II).`,
        },
        {
          t: `Biết sản phẩm được chọn là phế phẩm, xác suất nó do máy I sản xuất xấp xỉ $${dec(post)}$.`,
          f: `Biết sản phẩm được chọn là phế phẩm, xác suất nó do máy I sản xuất xấp xỉ $${dec(wrongPost)}$.`,
          why: `Theo công thức Bayes: $P(A\\mid D)=\\dfrac{P(A)P(D\\mid A)}{P(D)}=\\dfrac{${dec(al / 100)}\\cdot ${dec(p1 / 100)}}{${dec(PD, 4)}}\\approx ${dec(post)}$.`,
        },
      ];
      need(dec(post) !== dec(wrongPost));
      const g = tf(r, `Một nhà máy có hai máy I và II. Máy I sản xuất ${m(`${al}\\%`)} tổng số sản phẩm với tỉ lệ phế phẩm ${m(`${p1}\\%`)}; máy II sản xuất phần còn lại với tỉ lệ phế phẩm ${m(`${p2}\\%`)}. Chọn ngẫu nhiên một sản phẩm của nhà máy.`, items, "");
      g.check = () => {
        // mô phỏng tất định trên 10 000 sản phẩm
        const nI = al * 100,
          nII = (100 - al) * 100;
        const dI = (nI * p1) / 100,
          dII = (nII * p2) / 100;
        return approxEq((dI + dII) / 10000, PD) && approxEq(dI / (dI + dII), post);
      };
      return g;
    },
  },
  {
    id: "XS-BAYES-TN",
    topic: "xac-suat",
    level: "VD",
    type: "sa",
    title: "Bayes: biết đáp án hay đoán mò",
    gen(r) {
      const p = r.pick([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80]);
      const k = r.pick([4, 4, 5]);
      const post = p / (p + (100 - p) / k);
      const gk = 1 / k;
      const sol =
        `Gọi $K$: "học sinh biết đáp án", $D$: "học sinh trả lời đúng". $P(K)=${dec(p / 100)}$, $P(\\bar K)=${dec(1 - p / 100)}$, $P(D\\mid K)=1$, $P(D\\mid\\bar K)=\\dfrac{1}{${k}}=${dec(gk)}$.\n\n` +
        `$P(D)=${dec(p / 100)}\\cdot 1+${dec(1 - p / 100)}\\cdot ${dec(gk)}=${dec(p / 100 + (1 - p / 100) / k, 4)}$.\n\n` +
        `$P(K\\mid D)=\\dfrac{P(K)P(D\\mid K)}{P(D)}=\\dfrac{${dec(p / 100)}}{${dec(p / 100 + (1 - p / 100) / k, 4)}}\\approx ${dec(post)}$.`;
      const g = sa(
        `Trong một câu hỏi trắc nghiệm có ${k} phương án (chỉ 1 phương án đúng), một học sinh biết đáp án với xác suất ${m(dec(p / 100))}; nếu không biết, học sinh chọn ngẫu nhiên một phương án. Biết học sinh đã trả lời đúng, tính xác suất học sinh đó thực sự biết đáp án${roundNote(2)}.`,
        post,
        2,
        sol,
      );
      g.check = () => {
        const know = p * k,
          guessRight = 100 - p; // trên 100k lượt
        return approxEq(know / (know + guessRight), post);
      };
      return g;
    },
  },
  {
    id: "XS-TOHOP",
    topic: "xac-suat",
    level: "TH",
    type: "sa",
    title: "Xác suất cổ điển dùng tổ hợp",
    gen(r) {
      const a = r.int(3, 7),
        b = r.int(3, 7),
        k = r.pick([2, 3]);
      const total = comb(a + b, k);
      const atLeast = r.bool();
      const fav = atLeast ? total - comb(b, k) : a * comb(b, k - 1);
      const P = fav / total;
      const sol = atLeast
        ? `$n(\\Omega)=C_{${a + b}}^{${k}}=${total}$. Biến cố đối: "không có bi đỏ" có $C_{${b}}^{${k}}=${comb(b, k)}$ cách.\n\n$P=1-\\dfrac{${comb(b, k)}}{${total}}=\\dfrac{${fav}}{${total}}\\approx ${dec(P)}$.`
        : `$n(\\Omega)=C_{${a + b}}^{${k}}=${total}$. Chọn đúng 1 bi đỏ và ${k - 1} bi xanh: $C_{${a}}^{1}\\cdot C_{${b}}^{${k - 1}}=${a}\\cdot ${comb(b, k - 1)}=${fav}$ cách.\n\n$P=\\dfrac{${fav}}{${total}}\\approx ${dec(P)}$.`;
      const g = sa(
        `Một hộp có ${m(a)} viên bi đỏ và ${m(b)} viên bi xanh (các viên bi khác nhau). Lấy ngẫu nhiên đồng thời ${m(k)} viên bi. Tính xác suất để ${atLeast ? "có ít nhất 1 viên bi đỏ" : "có đúng 1 viên bi đỏ"}${roundNote(2)}.`,
        P,
        2,
        sol,
      );
      g.check = () => {
        // liệt kê trực tiếp mọi tập con
        const n = a + b;
        let cnt = 0,
          tot = 0;
        for (let mask = 0; mask < 1 << n; mask++) {
          let bits = 0,
            red = 0;
          for (let i = 0; i < n; i++)
            if (mask & (1 << i)) {
              bits++;
              if (i < a) red++;
            }
          if (bits !== k) continue;
          tot++;
          if (atLeast ? red >= 1 : red === 1) cnt++;
        }
        return tot === total && cnt === fav;
      };
      return g;
    },
  },

  // ======================= MŨ – LOGARIT =======================
  {
    id: "ML-LOGARIT",
    topic: "mu-log",
    level: "NB",
    type: "mcq",
    title: "Tính giá trị logarit",
    gen(r) {
      const k = r.int(2, 4),
        mm = r.int(1, 9);
      need(mm !== k);
      const sol = `Với $a>0,\\ a\\ne 1$: $\\log_{a^{k}} a^{m}=\\dfrac{m}{k}\\log_a a=\\dfrac{m}{k}$.\n\nVậy $\\log_{a^{${k}}} a^{${mm}}=${frac(mm, k)}$.`;
      return mcq(r, `Với ${m("a")} là số thực dương tuỳ ý khác ${m(1)}, giá trị của ${m(`\\log_{a^{${k}}}\\left(a^{${mm}}\\right)`)} bằng`, m(frac(mm, k)), [m(frac(k, mm)), m(mm * k), m(mm - k)], sol);
    },
  },
  {
    id: "ML-BPT-MU",
    topic: "mu-log",
    level: "TH",
    type: "mcq",
    title: "Bất phương trình mũ cơ bản",
    gen(r) {
      const base = r.pick([
        { t: "2", gt1: true },
        { t: "3", gt1: true },
        { t: "5", gt1: true },
        { t: "\\left(\\dfrac{1}{2}\\right)", gt1: false },
        { t: "\\left(\\dfrac{1}{3}\\right)", gt1: false },
      ]);
      const p = r.int(-3, 3),
        q = r.int(-2, 3),
        strict = r.bool();
      const c = p + q;
      const rel = strict ? ">" : "\\ge";
      const sets = {
        geC: `[${c};\\,+\\infty)`,
        gtC: `(${c};\\,+\\infty)`,
        leC: `(-\\infty;\\,${c}]`,
        ltC: `(-\\infty;\\,${c})`,
      };
      const correct = base.gt1 ? (strict ? sets.gtC : sets.geC) : strict ? sets.ltC : sets.leC;
      const wrong = Object.values(sets).filter((s) => s !== correct);
      const sol = base.gt1
        ? `Vì cơ số lớn hơn $1$ nên hàm số mũ đồng biến, bất phương trình tương đương $${shift("x", p)} ${rel} ${q}\\Leftrightarrow x ${rel} ${c}$.\n\nTập nghiệm $S=${correct}$.`
        : `Vì cơ số thuộc $(0;1)$ nên hàm số mũ nghịch biến, bất phương trình tương đương $${shift("x", p)} ${strict ? "<" : "\\le"} ${q}\\Leftrightarrow x ${strict ? "<" : "\\le"} ${c}$ (đổi chiều bất đẳng thức).\n\nTập nghiệm $S=${correct}$.`;
      return mcq(r, `Tập nghiệm của bất phương trình ${m(`${base.t}^{${shift("x", p)}} ${rel} ${base.t}^{${q}}`)} là`, m(correct), wrong.map(m), sol);
    },
  },
  {
    id: "ML-DAOHAM-LOG",
    topic: "mu-log",
    level: "NB",
    type: "mcq",
    title: "Đạo hàm hàm logarit",
    gen(r) {
      const b = r.pick([2, 3, 5, 7]);
      const sol = `Công thức: $(\\log_a x)'=\\dfrac{1}{x\\ln a}$ với $x>0$.\n\nVậy $y'=\\dfrac{1}{x\\ln ${b}}$.`;
      return mcq(r, `Đạo hàm của hàm số ${m(`y=\\log_{${b}} x`)} trên khoảng ${m("(0;\\,+\\infty)")} là`, m(`y'=\\dfrac{1}{x\\ln ${b}}`), [m(`y'=\\dfrac{\\ln ${b}}{x}`), m(`y'=\\dfrac{1}{x}`), m(`y'=x\\ln ${b}`)], sol);
    },
  },
  {
    id: "ML-LAIKEP",
    topic: "mu-log",
    level: "VD",
    type: "sa",
    title: "Lãi kép – số năm tối thiểu",
    gen(r) {
      const rate = r.pick([5, 6, 6.5, 7, 7.5, 8]);
      const k = r.pick([1.5, 2]);
      const A = r.pick([100, 200, 500]);
      const q = 1 + rate / 100;
      const n = Math.ceil(Math.log(k) / Math.log(q));
      need(Math.pow(q, n) >= k && Math.pow(q, n - 1) < k);
      const sol =
        `Sau $n$ năm số tiền là $T_n=${A}\\cdot(1+${dec(rate / 100, 3)})^n$ (triệu đồng).\n\n` +
        `$T_n\\ge ${dec(A * k)}\\Leftrightarrow ${dec(q, 3)}^n\\ge ${dec(k)}\\Leftrightarrow n\\ge \\log_{${dec(q, 3)}} ${dec(k)}\\approx ${dec(Math.log(k) / Math.log(q), 3)}$.\n\n` +
        `Vì $n$ nguyên dương nên $n_{\\min}=${n}$ (kiểm tra: $${dec(q, 3)}^{${n - 1}}\\approx ${dec(Math.pow(q, n - 1), 3)}<${dec(k)}$, $${dec(q, 3)}^{${n}}\\approx ${dec(Math.pow(q, n), 3)}\\ge ${dec(k)}$).`;
      return sa(
        `Bác An gửi ${m(A)} triệu đồng vào ngân hàng với lãi suất ${m(`${dec(rate, 1)}\\%`)}/năm theo hình thức lãi kép (tiền lãi mỗi năm được nhập vào vốn). Hỏi sau ít nhất bao nhiêu năm bác An nhận được số tiền (cả vốn lẫn lãi) không ít hơn ${m(dec(A * k))} triệu đồng? (Giả sử lãi suất không đổi và bác không rút tiền.)`,
        n,
        0,
        sol,
      );
    },
  },

  // ======================= HÌNH HỌC KHÔNG GIAN =======================
  {
    id: "HK-THETICH-CHOP",
    topic: "hhkg",
    level: "TH",
    type: "mcq",
    title: "Thể tích khối chóp",
    gen(r) {
      const k = r.int(1, 3),
        mm = r.int(1, 3);
      const km = k * mm;
      const AD = mm === 1 ? "a" : `${mm}a`,
        SA = k === 1 ? "a" : `${k}a`;
      const base = mm === 1 ? "hình vuông cạnh $a$" : `hình chữ nhật với $AB=a$, $AD=${AD}$`;
      const sol = `Diện tích đáy $S_{ABCD}=AB\\cdot AD=a\\cdot ${AD}=${frac(mm, 1, "a^2")}$. Vì $SA\\perp(ABCD)$ nên chiều cao là $SA=${SA}$.\n\n$V=\\dfrac13 S_{ABCD}\\cdot SA=\\dfrac13\\cdot ${frac(mm, 1, "a^2")}\\cdot ${SA}=${frac(km, 3, "a^3")}$.`;
      return mcq(
        r,
        `Cho hình chóp ${m("S.ABCD")} có đáy ${base}, ${m("SA")} vuông góc với mặt phẳng đáy và ${m(`SA=${SA}`)}. Thể tích khối chóp ${m("S.ABCD")} bằng`,
        m(frac(km, 3, "a^3")),
        [m(frac(km, 1, "a^3")), m(frac(km, 6, "a^3")), m(frac(km, 2, "a^3"))],
        sol,
        { figure: pyramidSVG({ labels: { SA, AB: "a", AD } }) },
      );
    },
  },
  {
    id: "HK-GOC-LAPPHUONG",
    topic: "hhkg",
    level: "TH",
    type: "mcq",
    title: "Góc giữa hai đường thẳng trong hình lập phương",
    gen(r) {
      const cases = [
        { l1: "AC", l2: "A'D'", ans: 45, why: "$A'D'\\parallel AD$ nên $(AC,A'D')=(AC,AD)=\\widehat{CAD}=45^\\circ$ (đường chéo hình vuông tạo với cạnh góc $45^\\circ$)." },
        { l1: "AB'", l2: "CD'", ans: 90, why: "$CD'\\parallel BA'$ nên $(AB',CD')=(AB',BA')=90^\\circ$ vì hai đường chéo của hình vuông $ABB'A'$ vuông góc." },
        { l1: "AB'", l2: "BC'", ans: 60, why: "$BC'\\parallel AD'$ nên $(AB',BC')=(AB',AD')=\\widehat{B'AD'}=60^\\circ$ vì tam giác $AB'D'$ đều (ba cạnh là đường chéo của ba hình vuông bằng nhau)." },
        { l1: "A'C'", l2: "BD", ans: 90, why: "$A'C'\\parallel AC$ nên $(A'C',BD)=(AC,BD)=90^\\circ$ (hai đường chéo của hình vuông $ABCD$)." },
        { l1: "AC", l2: "CD'", ans: 60, why: "Tam giác $ACD'$ có $AC=CD'=AD'$ (đường chéo các mặt) nên là tam giác đều, do đó $(AC,CD')=\\widehat{ACD'}=60^\\circ$." },
      ];
      const c = r.pick(cases);
      const all = [30, 45, 60, 90];
      return mcq(
        r,
        `Cho hình lập phương ${m("ABCD.A'B'C'D'")} (hình vẽ). Góc giữa hai đường thẳng ${m(c.l1)} và ${m(c.l2)} bằng`,
        m(`${c.ans}^\\circ`),
        all.filter((x) => x !== c.ans).map((x) => m(`${x}^\\circ`)),
        c.why,
        { figure: cubeSVG() },
      );
    },
  },
  {
    id: "HK-KHOANGCACH",
    topic: "hhkg",
    level: "VD",
    type: "sa",
    title: "Khoảng cách từ điểm đến mặt phẳng trong hình chóp",
    gen(r) {
      const a = r.int(1, 6),
        h = r.int(1, 6);
      need(a !== h || r.bool());
      const d = (a * h) / Math.sqrt(a * a + h * h);
      const sol =
        `Vì $BC\\perp AB$ và $BC\\perp SA$ nên $BC\\perp(SAB)$. Kẻ $AH\\perp SB$ tại $H$, khi đó $AH\\perp BC$, suy ra $AH\\perp(SBC)$, tức $d\\big(A,(SBC)\\big)=AH$.\n\n` +
        `Trong tam giác $SAB$ vuông tại $A$: $\\dfrac{1}{AH^2}=\\dfrac{1}{SA^2}+\\dfrac{1}{AB^2}=\\dfrac1{${h * h}}+\\dfrac1{${a * a}}$, nên $AH=\\dfrac{${a}\\cdot ${h}}{\\sqrt{${a * a}+${h * h}}}\\approx ${dec(d)}$ (cm).`;
      const g = sa(
        `Cho hình chóp ${m("S.ABCD")} có đáy là hình vuông cạnh ${m(`${a}`)} cm, ${m("SA")} vuông góc với đáy và ${m(`SA=${h}`)} cm. Tính khoảng cách từ ${m("A")} đến mặt phẳng ${m("(SBC)")} (đơn vị cm)${roundNote(2)}.`,
        d,
        2,
        sol,
        { figure: pyramidSVG({ labels: { SA: `${h}`, AB: `${a}` } }), solutionFigure: pyramidSVG({ foot: true, highlight: "SB" }) },
      );
      g.check = () => {
        // toạ độ: A(0,0,0) B(a,0,0) C(a,a,0) S(0,0,h); mặt (SBC): h x + a z - a h = 0
        const n = [h, 0, a];
        return approxEq(Math.abs(-a * h) / Math.hypot(...n), d) && Math.abs(dot(n, [a, 0, 0]) - a * h) < 1e-9 && Math.abs(dot(n, [a, a, 0]) - a * h) < 1e-9 && Math.abs(dot(n, [0, 0, h]) - a * h) < 1e-9;
      };
      return g;
    },
  },
  {
    id: "HK-GOC-SC",
    topic: "hhkg",
    level: "VD",
    type: "sa",
    title: "Góc giữa đường thẳng và mặt phẳng",
    gen(r) {
      const a = r.int(1, 5),
        h = r.int(1, 8);
      const ang = (Math.atan(h / (a * Math.SQRT2)) * 180) / Math.PI;
      need(Math.abs(ang - Math.round(ang) - 0.5) > 0.02 && Math.abs(ang - Math.round(ang) + 0.5) > 0.02);
      const sol =
        `Vì $SA\\perp(ABCD)$ nên $AC$ là hình chiếu của $SC$ trên mặt đáy, do đó góc giữa $SC$ và đáy là $\\widehat{SCA}$.\n\n` +
        `$AC=${a === 1 ? "" : a}\\sqrt2$, $\\tan\\widehat{SCA}=\\dfrac{SA}{AC}=\\dfrac{${h}}{${a === 1 ? "" : a}\\sqrt2}\\approx ${dec(h / (a * Math.SQRT2), 4)}$, suy ra $\\widehat{SCA}\\approx ${dec(ang, 2)}^\\circ\\approx ${Math.round(ang)}^\\circ$.`;
      const g = sa(
        `Cho hình chóp ${m("S.ABCD")} có đáy là hình vuông cạnh ${m(a)}, ${m("SA")} vuông góc với đáy và ${m(`SA=${h}`)}. Tính góc giữa đường thẳng ${m("SC")} và mặt phẳng đáy (đơn vị độ, làm tròn đến hàng đơn vị).`,
        ang,
        0,
        sol,
        { figure: pyramidSVG({ showAC: true, highlight: "SC", labels: { SA: `${h}`, AB: `${a}` } }) },
      );
      g.check = () => {
        const SC = [a, a, -h];
        const sinv = h / Math.hypot(...SC);
        return Math.abs((Math.asin(sinv) * 180) / Math.PI - ang) < 1e-9;
      };
      return g;
    },
  },

  // ======================= LƯỢNG GIÁC – DÃY SỐ =======================
  {
    id: "LG-PTLG",
    topic: "lg-day-so",
    level: "NB",
    type: "mcq",
    title: "Phương trình lượng giác cơ bản",
    gen(r) {
      const P = (n: number, d: number) => (d === 1 ? (n === 1 ? "\\pi" : `${n}\\pi`) : `\\dfrac{${n === 1 ? "" : n}\\pi}{${d}}`);
      const two = (a: string, b: string, per: string) => `x=${a}+${per},\\ x=${b}+${per}`;
      const pm = (a: string, per: string) => `x=\\pm${a}+${per}`;
      const one = (a: string, per: string) => `x=${a}+${per}`;
      const K2 = "k2\\pi",
        K = "k\\pi";
      const cases = [
        { eq: "2\\sin x-1=0", c: two(P(1, 6), P(5, 6), K2), w: [pm(P(1, 6), K2), two(P(1, 3), P(2, 3), K2), one(P(1, 6), K)], why: `$\\sin x=\\dfrac12=\\sin\\dfrac{\\pi}{6}\\Leftrightarrow x=\\dfrac{\\pi}{6}+k2\\pi$ hoặc $x=\\pi-\\dfrac{\\pi}{6}+k2\\pi=\\dfrac{5\\pi}{6}+k2\\pi$.` },
        { eq: "2\\cos x-1=0", c: pm(P(1, 3), K2), w: [pm(P(1, 6), K2), one(P(1, 3), K), two(P(1, 3), P(2, 3), K2)], why: `$\\cos x=\\dfrac12=\\cos\\dfrac{\\pi}{3}\\Leftrightarrow x=\\pm\\dfrac{\\pi}{3}+k2\\pi$.` },
        { eq: "2\\cos x-\\sqrt2=0", c: pm(P(1, 4), K2), w: [two(P(1, 4), P(3, 4), K2), pm(P(1, 4), K), one(P(1, 4), K)], why: `$\\cos x=\\dfrac{\\sqrt2}{2}=\\cos\\dfrac{\\pi}{4}\\Leftrightarrow x=\\pm\\dfrac{\\pi}{4}+k2\\pi$.` },
        { eq: "\\tan x-1=0", c: one(P(1, 4), K), w: [one(P(1, 4), K2), pm(P(1, 4), K), one(`-${P(1, 4)}`, K)], why: `$\\tan x=1=\\tan\\dfrac{\\pi}{4}\\Leftrightarrow x=\\dfrac{\\pi}{4}+k\\pi$ (hàm $\\tan$ tuần hoàn chu kỳ $\\pi$).` },
        { eq: "\\tan x=\\sqrt3", c: one(P(1, 3), K), w: [one(P(1, 6), K), one(P(1, 3), K2), pm(P(1, 3), K)], why: `$\\tan x=\\sqrt3=\\tan\\dfrac{\\pi}{3}\\Leftrightarrow x=\\dfrac{\\pi}{3}+k\\pi$.` },
        { eq: "2\\sin x-\\sqrt3=0", c: two(P(1, 3), P(2, 3), K2), w: [pm(P(1, 3), K2), two(P(1, 6), P(5, 6), K2), one(P(1, 3), K)], why: `$\\sin x=\\dfrac{\\sqrt3}{2}=\\sin\\dfrac{\\pi}{3}\\Leftrightarrow x=\\dfrac{\\pi}{3}+k2\\pi$ hoặc $x=\\dfrac{2\\pi}{3}+k2\\pi$.` },
      ];
      const c = r.pick(cases);
      return mcq(r, `Nghiệm của phương trình ${m(c.eq)} là ${m("(k\\in\\mathbb{Z})")}`, m(c.c), c.w.map(m), c.why);
    },
  },
  {
    id: "DS-CSC",
    topic: "lg-day-so",
    level: "NB",
    type: "mcq",
    title: "Số hạng tổng quát cấp số cộng",
    gen(r) {
      const u1 = r.int(-5, 9),
        d = r.intNZ(-4, 5),
        n = r.int(5, 20);
      const un = u1 + (n - 1) * d;
      const sol = `Cấp số cộng có $u_n=u_1+(n-1)d$. Do đó $u_{${n}}=${u1}+${n - 1}\\cdot(${d})=${un}$.`;
      return mcq(r, `Cho cấp số cộng ${m("(u_n)")} có ${m(`u_1=${u1}`)} và công sai ${m(`d=${d}`)}. Giá trị của ${m(`u_{${n}}`)} bằng`, m(un), [m(u1 + n * d), m(u1 + (n + 1) * d), m(u1 + (n - 2) * d)], sol);
    },
  },
  {
    id: "DS-CSN",
    topic: "lg-day-so",
    level: "NB",
    type: "mcq",
    title: "Số hạng tổng quát cấp số nhân",
    gen(r) {
      const u1 = r.pick([1, 2, 3, -1, -2]),
        q = r.pick([2, 3, -2, -3]),
        n = r.int(4, 7);
      const un = u1 * q ** (n - 1);
      const sol = `Cấp số nhân có $u_n=u_1\\cdot q^{n-1}$. Do đó $u_{${n}}=${u1}\\cdot(${q})^{${n - 1}}=${un}$.`;
      return mcq(r, `Cho cấp số nhân ${m("(u_n)")} có ${m(`u_1=${u1}`)} và công bội ${m(`q=${q}`)}. Giá trị của ${m(`u_{${n}}`)} bằng`, m(un), [m(u1 * q ** n), m(u1 * q ** (n - 2)), m(u1 * q * (n - 1))], sol);
    },
  },
  {
    id: "DS-TONG-CSC",
    topic: "lg-day-so",
    level: "VD",
    type: "sa",
    title: "Tổng cấp số cộng (thực tế)",
    gen(r) {
      const u1 = r.int(10, 20),
        d = r.int(1, 4),
        n = r.int(10, 25);
      const S = (n * (2 * u1 + (n - 1) * d)) / 2;
      const sol = `Số ghế các hàng lập thành cấp số cộng với $u_1=${u1}$, $d=${d}$. Tổng số ghế của $${n}$ hàng:\n\n$$S_{${n}}=\\dfrac{n\\left[2u_1+(n-1)d\\right]}{2}=\\dfrac{${n}\\cdot\\left(2\\cdot ${u1}+${n - 1}\\cdot ${d}\\right)}{2}=${S}.$$`;
      const g = sa(
        `Một hội trường có ${m(n)} hàng ghế. Hàng thứ nhất có ${m(u1)} ghế, mỗi hàng sau nhiều hơn hàng liền trước ${m(d)} ghế. Hỏi hội trường có tất cả bao nhiêu ghế?`,
        S,
        0,
        sol,
      );
      g.check = () => {
        let s = 0;
        for (let i = 0; i < n; i++) s += u1 + i * d;
        return s === S;
      };
      return g;
    },
  },

  // ======================= VẬN DỤNG – VẬN DỤNG CAO (bổ sung) =======================
  {
    id: "DH-SO-NGHIEM-M",
    topic: "dao-ham",
    level: "VD",
    type: "sa",
    title: "Số giá trị m để phương trình có 3 nghiệm phân biệt",
    gen(r) {
      const a = r.pick([1, 2]),
        b = r.int(-5, 5);
      const lo = b - 2 * a ** 3,
        hi = b + 2 * a ** 3;
      const count = hi - lo - 1;
      const f = (x: number) => x ** 3 - 3 * a * a * x + b;
      const fs = poly([
        [1, "x^3"],
        [-3 * a * a, "x"],
        [b, ""],
      ]);
      const sol =
        `Số nghiệm của phương trình $${fs}=m$ là số giao điểm của đồ thị $y=${fs}$ với đường thẳng $y=m$.\n\n` +
        `$y'=3x^2-${3 * a * a}=0\\Leftrightarrow x=\\pm${a}$; $y_{\\text{CĐ}}=y(-${a})=${f(-a)}$, $y_{\\text{CT}}=y(${a})=${f(a)}$.\n\n` +
        `Phương trình có 3 nghiệm phân biệt $\\Leftrightarrow y_{\\text{CT}}<m<y_{\\text{CĐ}}\\Leftrightarrow ${lo}<m<${hi}$. Các giá trị nguyên: $m\\in\\{${lo + 1};\\dots;${hi - 1}\\}$, có $${count}$ giá trị.`;
      const g = sa(`Có bao nhiêu giá trị nguyên của tham số ${m("m")} để phương trình ${m(`${fs}=m`)} có ba nghiệm thực phân biệt?`, count, 0, sol);
      g.check = () => {
        let c = 0;
        for (let mm = lo - 3; mm <= hi + 3; mm++) {
          // đếm nghiệm bằng đổi dấu trên lưới dày (bỏ qua nghiệm kép)
          let roots = 0,
            last = Math.sign(f(-10) - mm);
          for (let i = 1; i <= 10000; i++) {
            const sg = Math.sign(f(-10 + i * 0.002) - mm);
            if (sg !== 0 && last !== 0 && sg !== last) roots++;
            if (sg !== 0) last = sg;
          }
          if (roots === 3) c++;
        }
        return c === count;
      };
      return g;
    },
  },
  {
    id: "OXYZ-MIN-TONG-BP",
    topic: "oxyz",
    level: "VDC",
    type: "sa",
    title: "Cực trị MA² + MB² với M thuộc mặt phẳng",
    gen(r) {
      const base = r.pick([
        [1, 2, 2],
        [2, 1, 2],
        [2, 2, 1],
        [1, -2, 2],
      ]);
      const n = base.map((x) => (r.bool() ? x : -x));
      const d = r.int(-6, 6);
      const A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)],
        B = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
      need(dot(sub(A, B), sub(A, B)) > 0);
      const I = A.map((x, i) => (x + B[i]) / 2);
      const dist = (dot(n, I) + d) / 3; // |n| = 3
      const AB2 = dot(sub(A, B), sub(A, B));
      const val = 2 * dist * dist + AB2 / 2;
      const dd = val >= 100 ? 0 : 1;
      need(decText(val, dd).length <= 4);
      const t = (dot(n, I) + d) / 9;
      const H = I.map((x, i) => x - t * n[i]);
      const sol =
        `Gọi $I$ là trung điểm $AB$: $I\\left(${I.map((x) => dec(x)).join(";\\,")}\\right)$. Với mọi điểm $M$: $MA^2+MB^2=2MI^2+\\dfrac{AB^2}{2}$ (công thức đường trung tuyến).\n\n` +
        `Do đó $MA^2+MB^2$ nhỏ nhất khi $MI$ nhỏ nhất, tức $M$ là hình chiếu vuông góc $H$ của $I$ trên $(P)$, khi đó $MI=d\\big(I,(P)\\big)=\\dfrac{|${dec(dot(n, I) + d)}|}{3}$.\n\n` +
        `$AB^2=${AB2}$, nên $\\min(MA^2+MB^2)=2\\cdot\\left(\\dfrac{${dec(Math.abs(dot(n, I) + d))}}{3}\\right)^2+\\dfrac{${AB2}}{2}\\approx ${dec(val, dd)}$.`;
      const res = sa(
        `Trong không gian ${m("Oxyz")}, cho hai điểm ${m(`A${pt3(A)}`)}, ${m(`B${pt3(B)}`)} và mặt phẳng ${m(`(P):\\ ${plane(n[0], n[1], n[2], d)}`)}. Điểm ${m("M")} thay đổi trên ${m("(P)")}. Tìm giá trị nhỏ nhất của ${m("MA^2+MB^2")}${roundNote(dd)}.`,
        val,
        dd,
        sol,
      );
      res.check = () => {
        const F = (P: number[]) => dot(sub(P, A), sub(P, A)) + dot(sub(P, B), sub(P, B));
        if (Math.abs(dot(n, H) + d) > 1e-9 || Math.abs(F(H) - val) > 1e-9) return false;
        // so sánh với nhiều điểm khác trên (P)
        const u = cross(n, [1, 0, 0]).some((x) => x !== 0) ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]);
        const v = cross(n, u);
        for (let i = -20; i <= 20; i++)
          for (let j = -20; j <= 20; j++) {
            const P = H.map((x, k) => x + (i * u[k] + j * v[k]) / 10);
            if (F(P) < val - 1e-9) return false;
          }
        return true;
      };
      return res;
    },
  },
  {
    id: "XS-CHUYEN-BI",
    topic: "xac-suat",
    level: "VDC",
    type: "sa",
    title: "Bayes hai giai đoạn: chuyển bi giữa hai hộp",
    gen(r) {
      const a1 = r.int(2, 6),
        b1 = r.int(2, 6),
        a2 = r.int(1, 5),
        b2 = r.int(2, 6);
      const n1 = a1 + b1,
        n2 = a2 + b2;
      const num = a1 * (a2 + 1),
        den = a1 * (a2 + 1) + b1 * a2;
      const P = num / den;
      const sol =
        `Gọi $A$: "bi chuyển từ hộp I sang là bi đỏ", $D$: "bi lấy ra từ hộp II là bi đỏ". $P(A)=\\dfrac{${a1}}{${n1}}$, $P(\\bar A)=\\dfrac{${b1}}{${n1}}$.\n\n` +
        `Sau khi chuyển, hộp II có $${n2 + 1}$ bi: $P(D\\mid A)=\\dfrac{${a2 + 1}}{${n2 + 1}}$, $P(D\\mid\\bar A)=\\dfrac{${a2}}{${n2 + 1}}$.\n\n` +
        `$P(D)=\\dfrac{${a1}}{${n1}}\\cdot\\dfrac{${a2 + 1}}{${n2 + 1}}+\\dfrac{${b1}}{${n1}}\\cdot\\dfrac{${a2}}{${n2 + 1}}=\\dfrac{${den}}{${n1 * (n2 + 1)}}$.\n\n` +
        `Theo công thức Bayes: $P(A\\mid D)=\\dfrac{P(A)P(D\\mid A)}{P(D)}=\\dfrac{${num}}{${den}}\\approx ${dec(P)}$.`;
      const g = sa(
        `Hộp I có ${m(a1)} bi đỏ và ${m(b1)} bi xanh; hộp II có ${m(a2)} bi đỏ và ${m(b2)} bi xanh. Lấy ngẫu nhiên 1 viên bi từ hộp I bỏ vào hộp II, sau đó lấy ngẫu nhiên 1 viên bi từ hộp II. Biết viên bi lấy ra từ hộp II là bi đỏ, tính xác suất viên bi đã chuyển từ hộp I sang là bi đỏ${roundNote(2)}.`,
        P,
        2,
        sol,
      );
      g.check = () => {
        // liệt kê đồng khả năng: (bi chuyển, bi rút) với trọng số đều trên n1*(n2+1) cặp
        let redRed = 0,
          red = 0;
        for (let i = 0; i < n1; i++) {
          const tRed = i < a1;
          const reds2 = a2 + (tRed ? 1 : 0);
          for (let j = 0; j < n2 + 1; j++)
            if (j < reds2) {
              red++;
              if (tRed) redRed++;
            }
        }
        return approxEq(redRed / red, P);
      };
      return g;
    },
  },
  {
    id: "DH-NON-NOI-TIEP",
    topic: "dao-ham",
    level: "VDC",
    type: "sa",
    title: "Thể tích lớn nhất của khối nón nội tiếp mặt cầu",
    gen(r) {
      const R = r.pick([1, 1.5, 2, 2.5, 3, 4]);
      const V = (32 * Math.PI * R ** 3) / 81;
      const dd = V < 10 ? 2 : V < 100 ? 1 : 0;
      need(decText(V, dd).length <= 4);
      const Rs = dec(R);
      const sol =
        `Gọi $h$ là chiều cao, $r$ là bán kính đáy của khối nón $(0<h<${dec(2 * R)})$. Vì đỉnh và đường tròn đáy nằm trên mặt cầu nên $r^2=h(2R-h)=h(${dec(2 * R)}-h)$.\n\n` +
        `$V(h)=\\dfrac{\\pi}{3}r^2h=\\dfrac{\\pi}{3}\\left(${dec(2 * R)}h^2-h^3\\right)$, $V'(h)=\\dfrac{\\pi}{3}\\left(${dec(4 * R)}h-3h^2\\right)=0\\Leftrightarrow h=\\dfrac{4R}{3}=${dec((4 * R) / 3, 3)}$.\n\n` +
        `$V'$ đổi dấu từ $+$ sang $-$ qua $h=\\dfrac{4R}{3}$ nên $V_{\\max}=\\dfrac{32\\pi R^3}{81}=\\dfrac{32\\pi\\cdot ${Rs}^3}{81}\\approx ${dec(V, dd)}$ (dm³).`;
      const g = sa(
        `Một khối nón có đỉnh và đường tròn đáy nằm trên mặt cầu bán kính ${m(`R=${Rs}`)} dm. Tính thể tích lớn nhất của khối nón đó (đơn vị dm³)${roundNote(dd)}.`,
        V,
        dd,
        sol,
      );
      g.check = () => {
        let mx = 0;
        for (let i = 1; i < 20000; i++) {
          const h = (2 * R * i) / 20000;
          mx = Math.max(mx, (Math.PI / 3) * h * (2 * R - h) * h);
        }
        return Math.abs(mx - V) < 1e-4 * V;
      };
      return g;
    },
  },
];

function linePath(k: number): string {
  // vẽ thêm đường thẳng y = kx lên đồ thị y = x^2 (cùng hệ toạ độ của graphSVG)
  const xmin = -1.5,
    xmax = k + 1,
    ymin = -1.5,
    ymax = k * k + 2;
  const W = 340,
    H = 280,
    pad = 22;
  const sx = (x: number) => pad + ((x - xmin) / (xmax - xmin)) * (W - 2 * pad);
  const sy = (y: number) => H - pad - ((y - ymin) / (ymax - ymin)) * (H - 2 * pad);
  const x1 = Math.max(xmin, ymin / k),
    x2 = Math.min(xmax, ymax / k);
  return `<line x1="${sx(x1)}" y1="${sy(k * x1)}" x2="${sx(x2)}" y2="${sy(k * x2)}" stroke="#e0435a" stroke-width="2"/><text x="${sx(x2) - 4}" y="${sy(k * x2) + 16}" font-size="13" text-anchor="end" fill="#e0435a" font-style="italic">y = ${k}x</text></svg>`;
}

export const TEMPLATE_MAP: Record<string, Template> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
