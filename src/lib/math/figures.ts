// Sinh hình vẽ SVG chính xác theo dữ liệu bài toán (đồ thị, bảng biến thiên, hình không gian)

const BLUE = "#3563f2";
const RED = "#e0435a";

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export interface GraphPoint {
  x: number;
  y: number;
  label?: string;
  guides?: boolean;
}

export function graphSVG(
  f: (x: number) => number,
  o: { xmin: number; xmax: number; ymin: number; ymax: number; points?: GraphPoint[]; caption?: string; fname?: string },
): string {
  const W = 340,
    H = 280,
    pad = 22;
  const sx = (x: number) => pad + ((x - o.xmin) / (o.xmax - o.xmin)) * (W - 2 * pad);
  const sy = (y: number) => H - pad - ((y - o.ymin) / (o.ymax - o.ymin)) * (H - 2 * pad);
  const parts: string[] = [];
  // lưới
  for (let x = Math.ceil(o.xmin); x <= Math.floor(o.xmax); x++) {
    parts.push(`<line x1="${sx(x)}" y1="${pad}" x2="${sx(x)}" y2="${H - pad}" stroke="currentColor" stroke-opacity="0.08"/>`);
  }
  for (let y = Math.ceil(o.ymin); y <= Math.floor(o.ymax); y++) {
    parts.push(`<line x1="${pad}" y1="${sy(y)}" x2="${W - pad}" y2="${sy(y)}" stroke="currentColor" stroke-opacity="0.08"/>`);
  }
  // trục
  const ox = sx(0),
    oy = sy(0);
  parts.push(`<line x1="${pad - 8}" y1="${oy}" x2="${W - pad + 10}" y2="${oy}" stroke="currentColor" stroke-width="1.2" marker-end="url(#arr)"/>`);
  parts.push(`<line x1="${ox}" y1="${H - pad + 8}" x2="${ox}" y2="${pad - 10}" stroke="currentColor" stroke-width="1.2" marker-end="url(#arr)"/>`);
  parts.push(`<text x="${W - pad + 6}" y="${oy + 16}" font-size="13" font-style="italic" fill="currentColor">x</text>`);
  parts.push(`<text x="${ox + 6}" y="${pad - 6}" font-size="13" font-style="italic" fill="currentColor">y</text>`);
  parts.push(`<text x="${ox - 12}" y="${oy + 14}" font-size="12" font-style="italic" fill="currentColor">O</text>`);
  // đường cong
  const N = 500;
  let d = "";
  let pen = false;
  for (let i = 0; i <= N; i++) {
    const x = o.xmin + ((o.xmax - o.xmin) * i) / N;
    const y = f(x);
    if (!isFinite(y) || y < o.ymin - 1 || y > o.ymax + 1) {
      pen = false;
      continue;
    }
    const cy = Math.min(Math.max(sy(y), pad - 12), H - pad + 12);
    d += `${pen ? "L" : "M"}${sx(x).toFixed(1)},${cy.toFixed(1)}`;
    pen = true;
  }
  parts.push(`<clipPath id="clip"><rect x="${pad - 4}" y="${pad - 6}" width="${W - 2 * pad + 8}" height="${H - 2 * pad + 12}"/></clipPath>`);
  parts.push(`<path d="${d}" fill="none" stroke="${BLUE}" stroke-width="2.2" clip-path="url(#clip)"/>`);
  // điểm đặc biệt
  for (const p of o.points || []) {
    const px = sx(p.x),
      py = sy(p.y);
    if (p.guides !== false) {
      parts.push(`<line x1="${px}" y1="${py}" x2="${px}" y2="${oy}" stroke="currentColor" stroke-dasharray="3 3" stroke-opacity="0.7"/>`);
      parts.push(`<line x1="${px}" y1="${py}" x2="${ox}" y2="${py}" stroke="currentColor" stroke-dasharray="3 3" stroke-opacity="0.7"/>`);
      if (p.x !== 0)
        parts.push(`<text x="${px}" y="${p.y >= 0 ? oy + 15 : oy - 6}" font-size="12" text-anchor="middle" fill="currentColor">${fmtNum(p.x)}</text>`);
      if (p.y !== 0)
        parts.push(`<text x="${p.x >= 0 ? ox - 6 : ox + 6}" y="${py + 4}" font-size="12" text-anchor="${p.x >= 0 ? "end" : "start"}" fill="currentColor">${fmtNum(p.y)}</text>`);
    }
    parts.push(`<circle cx="${px}" cy="${py}" r="3" fill="${RED}"/>`);
  }
  if (o.fname) {
    parts.push(`<text x="${W - pad - 4}" y="${pad + 12}" font-size="13" text-anchor="end" fill="${BLUE}" font-style="italic">${esc(o.fname)}</text>`);
  }
  return wrap(W, H, parts.join(""), o.caption);
}

function fmtNum(x: number) {
  return String(x).replace("-", "−").replace(".", ",");
}

function wrap(W: number, H: number, inner: string, caption?: string) {
  const ch = caption ? 20 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + ch}" width="${W}" height="${H + ch}" role="img" class="math-figure" font-family="Times New Roman, serif"><defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>${inner}${
    caption ? `<text x="${W / 2}" y="${H + 14}" font-size="12" text-anchor="middle" fill="currentColor" font-style="italic">${esc(caption)}</text>` : ""
  }</svg>`;
}

/** Bảng biến thiên. xs gồm cả ±∞; signs là dấu f' trên từng khoảng; values: giá trị f tại từng mốc kèm vị trí trên/dưới */
export function bbtSVG(o: {
  xs: string[];
  signs: ("+" | "-")[];
  zeros: number[]; // chỉ số các mốc mà f' = 0
  values: { text: string; pos: "top" | "bottom" }[];
  fname?: string;
}): string {
  const n = o.xs.length;
  const W = 360,
    H = 170,
    lw = 56;
  const colX = (i: number) => lw + 24 + (i * (W - lw - 48)) / (n - 1);
  const r1 = 34,
    r2 = 70;
  const parts: string[] = [];
  parts.push(`<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="currentColor"/>`);
  parts.push(`<line x1="1" y1="${r1}" x2="${W - 1}" y2="${r1}" stroke="currentColor"/>`);
  parts.push(`<line x1="1" y1="${r2}" x2="${W - 1}" y2="${r2}" stroke="currentColor"/>`);
  parts.push(`<line x1="${lw}" y1="1" x2="${lw}" y2="${H - 1}" stroke="currentColor"/>`);
  parts.push(`<text x="${lw / 2}" y="23" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">x</text>`);
  parts.push(`<text x="${lw / 2}" y="57" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">${o.fname ? "f′(x)" : "y′"}</text>`);
  parts.push(`<text x="${lw / 2}" y="${(r2 + H) / 2 + 5}" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">${o.fname ? "f(x)" : "y"}</text>`);
  o.xs.forEach((t, i) => {
    parts.push(`<text x="${colX(i)}" y="23" font-size="14" text-anchor="middle" fill="currentColor">${esc(t)}</text>`);
  });
  for (let i = 0; i < n - 1; i++) {
    const mx = (colX(i) + colX(i + 1)) / 2;
    parts.push(`<text x="${mx}" y="58" font-size="16" text-anchor="middle" fill="currentColor">${o.signs[i] === "+" ? "+" : "−"}</text>`);
  }
  for (const z of o.zeros) parts.push(`<text x="${colX(z)}" y="57" font-size="14" text-anchor="middle" fill="currentColor">0</text>`);
  const topY = r2 + 20,
    botY = H - 10;
  o.values.forEach((v, i) => {
    parts.push(`<text x="${colX(i)}" y="${v.pos === "top" ? topY : botY}" font-size="14" text-anchor="middle" fill="currentColor">${esc(v.text)}</text>`);
  });
  for (let i = 0; i < n - 1; i++) {
    const a = o.values[i],
      b = o.values[i + 1];
    const x1 = colX(i) + 16,
      x2 = colX(i + 1) - 16;
    const y1 = a.pos === "top" ? topY + 6 : botY - 16;
    const y2 = b.pos === "top" ? topY + 2 : botY - 14;
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${BLUE}" stroke-width="1.5" marker-end="url(#arr)"/>`);
  }
  return wrap(W, H, parts.join(""));
}

/** Hình chóp S.ABCD đáy hình vuông/chữ nhật, SA vuông góc với đáy. Nét khuất (cạnh qua D) vẽ đứt. */
export function pyramidSVG(o: { labels?: { SA?: string; AB?: string; AD?: string }; showAC?: boolean; highlight?: "SC" | "SB" | null; foot?: boolean }): string {
  const A = [70, 190],
    B = [140, 245],
    C = [310, 245],
    D = [240, 190],
    S = [70, 40];
  const L = (p: number[], q: number[], dashed = false, color = "currentColor", w = 1.6) =>
    `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${color}" stroke-width="${w}"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`;
  const parts: string[] = [];
  parts.push(L(S, A));
  parts.push(L(A, B));
  parts.push(L(B, C));
  parts.push(L(S, B, false, o.highlight === "SB" ? RED : "currentColor", o.highlight === "SB" ? 2.2 : 1.6));
  parts.push(L(S, C, false, o.highlight === "SC" ? RED : "currentColor", o.highlight === "SC" ? 2.2 : 1.6));
  // nét khuất
  parts.push(L(A, D, true));
  parts.push(L(D, C, true));
  parts.push(L(S, D, true));
  if (o.showAC) parts.push(L(A, C, true, o.highlight === "SC" ? RED : "currentColor"));
  if (o.foot) {
    // chân đường vuông góc H từ A xuống SB
    const t = 0.55;
    const Hh = [S[0] + (B[0] - S[0]) * t, S[1] + (B[1] - S[1]) * t];
    parts.push(L(A, Hh, true, RED));
    parts.push(`<text x="${Hh[0] + 6}" y="${Hh[1] - 2}" font-size="14" font-style="italic" fill="currentColor">H</text>`);
  }
  // ký hiệu góc vuông tại A (SA ⊥ AB)
  parts.push(`<polyline points="70,180 78,186 78,196" fill="none" stroke="currentColor" stroke-width="1"/>`);
  const T = (p: number[], t: string, dx: number, dy: number) =>
    `<text x="${p[0] + dx}" y="${p[1] + dy}" font-size="15" font-style="italic" fill="currentColor">${t}</text>`;
  parts.push(T(S, "S", -6, -8), T(A, "A", -18, 4), T(B, "B", -6, 18), T(C, "C", 4, 16), T(D, "D", 6, -4));
  if (o.labels?.SA) parts.push(`<text x="40" y="118" font-size="13" fill="${BLUE}">${esc(o.labels.SA)}</text>`);
  if (o.labels?.AB) parts.push(`<text x="86" y="232" font-size="13" fill="${BLUE}">${esc(o.labels.AB)}</text>`);
  if (o.labels?.AD) parts.push(`<text x="150" y="182" font-size="13" fill="${BLUE}">${esc(o.labels.AD)}</text>`);
  return wrap(360, 262, parts.join(""));
}

/** Tấm bìa hình vuông cắt bốn góc để gấp hộp */
export function boxSheetSVG(a: string): string {
  const s = 200,
    c = 40,
    o = 20;
  const parts: string[] = [];
  parts.push(`<rect x="${o}" y="${o}" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6"/>`);
  for (const [x, y] of [
    [o, o],
    [o + s - c, o],
    [o, o + s - c],
    [o + s - c, o + s - c],
  ]) {
    parts.push(`<rect x="${x}" y="${y}" width="${c}" height="${c}" fill="${RED}" fill-opacity="0.18" stroke="${RED}"/>`);
  }
  parts.push(`<rect x="${o + c}" y="${o + c}" width="${s - 2 * c}" height="${s - 2 * c}" fill="none" stroke="${BLUE}" stroke-dasharray="5 4"/>`);
  parts.push(`<text x="${o + c / 2}" y="${o + c / 2 + 5}" font-size="14" text-anchor="middle" font-style="italic" fill="currentColor">x</text>`);
  parts.push(`<text x="${o + s / 2}" y="${o + s + 18}" font-size="14" text-anchor="middle" fill="currentColor">${esc(a)}</text>`);
  return wrap(240, 250, parts.join(""));
}

/** Hình lập phương ABCD.A'B'C'D' (D là đỉnh khuất, các cạnh qua D vẽ nét đứt) */
export function cubeSVG(): string {
  const P: Record<string, number[]> = {
    A: [50, 240], B: [210, 240], C: [270, 190], D: [110, 190],
    "A'": [50, 80], "B'": [210, 80], "C'": [270, 30], "D'": [110, 30],
  };
  const L = (a: string, b: string, dashed = false) =>
    `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}" stroke="currentColor" stroke-width="1.6"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`;
  const parts = [
    L("A", "B"), L("B", "C"), L("A", "A'"), L("B", "B'"), L("C", "C'"),
    L("A'", "B'"), L("B'", "C'"), L("C'", "D'"), L("D'", "A'"),
    L("A", "D", true), L("D", "C", true), L("D", "D'", true),
  ];
  const off: Record<string, number[]> = {
    A: [-16, 6], B: [2, 16], C: [6, 6], D: [6, -6],
    "A'": [-22, 4], "B'": [4, 16], "C'": [6, 0], "D'": [-8, -8],
  };
  for (const k of Object.keys(P)) {
    parts.push(`<text x="${P[k][0] + off[k][0]}" y="${P[k][1] + off[k][1]}" font-size="15" font-style="italic" fill="currentColor">${k.replace("'", "′")}</text>`);
  }
  return wrap(310, 258, parts.join(""));
}
