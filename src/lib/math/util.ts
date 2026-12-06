// Bộ sinh số ngẫu nhiên có hạt giống (tái lập được) và các hàm định dạng LaTeX

export interface Rng {
  next(): number; // [0,1)
  int(a: number, b: number): number; // số nguyên trong [a,b]
  intNZ(a: number, b: number): number; // khác 0
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
  bool(): boolean;
}

export function makeRng(seed: number): Rng {
  let s = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  return {
    next,
    int,
    intNZ(a, b) {
      let v = 0;
      for (let i = 0; i < 100 && v === 0; i++) v = int(a, b);
      return v === 0 ? 1 : v;
    },
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle<T>(arr: readonly T[]) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    bool: () => next() < 0.5,
  };
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

/** Phân số tối giản dạng LaTeX, có thể kèm hậu tố (ví dụ \pi, a^3) */
export function frac(n: number, d: number, suffix = ""): string {
  if (d === 0) throw new Error("Mẫu số bằng 0");
  if (n === 0) return "0";
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  n /= g;
  d /= g;
  const sign = n < 0 ? "-" : "";
  const an = Math.abs(n);
  const top = suffix ? (an === 1 ? suffix : `${an}${suffix}`) : `${an}`;
  if (d === 1) return sign + top;
  return `${sign}\\dfrac{${top}}{${d}}`;
}

/** Số thập phân theo kiểu Việt Nam (dấu phẩy) trong LaTeX */
export function dec(x: number, digits = 2): string {
  const r = round(x, digits);
  let s = r.toFixed(digits);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  if (s === "-0") s = "0";
  return s.replace(".", "{,}");
}

/** Số thập phân dạng văn bản thường (dấu phẩy) */
export function decText(x: number, digits = 2): string {
  return dec(x, digits).replace("{,}", ",");
}

export function round(x: number, digits = 0): number {
  const p = Math.pow(10, digits);
  return Math.round((x + Number.EPSILON * Math.sign(x)) * p) / p;
}

/** Hệ số đứng trước biến: 1 -> "", -1 -> "-" */
function coef(c: number, first: boolean, body: string): string {
  const sign = c < 0 ? "-" : first ? "" : "+";
  const a = Math.abs(c);
  const num = body && a === 1 ? "" : `${a}`;
  return first ? `${sign}${num}${body}` : ` ${sign} ${num}${body}`;
}

/** Đa thức từ danh sách [hệ số, phần biến]. Ví dụ [[1,"x^3"],[-3,"x"],[2,""]] -> x^3 - 3x + 2 */
export function poly(terms: [number, string][]): string {
  let out = "";
  for (const [c, body] of terms) {
    if (c === 0) continue;
    out += coef(c, out === "", body);
  }
  return out || "0";
}

/** (x - a) / (x + a) / x */
export function shift(v: string, a: number): string {
  if (a === 0) return v;
  return a > 0 ? `${v} - ${a}` : `${v} + ${-a}`;
}

/** Số có dấu đứng sau phép toán: 3 -> "+ 3", -3 -> "- 3" */
export function signed(n: number): string {
  return n < 0 ? `- ${-n}` : `+ ${n}`;
}

export function pt3(p: number[]): string {
  return `(${p.join("; ")})`;
}

/** Phương trình mặt phẳng ax+by+cz+d=0 */
export function plane(a: number, b: number, c: number, d: number): string {
  return `${poly([
    [a, "x"],
    [b, "y"],
    [c, "z"],
    [d, ""],
  ])} = 0`;
}

/** Rút gọn căn: sqrt(n) = k*sqrt(m) */
export function sqrtParts(n: number): [number, number] {
  let k = 1;
  let m = n;
  for (let i = Math.floor(Math.sqrt(n)); i > 1; i--) {
    if (m % (i * i) === 0) {
      k *= i;
      m /= i * i;
      break;
    }
  }
  return [k, m];
}

export function sqrtTex(n: number): string {
  if (n === 0) return "0";
  const [k, m] = sqrtParts(n);
  if (m === 1) return `${k}`;
  return k === 1 ? `\\sqrt{${m}}` : `${k}\\sqrt{${m}}`;
}

/** k*sqrt(n)/d dạng tối giản */
export function sqrtFrac(n: number, d: number): string {
  const [k, m] = sqrtParts(n);
  const g = gcd(k, d);
  const kk = k / g;
  const dd = d / g;
  const top = m === 1 ? `${kk}` : kk === 1 ? `\\sqrt{${m}}` : `${kk}\\sqrt{${m}}`;
  return dd === 1 ? top : `\\dfrac{${top}}{${dd}}`;
}

export function dot(u: number[], v: number[]): number {
  return u.reduce((s, x, i) => s + x * v[i], 0);
}
export function cross(u: number[], v: number[]): number[] {
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}
export function sub(u: number[], v: number[]): number[] {
  return u.map((x, i) => x - v[i]);
}
export function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Tích phân số bằng Simpson, dùng để kiểm chứng đáp án */
export function simpson(f: (x: number) => number, a: number, b: number, n = 2000): number {
  if (n % 2) n++;
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

export function approxEq(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
}
