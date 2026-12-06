/* Luyện Toán TN.THPT2027 – máy chủ Google Apps Script (tệp được sinh tự động từ gas/entry.ts, không sửa tay) */
"use strict";
var LTT = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: !0 });
  }, __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

  // gas/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    doGet: () => doGet,
    doPost: () => doPost,
    setup: () => setup
  });

  // src/server/env.ts
  var HttpError = class extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  };

  // src/server/auth.ts
  var TOKEN_DAYS = 7;
  function secret(env) {
    let s = env.prop("AUTH_SECRET");
    return s || (s = env.randomId() + env.randomId() + env.randomId(), env.setProp("AUTH_SECRET", s)), s;
  }
  function signToken(env, uid, role) {
    let payload = `${uid}|${role}|${Date.now() + TOKEN_DAYS * 864e5}`;
    return payload + "|" + env.hmacHex(secret(env), payload);
  }
  function verifyToken(env, token) {
    if (typeof token != "string") return null;
    let parts = token.split("|");
    if (parts.length !== 4) return null;
    let [uid, role, exp, sig] = parts, payload = `${uid}|${role}|${exp}`;
    return env.hmacHex(secret(env), payload) !== sig || Number(exp) < Date.now() || role !== "student" && role !== "teacher" ? null : { uid, role };
  }
  function hashPassword(env, password, salt = env.randomId()) {
    let h = password;
    for (let i = 0; i < 800; i++) h = env.hmacHex(salt, h + "|" + password);
    return `h1$${salt}$${h}`;
  }
  function checkPassword(env, password, stored) {
    let [ver, salt] = stored.split("$");
    return ver !== "h1" || !salt ? !1 : hashPassword(env, password, salt) === stored;
  }
  function publicUser(u) {
    return { id: u.id, email: u.email, name: u.name, role: u.role, classIds: u.classIds, createdAt: u.createdAt };
  }
  function requireAuth(env, token) {
    let s = verifyToken(env, token);
    if (!s) throw new HttpError(401, "Phi\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 h\u1EBFt h\u1EA1n ho\u1EB7c ch\u01B0a \u0111\u0103ng nh\u1EADp. Vui l\xF2ng \u0111\u0103ng nh\u1EADp l\u1EA1i.");
    let u = env.store.get("users", s.uid);
    if (!u) throw new HttpError(401, "T\xE0i kho\u1EA3n kh\xF4ng c\xF2n t\u1ED3n t\u1EA1i.");
    return u;
  }
  function requireTeacher(env, token) {
    let u = requireAuth(env, token);
    if (u.role !== "teacher") throw new HttpError(403, "Ch\u1EE9c n\u0103ng ch\u1EC9 d\xE0nh cho gi\xE1o vi\xEAn/qu\u1EA3n tr\u1ECB.");
    return u;
  }

  // src/lib/math/util.ts
  function makeRng(seed) {
    let s = seed >>> 0 || 2654435769, next = () => {
      s = s + 1831565813 >>> 0;
      let t = s;
      return t = Math.imul(t ^ t >>> 15, t | 1), t ^= t + Math.imul(t ^ t >>> 7, t | 61), ((t ^ t >>> 14) >>> 0) / 4294967296;
    }, int = (a, b) => a + Math.floor(next() * (b - a + 1));
    return {
      next,
      int,
      intNZ(a, b) {
        let v = 0;
        for (let i = 0; i < 100 && v === 0; i++) v = int(a, b);
        return v === 0 ? 1 : v;
      },
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      shuffle(arr) {
        let a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
          let j = Math.floor(next() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      },
      bool: () => next() < 0.5
    };
  }
  function gcd(a, b) {
    for (a = Math.abs(a), b = Math.abs(b); b; ) [a, b] = [b, a % b];
    return a || 1;
  }
  function frac(n, d, suffix = "") {
    if (d === 0) throw new Error("M\u1EABu s\u1ED1 b\u1EB1ng 0");
    if (n === 0) return "0";
    d < 0 && (n = -n, d = -d);
    let g = gcd(n, d);
    n /= g, d /= g;
    let sign = n < 0 ? "-" : "", an = Math.abs(n), top = suffix ? an === 1 ? suffix : `${an}${suffix}` : `${an}`;
    return d === 1 ? sign + top : `${sign}\\dfrac{${top}}{${d}}`;
  }
  function dec(x, digits = 2) {
    let s = round(x, digits).toFixed(digits);
    return s.includes(".") && (s = s.replace(/0+$/, "").replace(/\.$/, "")), s === "-0" && (s = "0"), s.replace(".", "{,}");
  }
  function decText(x, digits = 2) {
    return dec(x, digits).replace("{,}", ",");
  }
  function round(x, digits = 0) {
    let p = Math.pow(10, digits);
    return Math.round((x + Number.EPSILON * Math.sign(x)) * p) / p;
  }
  function coef(c, first, body) {
    let sign = c < 0 ? "-" : first ? "" : "+", a = Math.abs(c), num = body && a === 1 ? "" : `${a}`;
    return first ? `${sign}${num}${body}` : ` ${sign} ${num}${body}`;
  }
  function poly(terms) {
    let out = "";
    for (let [c, body] of terms)
      c !== 0 && (out += coef(c, out === "", body));
    return out || "0";
  }
  function shift(v, a) {
    return a === 0 ? v : a > 0 ? `${v} - ${a}` : `${v} + ${-a}`;
  }
  function signed(n) {
    return n < 0 ? `- ${-n}` : `+ ${n}`;
  }
  function pt3(p) {
    return `(${p.join("; ")})`;
  }
  function plane(a, b, c, d) {
    return `${poly([
      [a, "x"],
      [b, "y"],
      [c, "z"],
      [d, ""]
    ])} = 0`;
  }
  function sqrtParts(n) {
    let k = 1, m2 = n;
    for (let i = Math.floor(Math.sqrt(n)); i > 1; i--)
      if (m2 % (i * i) === 0) {
        k *= i, m2 /= i * i;
        break;
      }
    return [k, m2];
  }
  function sqrtTex(n) {
    if (n === 0) return "0";
    let [k, m2] = sqrtParts(n);
    return m2 === 1 ? `${k}` : k === 1 ? `\\sqrt{${m2}}` : `${k}\\sqrt{${m2}}`;
  }
  function sqrtFrac(n, d) {
    let [k, m2] = sqrtParts(n), g = gcd(k, d), kk = k / g, dd = d / g, top = m2 === 1 ? `${kk}` : kk === 1 ? `\\sqrt{${m2}}` : `${kk}\\sqrt{${m2}}`;
    return dd === 1 ? top : `\\dfrac{${top}}{${dd}}`;
  }
  function dot(u, v) {
    return u.reduce((s, x, i) => s + x * v[i], 0);
  }
  function cross(u, v) {
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  }
  function sub(u, v) {
    return u.map((x, i) => x - v[i]);
  }
  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  function simpson(f, a, b, n = 2e3) {
    n % 2 && n++;
    let h = (b - a) / n, s = f(a) + f(b);
    for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
    return s * h / 3;
  }
  function approxEq(a, b, eps = 1e-6) {
    return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
  }

  // src/lib/math/figures.ts
  var BLUE = "#3563f2", RED = "#e0435a";
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function graphSVG(f, o) {
    let sx = (x) => 22 + (x - o.xmin) / (o.xmax - o.xmin) * 296, sy = (y) => 258 - (y - o.ymin) / (o.ymax - o.ymin) * 236, parts = [];
    for (let x = Math.ceil(o.xmin); x <= Math.floor(o.xmax); x++)
      parts.push(`<line x1="${sx(x)}" y1="22" x2="${sx(x)}" y2="258" stroke="currentColor" stroke-opacity="0.08"/>`);
    for (let y = Math.ceil(o.ymin); y <= Math.floor(o.ymax); y++)
      parts.push(`<line x1="22" y1="${sy(y)}" x2="318" y2="${sy(y)}" stroke="currentColor" stroke-opacity="0.08"/>`);
    let ox = sx(0), oy = sy(0);
    parts.push(`<line x1="14" y1="${oy}" x2="328" y2="${oy}" stroke="currentColor" stroke-width="1.2" marker-end="url(#arr)"/>`), parts.push(`<line x1="${ox}" y1="266" x2="${ox}" y2="12" stroke="currentColor" stroke-width="1.2" marker-end="url(#arr)"/>`), parts.push(`<text x="324" y="${oy + 16}" font-size="13" font-style="italic" fill="currentColor">x</text>`), parts.push(`<text x="${ox + 6}" y="16" font-size="13" font-style="italic" fill="currentColor">y</text>`), parts.push(`<text x="${ox - 12}" y="${oy + 14}" font-size="12" font-style="italic" fill="currentColor">O</text>`);
    let N = 500, d = "", pen = !1;
    for (let i = 0; i <= N; i++) {
      let x = o.xmin + (o.xmax - o.xmin) * i / N, y = f(x);
      if (!isFinite(y) || y < o.ymin - 1 || y > o.ymax + 1) {
        pen = !1;
        continue;
      }
      let cy = Math.min(Math.max(sy(y), 10), 270);
      d += `${pen ? "L" : "M"}${sx(x).toFixed(1)},${cy.toFixed(1)}`, pen = !0;
    }
    parts.push(`<clipPath id="clip"><rect x="18" y="16" width="${340 - 2 * 22 + 8}" height="${280 - 2 * 22 + 12}"/></clipPath>`), parts.push(`<path d="${d}" fill="none" stroke="${BLUE}" stroke-width="2.2" clip-path="url(#clip)"/>`);
    for (let p of o.points || []) {
      let px = sx(p.x), py = sy(p.y);
      p.guides !== !1 && (parts.push(`<line x1="${px}" y1="${py}" x2="${px}" y2="${oy}" stroke="currentColor" stroke-dasharray="3 3" stroke-opacity="0.7"/>`), parts.push(`<line x1="${px}" y1="${py}" x2="${ox}" y2="${py}" stroke="currentColor" stroke-dasharray="3 3" stroke-opacity="0.7"/>`), p.x !== 0 && parts.push(`<text x="${px}" y="${p.y >= 0 ? oy + 15 : oy - 6}" font-size="12" text-anchor="middle" fill="currentColor">${fmtNum(p.x)}</text>`), p.y !== 0 && parts.push(`<text x="${p.x >= 0 ? ox - 6 : ox + 6}" y="${py + 4}" font-size="12" text-anchor="${p.x >= 0 ? "end" : "start"}" fill="currentColor">${fmtNum(p.y)}</text>`)), parts.push(`<circle cx="${px}" cy="${py}" r="3" fill="${RED}"/>`);
    }
    return o.fname && parts.push(`<text x="314" y="34" font-size="13" text-anchor="end" fill="${BLUE}" font-style="italic">${esc(o.fname)}</text>`), wrap(340, 280, parts.join(""), o.caption);
  }
  function fmtNum(x) {
    return String(x).replace("-", "\u2212").replace(".", ",");
  }
  function wrap(W, H2, inner, caption) {
    let ch = caption ? 20 : 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H2 + ch}" width="${W}" height="${H2 + ch}" role="img" class="math-figure" font-family="Times New Roman, serif"><defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>${inner}${caption ? `<text x="${W / 2}" y="${H2 + 14}" font-size="12" text-anchor="middle" fill="currentColor" font-style="italic">${esc(caption)}</text>` : ""}</svg>`;
  }
  function bbtSVG(o) {
    let n = o.xs.length, W = 360, H2 = 170, lw = 56, colX = (i) => lw + 24 + i * (W - lw - 48) / (n - 1), r1 = 34, r2 = 70, parts = [];
    parts.push(`<rect x="1" y="1" width="${W - 2}" height="${H2 - 2}" fill="none" stroke="currentColor"/>`), parts.push(`<line x1="1" y1="${r1}" x2="${W - 1}" y2="${r1}" stroke="currentColor"/>`), parts.push(`<line x1="1" y1="${r2}" x2="${W - 1}" y2="${r2}" stroke="currentColor"/>`), parts.push(`<line x1="${lw}" y1="1" x2="${lw}" y2="${H2 - 1}" stroke="currentColor"/>`), parts.push(`<text x="${lw / 2}" y="23" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">x</text>`), parts.push(`<text x="${lw / 2}" y="57" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">${o.fname ? "f\u2032(x)" : "y\u2032"}</text>`), parts.push(`<text x="${lw / 2}" y="${(r2 + H2) / 2 + 5}" font-size="15" text-anchor="middle" font-style="italic" fill="currentColor">${o.fname ? "f(x)" : "y"}</text>`), o.xs.forEach((t, i) => {
      parts.push(`<text x="${colX(i)}" y="23" font-size="14" text-anchor="middle" fill="currentColor">${esc(t)}</text>`);
    });
    for (let i = 0; i < n - 1; i++) {
      let mx = (colX(i) + colX(i + 1)) / 2;
      parts.push(`<text x="${mx}" y="58" font-size="16" text-anchor="middle" fill="currentColor">${o.signs[i] === "+" ? "+" : "\u2212"}</text>`);
    }
    for (let z of o.zeros) parts.push(`<text x="${colX(z)}" y="57" font-size="14" text-anchor="middle" fill="currentColor">0</text>`);
    let topY = r2 + 20, botY = H2 - 10;
    o.values.forEach((v, i) => {
      parts.push(`<text x="${colX(i)}" y="${v.pos === "top" ? topY : botY}" font-size="14" text-anchor="middle" fill="currentColor">${esc(v.text)}</text>`);
    });
    for (let i = 0; i < n - 1; i++) {
      let a = o.values[i], b = o.values[i + 1], x1 = colX(i) + 16, x2 = colX(i + 1) - 16, y1 = a.pos === "top" ? topY + 6 : botY - 16, y2 = b.pos === "top" ? topY + 2 : botY - 14;
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${BLUE}" stroke-width="1.5" marker-end="url(#arr)"/>`);
    }
    return wrap(W, H2, parts.join(""));
  }
  function pyramidSVG(o) {
    var _a, _b, _c;
    let A = [70, 190], B = [140, 245], C = [310, 245], D = [240, 190], S = [70, 40], L = (p, q, dashed = !1, color = "currentColor", w = 1.6) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${color}" stroke-width="${w}"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`, parts = [];
    if (parts.push(L(S, A)), parts.push(L(A, B)), parts.push(L(B, C)), parts.push(L(S, B, !1, o.highlight === "SB" ? RED : "currentColor", o.highlight === "SB" ? 2.2 : 1.6)), parts.push(L(S, C, !1, o.highlight === "SC" ? RED : "currentColor", o.highlight === "SC" ? 2.2 : 1.6)), parts.push(L(A, D, !0)), parts.push(L(D, C, !0)), parts.push(L(S, D, !0)), o.showAC && parts.push(L(A, C, !0, o.highlight === "SC" ? RED : "currentColor")), o.foot) {
      let Hh = [S[0] + (B[0] - S[0]) * 0.55, S[1] + (B[1] - S[1]) * 0.55];
      parts.push(L(A, Hh, !0, RED)), parts.push(`<text x="${Hh[0] + 6}" y="${Hh[1] - 2}" font-size="14" font-style="italic" fill="currentColor">H</text>`);
    }
    parts.push('<polyline points="70,180 78,186 78,196" fill="none" stroke="currentColor" stroke-width="1"/>');
    let T = (p, t, dx, dy) => `<text x="${p[0] + dx}" y="${p[1] + dy}" font-size="15" font-style="italic" fill="currentColor">${t}</text>`;
    return parts.push(T(S, "S", -6, -8), T(A, "A", -18, 4), T(B, "B", -6, 18), T(C, "C", 4, 16), T(D, "D", 6, -4)), (_a = o.labels) != null && _a.SA && parts.push(`<text x="40" y="118" font-size="13" fill="${BLUE}">${esc(o.labels.SA)}</text>`), (_b = o.labels) != null && _b.AB && parts.push(`<text x="86" y="232" font-size="13" fill="${BLUE}">${esc(o.labels.AB)}</text>`), (_c = o.labels) != null && _c.AD && parts.push(`<text x="150" y="182" font-size="13" fill="${BLUE}">${esc(o.labels.AD)}</text>`), wrap(360, 262, parts.join(""));
  }
  function boxSheetSVG(a) {
    let parts = [];
    parts.push('<rect x="20" y="20" width="200" height="200" fill="none" stroke="currentColor" stroke-width="1.6"/>');
    for (let [x, y] of [
      [20, 20],
      [180, 20],
      [20, 180],
      [180, 180]
    ])
      parts.push(`<rect x="${x}" y="${y}" width="40" height="40" fill="${RED}" fill-opacity="0.18" stroke="${RED}"/>`);
    return parts.push(`<rect x="60" y="60" width="${200 - 2 * 40}" height="${200 - 2 * 40}" fill="none" stroke="${BLUE}" stroke-dasharray="5 4"/>`), parts.push(`<text x="${20 + 40 / 2}" y="${20 + 40 / 2 + 5}" font-size="14" text-anchor="middle" font-style="italic" fill="currentColor">x</text>`), parts.push(`<text x="${20 + 200 / 2}" y="238" font-size="14" text-anchor="middle" fill="currentColor">${esc(a)}</text>`), wrap(240, 250, parts.join(""));
  }
  function cubeSVG() {
    let P = {
      A: [50, 240],
      B: [210, 240],
      C: [270, 190],
      D: [110, 190],
      "A'": [50, 80],
      "B'": [210, 80],
      "C'": [270, 30],
      "D'": [110, 30]
    }, L = (a, b, dashed = !1) => `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}" stroke="currentColor" stroke-width="1.6"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`, parts = [
      L("A", "B"),
      L("B", "C"),
      L("A", "A'"),
      L("B", "B'"),
      L("C", "C'"),
      L("A'", "B'"),
      L("B'", "C'"),
      L("C'", "D'"),
      L("D'", "A'"),
      L("A", "D", !0),
      L("D", "C", !0),
      L("D", "D'", !0)
    ], off = {
      A: [-16, 6],
      B: [2, 16],
      C: [6, 6],
      D: [6, -6],
      "A'": [-22, 4],
      "B'": [4, 16],
      "C'": [6, 0],
      "D'": [-8, -8]
    };
    for (let k of Object.keys(P))
      parts.push(`<text x="${P[k][0] + off[k][0]}" y="${P[k][1] + off[k][1]}" font-size="15" font-style="italic" fill="currentColor">${k.replace("'", "\u2032")}</text>`);
    return wrap(310, 258, parts.join(""));
  }

  // src/lib/math/templates.ts
  var Retry = class extends Error {
  }, need = (c) => {
    if (!c) throw new Retry("retry");
  }, m = (s) => `$${s}$`;
  function mcq(r, stem, correct, wrong, solution, extra = {}) {
    let all = [correct, ...wrong];
    need(new Set(all).size === 4);
    let options = r.shuffle(all);
    return { type: "mcq", stem, options, answer: options.indexOf(correct), solution, ...extra };
  }
  function tf(r, stem, items, intro, extra = {}) {
    need(items.length === 4 && items.every((it) => it.t !== it.f));
    let ans = items.map(() => r.bool());
    ans.every((x) => x) && (ans[r.int(0, 3)] = !1), ans.every((x) => !x) && (ans[r.int(0, 3)] = !0);
    let statements = items.map((it, i) => ans[i] ? it.t : it.f), solution = (intro ? intro + `

` : "") + items.map((it, i) => `**${"abcd"[i]}) ${ans[i] ? "\u0110\xFAng" : "Sai"}.** ${it.why}`).join(`

`);
    return { type: "tf", stem, statements, tfAnswers: ans, solution, ...extra };
  }
  function sa(stem, value, decimals, solution, extra = {}) {
    return { type: "sa", stem, saAnswer: round(value, decimals), saDecimals: decimals, solution, ...extra };
  }
  var iv = (a, b, l = "(", rr = ")") => `\\left${l}${a};\\,${b}\\right${rr}`, INF = "+\\infty", NINF = "-\\infty", roundNote = (d) => d === 0 ? "" : d === 1 ? " (l\xE0m tr\xF2n k\u1EBFt qu\u1EA3 \u0111\u1EBFn h\xE0ng ph\u1EA7n m\u01B0\u1EDDi)" : " (l\xE0m tr\xF2n k\u1EBFt qu\u1EA3 \u0111\u1EBFn h\xE0ng ph\u1EA7n tr\u0103m)";
  function groupedData(r, widths, starts, fmin = 2, fmax = 12) {
    let w = r.pick(widths), s = r.pick(starts), f = Array.from({ length: 5 }, () => r.int(fmin, fmax)), lows = f.map((_, i) => s + i * w), mids = lows.map((l) => l + w / 2), n = f.reduce((a, b) => a + b, 0), mean = f.reduce((acc, fi, i) => acc + fi * mids[i], 0) / n, table = {
      head: ["Nh\xF3m", ...lows.map((l) => m(`[${l};\\,${l + w})`))],
      rows: [["T\u1EA7n s\u1ED1", ...f.map(String)]]
    };
    return { w, s, f, lows, mids, n, mean, table };
  }
  var TEMPLATES = [
    // ======================= ỨNG DỤNG ĐẠO HÀM =======================
    {
      id: "DH-DONGBIEN",
      topic: "dao-ham",
      level: "NB",
      type: "mcq",
      title: "Kho\u1EA3ng \u0111\u01A1n \u0111i\u1EC7u c\u1EE7a h\xE0m b\u1EADc ba",
      gen(r) {
        let p = r.int(1, 3), q = r.int(-5, 5), f = poly([
          [1, "x^3"],
          [-3 * p * p, "x"],
          [q, ""]
        ]), inc = r.bool(), fx = (x) => x ** 3 - 3 * p * p * x + q, sol = `T\u1EADp x\xE1c \u0111\u1ECBnh $D=\\mathbb{R}$. Ta c\xF3 $y' = 3x^2 - ${3 * p * p} = 3(x-${p})(x+${p})$.

$y'=0 \\Leftrightarrow x = -${p}$ ho\u1EB7c $x = ${p}$. V\xEC h\u1EC7 s\u1ED1 c\u1EE7a $x^2$ trong $y'$ d\u01B0\u01A1ng n\xEAn $y'>0$ ngo\xE0i kho\u1EA3ng hai nghi\u1EC7m v\xE0 $y'<0$ trong kho\u1EA3ng hai nghi\u1EC7m (xem b\u1EA3ng bi\u1EBFn thi\xEAn).

V\u1EADy h\xE0m s\u1ED1 \u0111\u1ED3ng bi\u1EBFn tr\xEAn ${m(iv(NINF, -p))} v\xE0 ${m(iv(p, INF))}; ngh\u1ECBch bi\u1EBFn tr\xEAn ${m(iv(-p, p))}.`, solutionFigure = bbtSVG({
          xs: ["\u2212\u221E", `\u2212${p}`, `${p}`, "+\u221E"],
          signs: ["+", "-", "+"],
          zeros: [1, 2],
          values: [
            { text: "\u2212\u221E", pos: "bottom" },
            { text: String(fx(-p)).replace("-", "\u2212"), pos: "top" },
            { text: String(fx(p)).replace("-", "\u2212"), pos: "bottom" },
            { text: "+\u221E", pos: "top" }
          ]
        });
        return inc ? mcq(r, `H\xE0m s\u1ED1 ${m(`y = ${f}`)} \u0111\u1ED3ng bi\u1EBFn tr\xEAn kho\u1EA3ng n\xE0o d\u01B0\u1EDBi \u0111\xE2y?`, m(iv(p, INF)), [m(iv(-p, p)), m(iv(NINF, p)), m(iv(-p, INF))], sol, { solutionFigure }) : mcq(r, `H\xE0m s\u1ED1 ${m(`y = ${f}`)} ngh\u1ECBch bi\u1EBFn tr\xEAn kho\u1EA3ng n\xE0o d\u01B0\u1EDBi \u0111\xE2y?`, m(iv(-p, p)), [m(iv(p, INF)), m(iv(NINF, -p)), m(iv(-p, INF))], sol, { solutionFigure });
      }
    },
    {
      id: "DH-BBT-CUCTRI",
      topic: "dao-ham",
      level: "NB",
      type: "mcq",
      title: "\u0110\u1ECDc c\u1EF1c tr\u1ECB t\u1EEB b\u1EA3ng bi\u1EBFn thi\xEAn",
      gen(r) {
        let a = r.int(-3, 0), b = a + r.int(1, 3), M = r.int(1, 5), mm = M - r.int(2, 6), T = (x) => String(x).replace("-", "\u2212"), figure = bbtSVG({
          xs: ["\u2212\u221E", T(a), T(b), "+\u221E"],
          signs: ["+", "-", "+"],
          zeros: [1, 2],
          values: [
            { text: "\u2212\u221E", pos: "bottom" },
            { text: T(M), pos: "top" },
            { text: T(mm), pos: "bottom" },
            { text: "+\u221E", pos: "top" }
          ],
          fname: "f"
        }), askMax = r.bool(), base = `Cho h\xE0m s\u1ED1 ${m("y=f(x)")} c\xF3 b\u1EA3ng bi\u1EBFn thi\xEAn nh\u01B0 h\xECnh v\u1EBD. `, sol = `T\u1EEB b\u1EA3ng bi\u1EBFn thi\xEAn: $f'(x)$ \u0111\u1ED5i d\u1EA5u t\u1EEB $+$ sang $-$ khi qua $x=${a}$ n\xEAn h\xE0m s\u1ED1 \u0111\u1EA1t c\u1EF1c \u0111\u1EA1i t\u1EA1i $x=${a}$, gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i $y_{\\text{C\u0110}}=${M}$.

$f'(x)$ \u0111\u1ED5i d\u1EA5u t\u1EEB $-$ sang $+$ khi qua $x=${b}$ n\xEAn h\xE0m s\u1ED1 \u0111\u1EA1t c\u1EF1c ti\u1EC3u t\u1EA1i $x=${b}$, gi\xE1 tr\u1ECB c\u1EF1c ti\u1EC3u $y_{\\text{CT}}=${mm}$.

L\u01B0u \xFD ph\xE2n bi\u1EC7t *\u0111i\u1EC3m c\u1EF1c tr\u1ECB* (gi\xE1 tr\u1ECB c\u1EE7a $x$) v\xE0 *gi\xE1 tr\u1ECB c\u1EF1c tr\u1ECB* (gi\xE1 tr\u1ECB c\u1EE7a $y$).`;
        return askMax ? mcq(r, base + "Gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i c\u1EE7a h\xE0m s\u1ED1 \u0111\xE3 cho b\u1EB1ng", m(M), [m(mm), m(a), m(b)], sol, { figure }) : mcq(r, base + "H\xE0m s\u1ED1 \u0111\xE3 cho \u0111\u1EA1t c\u1EF1c ti\u1EC3u t\u1EA1i", m(`x = ${b}`), [m(`x = ${a}`), m(`x = ${mm}`), m(`x = ${M}`)], sol, { figure });
      }
    },
    {
      id: "DH-GTLN",
      topic: "dao-ham",
      level: "TH",
      type: "mcq",
      title: "GTLN \u2013 GTNN tr\xEAn \u0111o\u1EA1n",
      gen(r) {
        let c = r.int(-4, 5), al = r.int(-3, 0), be = r.int(1, 3), f = (x) => x ** 3 - 3 * x + c, pts = [al, be, -1, 1].filter((x, i, arr) => x >= al && x <= be && arr.indexOf(x) === i), vals = pts.map(f), mx = Math.max(...vals), mn = Math.min(...vals);
        need(mx !== mn);
        let askMax = r.bool(), correct = askMax ? mx : mn, pool = Array.from(/* @__PURE__ */ new Set([askMax ? mn : mx, ...vals, correct + 2, correct - 2, correct + 4])).filter((v) => v !== correct);
        need(pool.length >= 3);
        let crit = [-1, 1].filter((x) => x > al && x < be), sol = `H\xE0m s\u1ED1 $f(x)=${poly([
          [1, "x^3"],
          [-3, "x"],
          [c, ""]
        ])}$ li\xEAn t\u1EE5c tr\xEAn \u0111o\u1EA1n $[${al};\\,${be}]$.

$f'(x)=3x^2-3$; $f'(x)=0 \\Leftrightarrow x=\\pm 1$. C\xE1c nghi\u1EC7m thu\u1ED9c kho\u1EA3ng $(${al};\\,${be})$: ${crit.length ? crit.map((x) => `$x=${x}$`).join(", ") : "kh\xF4ng c\xF3"}.

T\xEDnh: ${pts.map((x) => `$f(${x})=${f(x)}$`).join("; ")}.

So s\xE1nh c\xE1c gi\xE1 tr\u1ECB: $\\max\\limits_{[${al};${be}]} f(x)=${mx}$, $\\min\\limits_{[${al};${be}]} f(x)=${mn}$.`, g = mcq(
          r,
          `${askMax ? "Gi\xE1 tr\u1ECB l\u1EDBn nh\u1EA5t" : "Gi\xE1 tr\u1ECB nh\u1ECF nh\u1EA5t"} c\u1EE7a h\xE0m s\u1ED1 ${m(
            `f(x)=${poly([
              [1, "x^3"],
              [-3, "x"],
              [c, ""]
            ])}`
          )} tr\xEAn \u0111o\u1EA1n ${m(`[${al};\\,${be}]`)} b\u1EB1ng`,
          m(correct),
          pool.slice(0, 3).map(m),
          sol
        );
        return g.check = () => {
          let best = askMax ? -1 / 0 : 1 / 0;
          for (let i = 0; i <= 6e3; i++) {
            let v = f(al + (be - al) * i / 6e3);
            best = askMax ? Math.max(best, v) : Math.min(best, v);
          }
          return Math.abs(best - correct) < 1e-3;
        }, g;
      }
    },
    {
      id: "DH-TIEMCAN",
      topic: "dao-ham",
      level: "NB",
      type: "mcq",
      title: "Ti\u1EC7m c\u1EADn c\u1EE7a h\xE0m ph\xE2n th\u1EE9c b\u1EADc nh\u1EA5t",
      gen(r) {
        let a = r.intNZ(-4, 4), d = r.intNZ(-4, 4), b = r.int(-5, 5);
        need(a * d - b !== 0);
        let y = `y=\\dfrac{${poly([
          [a, "x"],
          [b, ""]
        ])}}{${poly([
          [1, "x"],
          [d, ""]
        ])}}`, horiz = r.bool(), sol = `\u0110i\u1EC1u ki\u1EC7n x\xE1c \u0111\u1ECBnh: $x \\ne ${-d}$. V\xEC $${a}\\cdot ${d < 0 ? `(${d})` : d} - ${b < 0 ? `(${b})` : b} \\ne 0$ n\xEAn h\xE0m s\u1ED1 kh\xF4ng suy bi\u1EBFn.

$\\lim\\limits_{x\\to\\pm\\infty} y = \\dfrac{${a}}{1} = ${a}$ n\xEAn ti\u1EC7m c\u1EADn ngang l\xE0 $y=${a}$.

$\\lim\\limits_{x\\to (${-d})^{+}} y$ v\xE0 $\\lim\\limits_{x\\to (${-d})^{-}} y$ l\xE0 v\xF4 c\u1EF1c n\xEAn ti\u1EC7m c\u1EADn \u0111\u1EE9ng l\xE0 $x=${-d}$.`;
        return horiz ? mcq(r, `\u0110\u01B0\u1EDDng ti\u1EC7m c\u1EADn ngang c\u1EE7a \u0111\u1ED3 th\u1ECB h\xE0m s\u1ED1 ${m(y)} l\xE0`, m(`y = ${a}`), [m(`x = ${-d}`), m(`x = ${a}`), m(`y = ${d}`)], sol) : mcq(r, `\u0110\u01B0\u1EDDng ti\u1EC7m c\u1EADn \u0111\u1EE9ng c\u1EE7a \u0111\u1ED3 th\u1ECB h\xE0m s\u1ED1 ${m(y)} l\xE0`, m(`x = ${-d}`), [m(`x = ${d}`), m(`y = ${a}`), m(`y = ${-d}`)], sol);
      }
    },
    {
      id: "DH-DOTHI",
      topic: "dao-ham",
      level: "NB",
      type: "mcq",
      title: "\u0110\u1ECDc c\u1EF1c tr\u1ECB t\u1EEB \u0111\u1ED3 th\u1ECB",
      gen(r) {
        let h = r.int(-1, 1), k = r.int(-1, 1), f = (x) => (x - h) ** 3 - 3 * (x - h) + k, figure = graphSVG(f, {
          xmin: -4,
          xmax: 4,
          ymin: -4.5,
          ymax: 4.5,
          points: [
            { x: h - 1, y: k + 2 },
            { x: h + 1, y: k - 2 }
          ],
          fname: "y = f(x)"
        }), askMinPt = r.bool(), sol = `Quan s\xE1t \u0111\u1ED3 th\u1ECB: \u0111\u1ED3 th\u1ECB \u0111i l\xEAn r\u1ED3i \u0111i xu\u1ED1ng t\u1EA1i \u0111i\u1EC3m $(${h - 1};\\,${k + 2})$ n\xEAn h\xE0m s\u1ED1 \u0111\u1EA1t c\u1EF1c \u0111\u1EA1i t\u1EA1i $x=${h - 1}$, gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i b\u1EB1ng $${k + 2}$.

\u0110\u1ED3 th\u1ECB \u0111i xu\u1ED1ng r\u1ED3i \u0111i l\xEAn t\u1EA1i \u0111i\u1EC3m $(${h + 1};\\,${k - 2})$ n\xEAn h\xE0m s\u1ED1 \u0111\u1EA1t c\u1EF1c ti\u1EC3u t\u1EA1i $x=${h + 1}$, gi\xE1 tr\u1ECB c\u1EF1c ti\u1EC3u b\u1EB1ng $${k - 2}$.`, stem = `Cho h\xE0m s\u1ED1 ${m("y=f(x)")} c\xF3 \u0111\u1ED3 th\u1ECB nh\u01B0 h\xECnh v\u1EBD. `, g = askMinPt ? mcq(r, stem + "H\xE0m s\u1ED1 \u0111\xE3 cho \u0111\u1EA1t c\u1EF1c ti\u1EC3u t\u1EA1i \u0111i\u1EC3m", m(`x = ${h + 1}`), [m(`x = ${h - 1}`), m(`x = ${k - 2}`), m(`x = ${k + 2}`)], sol, { figure }) : mcq(r, stem + "Gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i c\u1EE7a h\xE0m s\u1ED1 \u0111\xE3 cho b\u1EB1ng", m(k + 2), [m(k - 2), m(h - 1), m(h + 1)], sol, { figure });
        return g.check = () => Math.abs(f(h - 1) - (k + 2)) < 1e-9 && Math.abs(f(h + 1) - (k - 2)) < 1e-9, g;
      }
    },
    {
      id: "DH-THAMSO-DONGBIEN",
      topic: "dao-ham",
      level: "VD",
      type: "sa",
      title: "Tham s\u1ED1 \u0111\u1EC3 h\xE0m b\u1EADc ba \u0111\u1ED3ng bi\u1EBFn tr\xEAn \u211D",
      gen(r) {
        let p = r.pick([1, 2, -1, -2]), K = r.pick([10, 15, 20]), q = r.int(-3, 3);
        need(3 * p * p <= K);
        let count = K - 3 * p * p + 1, f = `y = x^3 ${signed(3 * p)}x^2 + mx ${signed(q)}`.replace("+ 0", ""), sol = `T\u1EADp x\xE1c \u0111\u1ECBnh $D=\\mathbb{R}$, $y' = 3x^2 ${signed(6 * p)}x + m$.

H\xE0m s\u1ED1 \u0111\u1ED3ng bi\u1EBFn tr\xEAn $\\mathbb{R}$ $\\Leftrightarrow y'\\ge 0,\\ \\forall x\\in\\mathbb{R}$ (d\u1EA5u b\u1EB1ng ch\u1EC9 x\u1EA3y ra t\u1EA1i h\u1EEFu h\u1EA1n \u0111i\u1EC3m) $\\Leftrightarrow \\Delta' = ${9 * p * p} - 3m \\le 0 \\Leftrightarrow m \\ge ${3 * p * p}$.

K\u1EBFt h\u1EE3p $m\\in[-${K};\\,${K}]$, $m\\in\\mathbb{Z}$: $m\\in\\{${3 * p * p};\\,${3 * p * p + 1};\\,\\dots;\\,${K}\\}$, c\xF3 $${K} - ${3 * p * p} + 1 = ${count}$ gi\xE1 tr\u1ECB.`, g = sa(`C\xF3 bao nhi\xEAu gi\xE1 tr\u1ECB nguy\xEAn c\u1EE7a tham s\u1ED1 ${m("m")} thu\u1ED9c \u0111o\u1EA1n ${m(`[-${K};\\,${K}]`)} \u0111\u1EC3 h\xE0m s\u1ED1 ${m(f)} \u0111\u1ED3ng bi\u1EBFn tr\xEAn ${m("\\mathbb{R}")}?`, count, 0, sol);
        return g.check = () => {
          let c = 0;
          for (let mm = -K; mm <= K; mm++) {
            let mn = 1 / 0;
            for (let i = 0; i <= 4e3; i++) {
              let x = -10 + 20 * i / 4e3;
              mn = Math.min(mn, 3 * x * x + 6 * p * x + mm);
            }
            mn >= -1e-6 && c++;
          }
          return c === count;
        }, g;
      }
    },
    {
      id: "DH-LOINHUAN",
      topic: "dao-ham",
      level: "VD",
      type: "sa",
      title: "B\xE0i to\xE1n t\u1ED1i \u01B0u l\u1EE3i nhu\u1EADn",
      gen(r) {
        let k = r.int(2, 5), c = r.int(10, 50), P = (x) => -(x ** 3) + 3 * k * x * x + c, best = 4 * k ** 3 + c, sol = `X\xE9t $P(x)=-x^3+${3 * k}x^2+${c}$ tr\xEAn \u0111o\u1EA1n $[0;\\,${3 * k}]$.

$P'(x)=-3x^2+${6 * k}x=-3x(x-${2 * k})$; $P'(x)=0\\Leftrightarrow x=0$ ho\u1EB7c $x=${2 * k}$.

$P(0)=${c}$, $P(${2 * k})=-${8 * k ** 3}+${12 * k ** 3}+${c}=${best}$, $P(${3 * k})=${P(3 * k)}$.

V\u1EADy l\u1EE3i nhu\u1EADn l\u1EDBn nh\u1EA5t l\xE0 $${best}$ tri\u1EC7u \u0111\u1ED3ng, \u0111\u1EA1t khi s\u1EA3n xu\u1EA5t $${2 * k}$ tr\u0103m s\u1EA3n ph\u1EA9m.`, g = sa(
          `M\u1ED9t x\u01B0\u1EDFng s\u1EA3n xu\u1EA5t m\u1ED7i tu\u1EA7n ${m("x")} tr\u0103m s\u1EA3n ph\u1EA9m ${m(`(0\\le x\\le ${3 * k})`)} th\xEC l\u1EE3i nhu\u1EADn thu \u0111\u01B0\u1EE3c l\xE0 ${m(`P(x)=-x^3+${3 * k}x^2+${c}`)} (tri\u1EC7u \u0111\u1ED3ng). L\u1EE3i nhu\u1EADn l\u1EDBn nh\u1EA5t m\u1ED7i tu\u1EA7n c\u1EE7a x\u01B0\u1EDFng l\xE0 bao nhi\xEAu tri\u1EC7u \u0111\u1ED3ng?`,
          best,
          0,
          sol
        );
        return g.check = () => {
          let mx = -1 / 0;
          for (let i = 0; i <= 9e3; i++) mx = Math.max(mx, P(3 * k * i / 9e3));
          return Math.abs(mx - best) < 1e-3;
        }, g;
      }
    },
    {
      id: "DH-TF-KHAOSAT",
      topic: "dao-ham",
      level: "TH",
      type: "tf",
      title: "Kh\u1EA3o s\xE1t h\xE0m b\u1EADc ba (\u0111\xFAng/sai)",
      gen(r) {
        let r1 = r.int(-3, 1), r2 = r1 + 2 * r.int(1, 2), d = r.int(-4, 4), s = r1 + r2, P = r1 * r2, B = -3 * s / 2, C = 3 * P, f = (x) => x ** 3 + B * x * x + C * x + d, fs = poly([
          [1, "x^3"],
          [B, "x^2"],
          [C, "x"],
          [d, ""]
        ]), fpT = poly([
          [3, "x^2"],
          [-3 * s, "x"],
          [3 * P, ""]
        ]), fpF = poly([
          [3, "x^2"],
          [-3 * s, "x"],
          [3 * P + 3, ""]
        ]), al = r1 - 2, be = r2, cand = [al, r1, r2].map((x) => ({ x, v: f(x) })), sorted = cand.map((c) => c.v).sort((a, b) => a - b);
        need(sorted[0] !== sorted[1]);
        let mn = sorted[0], items = [
          { t: `$f'(x) = ${fpT}$.`, f: `$f'(x) = ${fpF}$.`, why: `$f'(x)=3x^2 + ${2 * B < 0 ? `(${2 * B})` : 2 * B}x + ${C < 0 ? `(${C})` : C} = ${fpT} = 3(x ${signed(-r1)})(x ${signed(-r2)})$.`.replace(/x \+ 0|x - 0/g, "x") },
          {
            t: `H\xE0m s\u1ED1 ngh\u1ECBch bi\u1EBFn tr\xEAn kho\u1EA3ng $(${r1};\\,${r2})$.`,
            f: `H\xE0m s\u1ED1 \u0111\u1ED3ng bi\u1EBFn tr\xEAn kho\u1EA3ng $(${r1};\\,${r2})$.`,
            why: `$f'(x)=0 \\Leftrightarrow x=${r1}$ ho\u1EB7c $x=${r2}$; $f'(x)<0$ v\u1EDBi m\u1ECDi $x\\in(${r1};\\,${r2})$ n\xEAn h\xE0m s\u1ED1 ngh\u1ECBch bi\u1EBFn tr\xEAn kho\u1EA3ng n\xE0y.`
          },
          {
            t: `Gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i c\u1EE7a h\xE0m s\u1ED1 b\u1EB1ng $${f(r1)}$.`,
            f: `Gi\xE1 tr\u1ECB c\u1EF1c \u0111\u1EA1i c\u1EE7a h\xE0m s\u1ED1 b\u1EB1ng $${f(r2)}$.`,
            why: `$f'$ \u0111\u1ED5i d\u1EA5u t\u1EEB $+$ sang $-$ qua $x=${r1}$ n\xEAn $y_{\\text{C\u0110}}=f(${r1})=${f(r1)}$ (c\xF2n $f(${r2})=${f(r2)}$ l\xE0 gi\xE1 tr\u1ECB c\u1EF1c ti\u1EC3u).`
          },
          {
            t: `Gi\xE1 tr\u1ECB nh\u1ECF nh\u1EA5t c\u1EE7a h\xE0m s\u1ED1 tr\xEAn \u0111o\u1EA1n $[${al};\\,${be}]$ b\u1EB1ng $${mn}$.`,
            f: `Gi\xE1 tr\u1ECB nh\u1ECF nh\u1EA5t c\u1EE7a h\xE0m s\u1ED1 tr\xEAn \u0111o\u1EA1n $[${al};\\,${be}]$ b\u1EB1ng $${sorted[1]}$.`,
            why: `Tr\xEAn $[${al};\\,${be}]$ x\xE9t c\xE1c gi\xE1 tr\u1ECB ${cand.map((c) => `$f(${c.x})=${c.v}$`).join(", ")}. Gi\xE1 tr\u1ECB nh\u1ECF nh\u1EA5t l\xE0 $${mn}$.`
          }
        ], g = tf(r, `Cho h\xE0m s\u1ED1 ${m(`f(x)=${fs}`)}. X\xE9t t\xEDnh \u0111\xFAng/sai c\u1EE7a c\xE1c m\u1EC7nh \u0111\u1EC1 sau:`, items, "", {
          solutionFigure: graphSVG(f, { xmin: r1 - 3, xmax: r2 + 2, ymin: Math.min(-2, f(r2) - 3), ymax: Math.max(2, f(r1) + 3), points: [{ x: r1, y: f(r1) }, { x: r2, y: f(r2) }] })
        });
        return g.check = () => {
          let best = 1 / 0;
          for (let i = 0; i <= 6e3; i++) best = Math.min(best, f(al + (be - al) * i / 6e3));
          let h = 1e-5, der = (f(r1 + h) - f(r1 - h)) / (2 * h);
          return Math.abs(best - mn) < 1e-3 && Math.abs(der) < 1e-4;
        }, g;
      }
    },
    {
      id: "DH-TF-HOP",
      topic: "dao-ham",
      level: "VD",
      type: "tf",
      title: "B\xE0i to\xE1n th\u1EC3 t\xEDch h\u1ED9p l\u1EDBn nh\u1EA5t (\u0111\xFAng/sai)",
      gen(r) {
        let t = r.pick([2, 3, 4, 5]), a = 6 * t, V = (x) => x * (a - 2 * x) ** 2, vmax = V(t), items = [
          {
            t: `Th\u1EC3 t\xEDch h\u1ED9p l\xE0 $V(x)=x(${a}-2x)^2$ v\u1EDBi $0<x<${a / 2}$.`,
            f: `Th\u1EC3 t\xEDch h\u1ED9p l\xE0 $V(x)=x(${a}-x)^2$ v\u1EDBi $0<x<${a}$.`,
            why: `\u0110\xE1y h\u1ED9p l\xE0 h\xECnh vu\xF4ng c\u1EA1nh $${a}-2x$, chi\u1EC1u cao $x$ n\xEAn $V(x)=x(${a}-2x)^2$, \u0111i\u1EC1u ki\u1EC7n $0<x<${a / 2}$.`
          },
          {
            t: `$V'(x)=0$ t\u1EA1i $x=${t}$ thu\u1ED9c kho\u1EA3ng x\xE1c \u0111\u1ECBnh.`,
            f: `$V'(x)=0$ t\u1EA1i $x=${frac(a, 4)}$ thu\u1ED9c kho\u1EA3ng x\xE1c \u0111\u1ECBnh.`,
            why: `$V'(x)=(${a}-2x)^2-4x(${a}-2x)=(${a}-2x)(${a}-6x)$. Tr\xEAn $(0;\\,${a / 2})$, $V'(x)=0\\Leftrightarrow x=${t}$.`
          },
          {
            t: `Th\u1EC3 t\xEDch l\u1EDBn nh\u1EA5t c\u1EE7a h\u1ED9p l\xE0 $${vmax}\\ \\text{cm}^3$.`,
            f: `Th\u1EC3 t\xEDch l\u1EDBn nh\u1EA5t c\u1EE7a h\u1ED9p l\xE0 $${dec(V(a / 4), 2)}\\ \\text{cm}^3$.`,
            why: `$V'$ \u0111\u1ED5i d\u1EA5u t\u1EEB $+$ sang $-$ qua $x=${t}$ n\xEAn $V_{\\max}=V(${t})=${t}\\cdot ${a - 2 * t}^2=${vmax}\\ \\text{cm}^3$.`
          },
          {
            t: `N\u1EBFu c\u1EAFt $x=1$ cm th\xEC th\u1EC3 t\xEDch h\u1ED9p l\xE0 $${(a - 2) ** 2}\\ \\text{cm}^3$.`,
            f: `N\u1EBFu c\u1EAFt $x=1$ cm th\xEC th\u1EC3 t\xEDch h\u1ED9p l\xE0 $${a * a - 4}\\ \\text{cm}^3$.`,
            why: `$V(1)=1\\cdot(${a}-2)^2=${(a - 2) ** 2}\\ \\text{cm}^3$.`
          }
        ], g = tf(
          r,
          `T\u1EEB m\u1ED9t t\u1EA5m b\xECa h\xECnh vu\xF4ng c\u1EA1nh ${m(`${a}`)} cm, ng\u01B0\u1EDDi ta c\u1EAFt b\u1ECF b\u1ED1n h\xECnh vu\xF4ng b\u1EB1ng nhau c\u1EA1nh ${m("x")} (cm) \u1EDF b\u1ED1n g\xF3c r\u1ED3i g\u1EA5p l\u1EA1i th\xE0nh m\u1ED9t chi\u1EBFc h\u1ED9p kh\xF4ng n\u1EAFp (h\xECnh v\u1EBD). X\xE9t t\xEDnh \u0111\xFAng/sai c\u1EE7a c\xE1c m\u1EC7nh \u0111\u1EC1 sau:`,
          items,
          "",
          { figure: boxSheetSVG(`${a} cm`) }
        );
        return g.check = () => {
          let mx = 0;
          for (let i = 1; i < 9e3; i++) mx = Math.max(mx, V(a / 2 * (i / 9e3)));
          return Math.abs(mx - vmax) < 0.01;
        }, g;
      }
    },
    // ======================= NGUYÊN HÀM – TÍCH PHÂN =======================
    {
      id: "TP-NGUYENHAM",
      topic: "tich-phan",
      level: "NB",
      type: "mcq",
      title: "H\u1ECD nguy\xEAn h\xE0m c\u01A1 b\u1EA3n",
      gen(r) {
        if (r.bool()) {
          let a2 = r.intNZ(-3, 3), b2 = r.intNZ(-4, 4), c = r.intNZ(-5, 5), f2 = poly([
            [3 * a2, "x^2"],
            [2 * b2, "x"],
            [c, ""]
          ]), F2 = poly([
            [a2, "x^3"],
            [b2, "x^2"],
            [c, "x"]
          ]), sol2 = `\xC1p d\u1EE5ng $\\displaystyle\\int x^n\\,dx=\\dfrac{x^{n+1}}{n+1}+C$ $(n\\ne -1)$:

$$\\int (${f2})\\,dx = ${3 * a2}\\cdot\\dfrac{x^3}{3} ${signed(2 * b2)}\\cdot\\dfrac{x^2}{2} ${signed(c)}x + C = ${F2} + C.$$`;
          return mcq(
            r,
            `H\u1ECD t\u1EA5t c\u1EA3 c\xE1c nguy\xEAn h\xE0m c\u1EE7a h\xE0m s\u1ED1 ${m(`f(x)=${f2}`)} l\xE0`,
            m(`${F2} + C`),
            [
              m(
                `${poly([
                  [6 * a2, "x"],
                  [2 * b2, ""]
                ])} + C`
              ),
              m(
                `${poly([
                  [3 * a2, "x^3"],
                  [2 * b2, "x^2"],
                  [c, "x"]
                ])} + C`
              ),
              m(
                `${poly([
                  [a2, "x^3"],
                  [b2, "x^2"],
                  [c, ""]
                ])} + C`
              )
            ],
            sol2
          );
        }
        let a = r.int(1, 5), b = r.int(1, 5), f = `${a === 1 ? "" : a}\\cos x - ${b === 1 ? "" : b}\\sin x`, F = (sa2, sb) => `${poly([
          [sa2 * a, "\\sin x"],
          [sb * b, "\\cos x"]
        ])} + C`, sol = `Ta c\xF3 $\\displaystyle\\int \\cos x\\,dx=\\sin x + C$ v\xE0 $\\displaystyle\\int \\sin x\\,dx=-\\cos x + C$.

Do \u0111\xF3 $\\displaystyle\\int (${f})\\,dx = ${a === 1 ? "" : a}\\sin x - ${b === 1 ? "" : b}(-\\cos x) + C = ${F(1, 1)}$.`;
        return mcq(r, `H\u1ECD t\u1EA5t c\u1EA3 c\xE1c nguy\xEAn h\xE0m c\u1EE7a h\xE0m s\u1ED1 ${m(`f(x)=${f}`)} l\xE0`, m(F(1, 1)), [m(F(-1, -1)), m(F(1, -1)), m(F(-1, 1))], sol);
      }
    },
    {
      id: "TP-TINHCHAT",
      topic: "tich-phan",
      level: "NB",
      type: "mcq",
      title: "T\xEDnh ch\u1EA5t t\xEDch ph\xE2n",
      gen(r) {
        let be = r.int(1, 3), A = r.intNZ(-5, 5), B = r.intNZ(-5, 5), p = r.intNZ(-3, 3), q = r.intNZ(-3, 3), ans = p * A + q * B, integrand = poly([
          [p, "f(x)"],
          [q, "g(x)"]
        ]), sol = `Theo t\xEDnh ch\u1EA5t tuy\u1EBFn t\xEDnh c\u1EE7a t\xEDch ph\xE2n:

$$\\int_0^{${be}} \\big[${integrand}\\big]dx = ${p === 1 ? "" : p === -1 ? "-" : p}\\int_0^{${be}} f(x)\\,dx ${q < 0 ? "-" : "+"} ${Math.abs(q) === 1 ? "" : Math.abs(q)}\\int_0^{${be}} g(x)\\,dx = ${p}\\cdot(${A}) ${signed(q)}\\cdot(${B}) = ${ans}.$$`;
        return mcq(
          r,
          `Cho ${m(`\\displaystyle\\int_0^{${be}} f(x)\\,dx = ${A}`)} v\xE0 ${m(`\\displaystyle\\int_0^{${be}} g(x)\\,dx = ${B}`)}. Gi\xE1 tr\u1ECB c\u1EE7a ${m(`\\displaystyle\\int_0^{${be}} \\big[${integrand}\\big]dx`)} b\u1EB1ng`,
          m(ans),
          [m(p * A - q * B), m(A + B), m(p * B + q * A)],
          sol
        );
      }
    },
    {
      id: "TP-DIENTICH",
      topic: "tich-phan",
      level: "TH",
      type: "mcq",
      title: "Di\u1EC7n t\xEDch h\xECnh ph\u1EB3ng",
      gen(r) {
        let k = r.int(2, 6), S = frac(k ** 3, 6), sol = `Ph\u01B0\u01A1ng tr\xECnh ho\xE0nh \u0111\u1ED9 giao \u0111i\u1EC3m: $x^2 = ${k}x \\Leftrightarrow x=0$ ho\u1EB7c $x=${k}$. Tr\xEAn $[0;\\,${k}]$ ta c\xF3 $${k}x \\ge x^2$.

$$S=\\int_0^{${k}} (${k}x - x^2)\\,dx = \\left(\\dfrac{${k}x^2}{2}-\\dfrac{x^3}{3}\\right)\\Bigg|_0^{${k}} = ${frac(k ** 3, 2)} - ${frac(k ** 3, 3)} = ${S}.$$`, g = mcq(
          r,
          `Di\u1EC7n t\xEDch h\xECnh ph\u1EB3ng gi\u1EDBi h\u1EA1n b\u1EDFi parabol ${m("y=x^2")} v\xE0 \u0111\u01B0\u1EDDng th\u1EB3ng ${m(`y=${k}x`)} b\u1EB1ng`,
          m(S),
          [m(frac(k ** 3, 3)), m(frac(k ** 3, 2)), m(frac(k ** 2, 6))],
          sol,
          { figure: graphSVG((x) => x * x, { xmin: -1.5, xmax: k + 1, ymin: -1.5, ymax: k * k + 2, points: [{ x: k, y: k * k }], fname: "y = x\xB2" }).replace("</svg>", "") + linePath(k) }
        );
        return g.check = () => approxEq(simpson((x) => k * x - x * x, 0, k), k ** 3 / 6), g;
      }
    },
    {
      id: "TP-THETICH",
      topic: "tich-phan",
      level: "TH",
      type: "mcq",
      title: "Th\u1EC3 t\xEDch kh\u1ED1i tr\xF2n xoay",
      gen(r) {
        let a = r.int(1, 6), sol = `Th\u1EC3 t\xEDch kh\u1ED1i tr\xF2n xoay khi quay h\xECnh ph\u1EB3ng quanh tr\u1EE5c $Ox$:

$$V=\\pi\\int_0^{${a}} (\\sqrt{x})^2\\,dx=\\pi\\int_0^{${a}} x\\,dx=\\pi\\cdot\\dfrac{x^2}{2}\\Bigg|_0^{${a}}=${frac(a * a, 2, "\\pi")}.$$`, g = mcq(
          r,
          `Cho h\xECnh ph\u1EB3ng ${m("(H)")} gi\u1EDBi h\u1EA1n b\u1EDFi \u0111\u1ED3 th\u1ECB h\xE0m s\u1ED1 ${m("y=\\sqrt{x}")}, tr\u1EE5c ho\xE0nh v\xE0 hai \u0111\u01B0\u1EDDng th\u1EB3ng ${m("x=0")}, ${m(`x=${a}`)}. Th\u1EC3 t\xEDch kh\u1ED1i tr\xF2n xoay t\u1EA1o th\xE0nh khi quay ${m("(H)")} quanh tr\u1EE5c ${m("Ox")} b\u1EB1ng`,
          m(frac(a * a, 2, "\\pi")),
          [m(frac(a * a, 2)), m(frac(a * a, 1, "\\pi")), m(frac(a ** 3, 3, "\\pi"))],
          sol
        );
        return g.check = () => approxEq(Math.PI * simpson((x) => x, 0, a), Math.PI * a * a / 2), g;
      }
    },
    {
      id: "TP-TINH-TP",
      topic: "tich-phan",
      level: "TH",
      type: "sa",
      title: "T\xEDnh t\xEDch ph\xE2n \u0111a th\u1EE9c",
      gen(r) {
        let l = r.int(0, 1), u = l + r.int(1, 2), b = r.int(-4, 4), c = r.int(-4, 5), F = (x) => x ** 3 - b * x * x + c * x, val = F(u) - F(l), integ = poly([
          [3, "x^2"],
          [-2 * b, "x"],
          [c, ""]
        ]), Fs = poly([
          [1, "x^3"],
          [-b, "x^2"],
          [c, "x"]
        ]), sol = `M\u1ED9t nguy\xEAn h\xE0m c\u1EE7a $${integ}$ l\xE0 $F(x)=${Fs}$.

$$\\int_{${l}}^{${u}} (${integ})\\,dx = F(${u})-F(${l}) = ${F(u)} - ${F(l) < 0 ? `(${F(l)})` : F(l)} = ${val}.$$`, g = sa(`T\xEDnh ${m(`\\displaystyle I=\\int_{${l}}^{${u}} \\left(${integ}\\right)dx`)}.`, val, 0, sol);
        return g.check = () => approxEq(simpson((x) => 3 * x * x - 2 * b * x + c, l, u), val), g;
      }
    },
    {
      id: "TP-CONG-PARABOL",
      topic: "tich-phan",
      level: "VD",
      type: "sa",
      title: "Di\u1EC7n t\xEDch c\u1ED5ng parabol",
      gen(r) {
        let w = r.int(2, 4), h = r.pick([3, 4, 5, 6, 8]), S = 4 * w * h / 3;
        need(decText(S, 1).length <= 4);
        let k = frac(h, w * w), sol = `Ch\u1ECDn h\u1EC7 tr\u1EE5c $Oxy$ v\u1EDBi $O$ l\xE0 trung \u0111i\u1EC3m ch\xE2n c\u1ED5ng, tr\u1EE5c $Oy$ l\xE0 tr\u1EE5c \u0111\u1ED1i x\u1EE9ng. Parabol \u0111i qua \u0111\u1EC9nh $(0;\\,${h})$ v\xE0 hai ch\xE2n $(\\pm ${w};\\,0)$ n\xEAn c\xF3 ph\u01B0\u01A1ng tr\xECnh $y=${h}-${k}x^2$.

$$S=\\int_{-${w}}^{${w}}\\left(${h}-${k}x^2\\right)dx = 2\\left(${h}x-${frac(h, 3 * w * w)}x^3\\right)\\Bigg|_0^{${w}} = 2\\left(${h * w}-${frac(h * w, 3)}\\right)=${frac(4 * w * h, 3)}\\approx ${dec(S, 1)}\\ (\\text{m}^2).$$`, g = sa(`M\u1ED9t chi\u1EBFc c\u1ED5ng c\xF3 d\u1EA1ng parabol, kho\u1EA3ng c\xE1ch gi\u1EEFa hai ch\xE2n c\u1ED5ng l\xE0 ${m(`${2 * w}`)} m, chi\u1EC1u cao c\u1EE7a c\u1ED5ng l\xE0 ${m(`${h}`)} m. T\xEDnh di\u1EC7n t\xEDch m\u1EB7t c\u1ED5ng (\u0111\u01A1n v\u1ECB ${m("\\text{m}^2")})${roundNote(1)}.`, S, 1, sol, {
          figure: graphSVG((x) => h - h / (w * w) * x * x, { xmin: -w - 1.5, xmax: w + 1.5, ymin: -1, ymax: h + 1.5, points: [{ x: 0, y: h, guides: !1 }, { x: -w, y: 0, guides: !1 }, { x: w, y: 0, guides: !1 }] })
        });
        return g.check = () => approxEq(simpson((x) => h - h / (w * w) * x * x, -w, w), S), g;
      }
    },
    {
      id: "TP-TF-CHUYENDONG",
      topic: "tich-phan",
      level: "TH",
      type: "tf",
      title: "\u1EE8ng d\u1EE5ng t\xEDch ph\xE2n trong chuy\u1EC3n \u0111\u1ED9ng (\u0111\xFAng/sai)",
      gen(r) {
        let k = r.pick([2, 4, 5, 8, 10]), T = r.int(2, 6), v0 = k * T, v = (t) => v0 - k * t, sStop = k * T * T / 2, items = [
          { t: `\xD4 t\xF4 d\u1EEBng h\u1EB3n sau $${T}$ gi\xE2y k\u1EC3 t\u1EEB l\xFAc \u0111\u1EA1p phanh.`, f: `\xD4 t\xF4 d\u1EEBng h\u1EB3n sau $${T + 1}$ gi\xE2y k\u1EC3 t\u1EEB l\xFAc \u0111\u1EA1p phanh.`, why: `$v(t)=0\\Leftrightarrow ${v0}-${k}t=0\\Leftrightarrow t=${T}$ (gi\xE2y).` },
          { t: `V\u1EADn t\u1ED1c c\u1EE7a \xF4 t\xF4 t\u1EA1i th\u1EDDi \u0111i\u1EC3m $t=1$ gi\xE2y l\xE0 $${v0 - k}$ m/s.`, f: `V\u1EADn t\u1ED1c c\u1EE7a \xF4 t\xF4 t\u1EA1i th\u1EDDi \u0111i\u1EC3m $t=1$ gi\xE2y l\xE0 $${v0 + k}$ m/s.`, why: `$v(1)=${v0}-${k}=${v0 - k}$ (m/s).` },
          {
            t: `Qu\xE3ng \u0111\u01B0\u1EDDng \xF4 t\xF4 \u0111i \u0111\u01B0\u1EE3c t\u1EEB l\xFAc \u0111\u1EA1p phanh \u0111\u1EBFn khi d\u1EEBng h\u1EB3n l\xE0 $${dec(sStop)}$ m.`,
            f: `Qu\xE3ng \u0111\u01B0\u1EDDng \xF4 t\xF4 \u0111i \u0111\u01B0\u1EE3c t\u1EEB l\xFAc \u0111\u1EA1p phanh \u0111\u1EBFn khi d\u1EEBng h\u1EB3n l\xE0 $${dec(2 * sStop)}$ m.`,
            why: `$s=\\displaystyle\\int_0^{${T}}(${v0}-${k}t)\\,dt=\\left(${v0}t-${frac(k, 2)}t^2\\right)\\Big|_0^{${T}}=${dec(sStop)}$ (m).`
          },
          {
            t: `Trong gi\xE2y cu\u1ED1i c\xF9ng tr\u01B0\u1EDBc khi d\u1EEBng, \xF4 t\xF4 \u0111i \u0111\u01B0\u1EE3c $${dec(k / 2)}$ m.`,
            f: `Trong gi\xE2y cu\u1ED1i c\xF9ng tr\u01B0\u1EDBc khi d\u1EEBng, \xF4 t\xF4 \u0111i \u0111\u01B0\u1EE3c $${dec(k)}$ m.`,
            why: `$\\displaystyle\\int_{${T - 1}}^{${T}}(${v0}-${k}t)\\,dt=${v0}\\cdot 1-${frac(k, 2)}\\left(${T}^2-${T - 1}^2\\right)=${dec(k / 2)}$ (m).`
          }
        ], g = tf(r, `M\u1ED9t \xF4 t\xF4 \u0111ang ch\u1EA1y v\u1EDBi v\u1EADn t\u1ED1c ${m(`${v0}`)} m/s th\xEC ng\u01B0\u1EDDi l\xE1i \u0111\u1EA1p phanh; t\u1EEB th\u1EDDi \u0111i\u1EC3m \u0111\xF3 \xF4 t\xF4 chuy\u1EC3n \u0111\u1ED9ng ch\u1EADm d\u1EA7n \u0111\u1EC1u v\u1EDBi v\u1EADn t\u1ED1c ${m(`v(t)=${v0}-${k}t`)} (m/s), trong \u0111\xF3 ${m("t")} l\xE0 th\u1EDDi gian (gi\xE2y) t\xEDnh t\u1EEB l\xFAc \u0111\u1EA1p phanh.`, items, "");
        return g.check = () => approxEq(simpson(v, 0, T), sStop) && approxEq(simpson(v, T - 1, T), k / 2), g;
      }
    },
    // ======================= TOẠ ĐỘ OXYZ =======================
    {
      id: "OXYZ-VECTO",
      topic: "oxyz",
      level: "NB",
      type: "mcq",
      title: "To\u1EA1 \u0111\u1ED9 vect\u01A1",
      gen(r) {
        let A = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], B = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5)], AB = sub(B, A);
        need(AB.some((x) => x !== 0));
        let sol = `$\\overrightarrow{AB}=(x_B-x_A;\\,y_B-y_A;\\,z_B-z_A)=${pt3(AB)}$.`;
        return mcq(
          r,
          `Trong kh\xF4ng gian ${m("Oxyz")}, cho hai \u0111i\u1EC3m ${m(`A${pt3(A)}`)} v\xE0 ${m(`B${pt3(B)}`)}. To\u1EA1 \u0111\u1ED9 vect\u01A1 ${m("\\overrightarrow{AB}")} l\xE0`,
          m(pt3(AB)),
          [m(pt3(sub(A, B))), m(pt3(A.map((x, i) => x + B[i]))), m(pt3([AB[0], A[1] + B[1], AB[2]]))],
          sol
        );
      }
    },
    {
      id: "OXYZ-MATCAU",
      topic: "oxyz",
      level: "NB",
      type: "mcq",
      title: "T\xE2m v\xE0 b\xE1n k\xEDnh m\u1EB7t c\u1EA7u",
      gen(r) {
        let I = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], R = r.int(2, 5);
        need(I.some((x) => x !== 0));
        let eq = `(${shift("x", I[0])})^2+(${shift("y", I[1])})^2+(${shift("z", I[2])})^2=${R * R}`.replace(/\(x\)\^2/g, "x^2").replace(/\(y\)\^2/g, "y^2").replace(/\(z\)\^2/g, "z^2"), neg = I.map((x) => -x), sol = `M\u1EB7t c\u1EA7u $(x-a)^2+(y-b)^2+(z-c)^2=R^2$ c\xF3 t\xE2m $I(a;\\,b;\\,c)$ v\xE0 b\xE1n k\xEDnh $R$.

\u0110\u1ED1i chi\u1EBFu: t\xE2m $I${pt3(I)}$, $R^2=${R * R}\\Rightarrow R=${R}$.`;
        return mcq(
          r,
          `Trong kh\xF4ng gian ${m("Oxyz")}, m\u1EB7t c\u1EA7u ${m(`(S):\\ ${eq}`)} c\xF3 t\xE2m ${m("I")} v\xE0 b\xE1n k\xEDnh ${m("R")} l\xE0`,
          m(`I${pt3(I)},\\ R=${R}`),
          [m(`I${pt3(neg)},\\ R=${R}`), m(`I${pt3(I)},\\ R=${R * R}`), m(`I${pt3(neg)},\\ R=${R * R}`)],
          sol
        );
      }
    },
    {
      id: "OXYZ-MATPHANG",
      topic: "oxyz",
      level: "TH",
      type: "mcq",
      title: "Ph\u01B0\u01A1ng tr\xECnh m\u1EB7t ph\u1EB3ng qua \u0111i\u1EC3m, c\xF3 vect\u01A1 ph\xE1p tuy\u1EBFn",
      gen(r) {
        let M = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], n = [r.intNZ(-3, 3), r.int(-3, 3), r.intNZ(-3, 3)], d = -dot(n, M);
        need(d !== 0 && M.some((x) => x !== 0));
        let sol = `M\u1EB7t ph\u1EB3ng \u0111i qua $M(x_0;y_0;z_0)$ nh\u1EADn $\\vec n=(a;b;c)$ l\xE0m vect\u01A1 ph\xE1p tuy\u1EBFn c\xF3 ph\u01B0\u01A1ng tr\xECnh $a(x-x_0)+b(y-y_0)+c(z-z_0)=0$.

Thay s\u1ED1: $${n[0]}(${shift("x", M[0])}) ${signed(n[1])}(${shift("y", M[1])}) ${signed(n[2])}(${shift("z", M[2])})=0 \\Leftrightarrow ${plane(n[0], n[1], n[2], d)}$.`;
        return mcq(
          r,
          `Trong kh\xF4ng gian ${m("Oxyz")}, m\u1EB7t ph\u1EB3ng \u0111i qua \u0111i\u1EC3m ${m(`M${pt3(M)}`)} v\xE0 c\xF3 vect\u01A1 ph\xE1p tuy\u1EBFn ${m(`\\vec n=${pt3(n)}`)} c\xF3 ph\u01B0\u01A1ng tr\xECnh l\xE0`,
          m(plane(n[0], n[1], n[2], d)),
          [m(plane(n[0], n[1], n[2], -d)), m(plane(M[0], M[1], M[2], -dot(M, n))), m(plane(n[0], n[1], n[2], 0))],
          sol
        );
      }
    },
    {
      id: "OXYZ-KHOANGCACH",
      topic: "oxyz",
      level: "TH",
      type: "mcq",
      title: "Kho\u1EA3ng c\xE1ch t\u1EEB \u0111i\u1EC3m \u0111\u1EBFn m\u1EB7t ph\u1EB3ng",
      gen(r) {
        let n = r.pick([
          [1, 2, 2],
          [2, 1, 2],
          [2, 2, 1],
          [2, 3, 6],
          [1, 4, 8],
          [4, 4, 7]
        ]).map((x) => r.bool() ? x : -x), N = Math.round(Math.sqrt(dot(n, n))), d = r.int(-6, 6), M = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)], num = Math.abs(dot(n, M) + d);
        need(num !== 0);
        let alt = Math.abs(dot(n, M) - d), sol = `$$d\\big(M,(P)\\big)=\\dfrac{|${n[0]}\\cdot(${M[0]}) ${signed(n[1])}\\cdot(${M[1]}) ${signed(n[2])}\\cdot(${M[2]}) ${signed(d)}|}{\\sqrt{${n[0]}^2+${n[1]}^2+${n[2]}^2}}=\\dfrac{${num}}{${N}}${frac(num, N) !== `\\dfrac{${num}}{${N}}` ? `=${frac(num, N)}` : ""}.$$`, g = mcq(
          r,
          `Trong kh\xF4ng gian ${m("Oxyz")}, kho\u1EA3ng c\xE1ch t\u1EEB \u0111i\u1EC3m ${m(`M${pt3(M)}`)} \u0111\u1EBFn m\u1EB7t ph\u1EB3ng ${m(`(P):\\ ${plane(n[0], n[1], n[2], d)}`)} b\u1EB1ng`,
          m(frac(num, N)),
          [m(frac(num, N * N)), m(num), m(frac(alt === num ? num + N : alt, N))],
          sol.replace(/\(\-(\d)\)/g, "(-$1)")
        );
        return g.check = () => {
          let t = (dot(n, M) + d) / dot(n, n), H2 = M.map((x, i) => x - t * n[i]), len = Math.sqrt(dot(sub(M, H2), sub(M, H2)));
          return approxEq(len, num / N) && Math.abs(dot(n, H2) + d) < 1e-9;
        }, g;
      }
    },
    {
      id: "OXYZ-VTCP",
      topic: "oxyz",
      level: "NB",
      type: "mcq",
      title: "Vect\u01A1 ch\u1EC9 ph\u01B0\u01A1ng c\u1EE7a \u0111\u01B0\u1EDDng th\u1EB3ng",
      gen(r) {
        let P = [r.int(-4, 4), r.int(-4, 4), r.int(-4, 4)], u = [r.intNZ(-4, 4), r.intNZ(-4, 4), r.intNZ(-4, 4)];
        need(P.some((x) => x !== 0) && cross(P, u).some((x) => x !== 0));
        let fr = (v, a, den) => `\\dfrac{${shift(v, a)}}{${den}}`, eq = `${fr("x", P[0], u[0])}=${fr("y", P[1], u[1])}=${fr("z", P[2], u[2])}`, sol = `\u0110\u01B0\u1EDDng th\u1EB3ng $\\dfrac{x-x_0}{a}=\\dfrac{y-y_0}{b}=\\dfrac{z-z_0}{c}$ \u0111i qua $M(x_0;y_0;z_0)$ v\xE0 c\xF3 m\u1ED9t vect\u01A1 ch\u1EC9 ph\u01B0\u01A1ng $\\vec u=(a;b;c)$.

V\u1EADy $d$ c\xF3 m\u1ED9t vect\u01A1 ch\u1EC9 ph\u01B0\u01A1ng l\xE0 $\\vec u=${pt3(u)}$; c\xF2n $${pt3(P)}$ l\xE0 to\u1EA1 \u0111\u1ED9 m\u1ED9t \u0111i\u1EC3m thu\u1ED9c $d$.`;
        return mcq(
          r,
          `Trong kh\xF4ng gian ${m("Oxyz")}, cho \u0111\u01B0\u1EDDng th\u1EB3ng ${m(`d:\\ ${eq}`)}. Vect\u01A1 n\xE0o d\u01B0\u1EDBi \u0111\xE2y l\xE0 m\u1ED9t vect\u01A1 ch\u1EC9 ph\u01B0\u01A1ng c\u1EE7a ${m("d")}?`,
          m(`\\vec u=${pt3(u)}`),
          [m(`\\vec u=${pt3(P)}`), m(`\\vec u=${pt3(P.map((x) => -x))}`), m(`\\vec u=${pt3([u[0], u[1], -u[2]])}`)],
          sol
        );
      }
    },
    {
      id: "OXYZ-FLYCAM",
      topic: "oxyz",
      level: "VD",
      type: "sa",
      title: "Kho\u1EA3ng c\xE1ch trong kh\xF4ng gian (th\u1EF1c t\u1EBF)",
      gen(r) {
        let base = r.pick([
          [1, 2, 2],
          [2, 3, 6],
          [1, 4, 8],
          [4, 4, 7],
          [2, 6, 9],
          [6, 6, 7]
        ]), t = r.int(2, 8), perm = r.shuffle(base).map((x) => x * t * (r.bool() ? 1 : -1)), A = [r.int(0, 30), r.int(0, 30), r.int(10, 40)], B = A.map((x, i) => x + perm[i]);
        need(B[2] > 0);
        let D = Math.round(Math.sqrt(dot(base, base))) * t, sol = `$$AB=\\sqrt{(${B[0]}-${A[0]})^2+(${B[1]}-${A[1]})^2+(${B[2]}-${A[2]})^2}=\\sqrt{${perm.map((x) => x * x).join("+")}}=\\sqrt{${D * D}}=${D}\\ (\\text{m}).$$`, g = sa(
          `Trong kh\xF4ng gian v\u1EDBi h\u1EC7 tr\u1EE5c ${m("Oxyz")} (\u0111\u01A1n v\u1ECB tr\xEAn m\u1ED7i tr\u1EE5c l\xE0 m\xE9t), hai chi\u1EBFc flycam \u0111ang \u1EDF v\u1ECB tr\xED ${m(`A${pt3(A)}`)} v\xE0 ${m(`B${pt3(B)}`)}. Kho\u1EA3ng c\xE1ch gi\u1EEFa hai flycam l\xE0 bao nhi\xEAu m\xE9t?`,
          D,
          0,
          sol
        );
        return g.check = () => approxEq(Math.hypot(...sub(B, A)), D), g;
      }
    },
    {
      id: "OXYZ-TF-TAMGIAC",
      topic: "oxyz",
      level: "TH",
      type: "tf",
      title: "Tam gi\xE1c trong kh\xF4ng gian (\u0111\xFAng/sai)",
      gen(r) {
        let A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)], B = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)], C = [r.int(-3, 4), r.int(-3, 4), r.int(-3, 4)], AB = sub(B, A), AC = sub(C, A), nRaw = cross(AB, AC);
        need(nRaw.some((x) => x !== 0));
        let g0 = gcd(gcd(nRaw[0], nRaw[1]), nRaw[2]), n = nRaw.map((x) => x / g0);
        n.find((x) => x !== 0) < 0 && (n = n.map((x) => -x));
        let d = -dot(n, A), ip = dot(AB, AC), N2 = dot(nRaw, nRaw), shiftD = r.pick([1, 2, -1, -2, 3]), items = [
          { t: `$\\overrightarrow{AB}=${pt3(AB)}$.`, f: `$\\overrightarrow{AB}=${pt3(sub(A, B))}$.`, why: `$\\overrightarrow{AB}=B-A=${pt3(AB)}$.` },
          {
            t: `$\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${ip}$.`,
            f: `$\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${ip + r.pick([2, -2, 3])}$.`,
            why: `$\\overrightarrow{AC}=${pt3(AC)}$; $\\overrightarrow{AB}\\cdot\\overrightarrow{AC}=${AB.map((x, i) => `${x < 0 ? `(${x})` : x}\\cdot ${AC[i] < 0 ? `(${AC[i]})` : AC[i]}`).join("+")}=${ip}$.`
          },
          {
            t: `M\u1EB7t ph\u1EB3ng $(ABC)$ c\xF3 ph\u01B0\u01A1ng tr\xECnh $${plane(n[0], n[1], n[2], d)}$.`,
            f: `M\u1EB7t ph\u1EB3ng $(ABC)$ c\xF3 ph\u01B0\u01A1ng tr\xECnh $${plane(n[0], n[1], n[2], d + shiftD)}$.`,
            why: `$\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]=${pt3(nRaw)}$ n\xEAn $(ABC)$ c\xF3 vect\u01A1 ph\xE1p tuy\u1EBFn $\\vec n=${pt3(n)}$ v\xE0 \u0111i qua $A${pt3(A)}$: $${plane(n[0], n[1], n[2], d)}$.`
          },
          {
            t: `Di\u1EC7n t\xEDch tam gi\xE1c $ABC$ b\u1EB1ng $${sqrtFrac(N2, 2)}$.`,
            f: `Di\u1EC7n t\xEDch tam gi\xE1c $ABC$ b\u1EB1ng $${sqrtTex(N2)}$.`,
            why: `$S_{ABC}=\\dfrac12\\left|\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]\\right|=\\dfrac12\\sqrt{${N2}}=${sqrtFrac(N2, 2)}$.`
          }
        ], g = tf(r, `Trong kh\xF4ng gian ${m("Oxyz")}, cho ba \u0111i\u1EC3m ${m(`A${pt3(A)}`)}, ${m(`B${pt3(B)}`)}, ${m(`C${pt3(C)}`)}.`, items, "");
        return g.check = () => {
          let a = Math.hypot(...sub(B, C)), b = Math.hypot(...AC), c = Math.hypot(...AB), s = (a + b + c) / 2, heron = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
          return Math.abs(heron - Math.sqrt(N2) / 2) < 1e-6 && [A, B, C].every((P) => dot(n, P) + d === 0);
        }, g;
      }
    },
    // ======================= THỐNG KÊ =======================
    {
      id: "TK-KHOANGBT",
      topic: "thong-ke",
      level: "NB",
      type: "mcq",
      title: "Kho\u1EA3ng bi\u1EBFn thi\xEAn c\u1EE7a m\u1EABu gh\xE9p nh\xF3m",
      gen(r) {
        let g = groupedData(r, [2, 5, 10], [10, 20, 30, 40, 150]), R = 5 * g.w, sol = `Kho\u1EA3ng bi\u1EBFn thi\xEAn c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m b\u1EB1ng hi\u1EC7u gi\u1EEFa \u0111\u1EA7u m\xFAt ph\u1EA3i c\u1EE7a nh\xF3m cu\u1ED1i v\xE0 \u0111\u1EA7u m\xFAt tr\xE1i c\u1EE7a nh\xF3m \u0111\u1EA7u: $R=${g.s + 5 * g.w}-${g.s}=${R}$.`;
        return mcq(
          r,
          "K\u1EBFt qu\u1EA3 kh\u1EA3o s\xE1t th\u1EDDi gian (ph\xFAt) t\u1EF1 h\u1ECDc m\u1ED7i ng\xE0y c\u1EE7a m\u1ED9t nh\xF3m h\u1ECDc sinh \u0111\u01B0\u1EE3c cho trong b\u1EA3ng sau. Kho\u1EA3ng bi\u1EBFn thi\xEAn c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m n\xE0y l\xE0",
          m(R),
          [m(4 * g.w), m(g.w), m(3 * g.w)],
          sol,
          { table: g.table }
        );
      }
    },
    {
      id: "TK-TRUNGBINH",
      topic: "thong-ke",
      level: "TH",
      type: "mcq",
      title: "S\u1ED1 trung b\xECnh c\u1EE7a m\u1EABu gh\xE9p nh\xF3m",
      gen(r) {
        let g = groupedData(r, [2, 5, 10], [10, 20, 40, 150]), opts = [round(g.mean, 2), round(g.mean - g.w / 2, 2), round(g.mean + g.w / 2, 2), round(g.mean + g.w, 2)], sol = `Gi\xE1 tr\u1ECB \u0111\u1EA1i di\u1EC7n c\xE1c nh\xF3m: ${g.mids.map((x) => `$${dec(x)}$`).join("; ")}. C\u1EE1 m\u1EABu $n=${g.f.join("+")}=${g.n}$.

$$\\bar x=\\dfrac{${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}}{${g.n}}\\approx ${dec(g.mean)}.$$`;
        return mcq(r, "Cho m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m v\u1EC1 th\u1EDDi gian (ph\xFAt) s\u1EED d\u1EE5ng \u0111i\u1EC7n tho\u1EA1i m\u1ED7i ng\xE0y c\u1EE7a m\u1ED9t nh\xF3m h\u1ECDc sinh nh\u01B0 b\u1EA3ng sau. S\u1ED1 trung b\xECnh c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u (l\xE0m tr\xF2n \u0111\u1EBFn h\xE0ng ph\u1EA7n tr\u0103m) l\xE0", m(dec(opts[0])), opts.slice(1).map((x) => m(dec(x))), sol, { table: g.table });
      }
    },
    {
      id: "TK-TF-GHEPNHOM",
      topic: "thong-ke",
      level: "TH",
      type: "tf",
      title: "C\xE1c s\u1ED1 \u0111\u1EB7c tr\u01B0ng c\u1EE7a m\u1EABu gh\xE9p nh\xF3m (\u0111\xFAng/sai)",
      gen(r) {
        let g = groupedData(r, [2, 5, 10], [10, 20, 40, 150], 2, 14), mx = Math.max(...g.f);
        need(g.f.filter((x) => x === mx).length === 1);
        let im = g.f.indexOf(mx), other = (im + r.int(1, 4)) % 5, q = g.n / 4, cum = 0, k = 0;
        for (; cum + g.f[k] < q; )
          cum += g.f[k], k++;
        let Q1 = g.lows[k] + (q - cum) / g.f[k] * g.w, grp = (i) => `[${g.lows[i]};\\,${g.lows[i] + g.w})`, items = [
          { t: `C\u1EE1 m\u1EABu l\xE0 $n=${g.n}$.`, f: `C\u1EE1 m\u1EABu l\xE0 $n=${g.n + r.int(1, 3)}$.`, why: `$n=${g.f.join("+")}=${g.n}$.` },
          { t: `Nh\xF3m ch\u1EE9a m\u1ED1t l\xE0 $${grp(im)}$.`, f: `Nh\xF3m ch\u1EE9a m\u1ED1t l\xE0 $${grp(other)}$.`, why: `Nh\xF3m $${grp(im)}$ c\xF3 t\u1EA7n s\u1ED1 l\u1EDBn nh\u1EA5t ($${mx}$) n\xEAn l\xE0 nh\xF3m ch\u1EE9a m\u1ED1t.` },
          {
            t: `S\u1ED1 trung b\xECnh c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u x\u1EA5p x\u1EC9 $${dec(g.mean)}$.`,
            f: `S\u1ED1 trung b\xECnh c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u x\u1EA5p x\u1EC9 $${dec(g.mean + g.w / 2)}$.`,
            why: `$\\bar x=\\dfrac{${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}}{${g.n}}\\approx ${dec(g.mean)}$.`
          },
          {
            t: `T\u1EE9 ph\xE2n v\u1ECB th\u1EE9 nh\u1EA5t $Q_1\\approx ${dec(Q1)}$.`,
            f: `T\u1EE9 ph\xE2n v\u1ECB th\u1EE9 nh\u1EA5t $Q_1\\approx ${dec(Q1 + g.w / 2)}$.`,
            why: `$\\dfrac n4=${dec(q)}$. ${k === 0 ? `Nh\xF3m \u0111\u1EA7u ti\xEAn c\xF3 t\u1EA7n s\u1ED1 $${g.f[0]}\\ge ${dec(q)}$` : `T\u1EA7n s\u1ED1 t\xEDch lu\u1EF9 \u0111\u1EBFn h\u1EBFt nh\xF3m th\u1EE9 ${k} l\xE0 $${cum}<${dec(q)}$, \u0111\u1EBFn h\u1EBFt nh\xF3m th\u1EE9 ${k + 1} l\xE0 $${cum + g.f[k]}\\ge ${dec(q)}$`} n\xEAn $Q_1$ thu\u1ED9c nh\xF3m $${grp(k)}$.

$Q_1=${g.lows[k]}+\\dfrac{${dec(q)}-${cum}}{${g.f[k]}}\\cdot ${g.w}\\approx ${dec(Q1)}$.`
          }
        ];
        need(dec(Q1) !== dec(Q1 + g.w / 2) && dec(g.mean) !== dec(g.mean + g.w / 2));
        let res = tf(r, "B\u1EA3ng sau th\u1ED1ng k\xEA th\u1EDDi gian (ph\xFAt) \u0111i t\u1EEB nh\xE0 \u0111\u1EBFn tr\u01B0\u1EDDng c\u1EE7a m\u1ED9t nh\xF3m h\u1ECDc sinh. X\xE9t t\xEDnh \u0111\xFAng/sai c\u1EE7a c\xE1c m\u1EC7nh \u0111\u1EC1 (c\xE1c gi\xE1 tr\u1ECB g\u1EA7n \u0111\xFAng \u0111\u01B0\u1EE3c l\xE0m tr\xF2n \u0111\u1EBFn h\xE0ng ph\u1EA7n tr\u0103m).", items, "", { table: g.table });
        return res.check = () => {
          let c2 = 0;
          for (let i = 0; i < 5; i++) {
            if (c2 + g.f[i] >= q) return Math.abs(g.lows[i] + (q - c2) * g.w / g.f[i] - Q1) < 1e-9 && Q1 >= g.lows[i] && Q1 <= g.lows[i] + g.w;
            c2 += g.f[i];
          }
          return !1;
        }, res;
      }
    },
    {
      id: "TK-DOLECHCHUAN",
      topic: "thong-ke",
      level: "VD",
      type: "sa",
      title: "\u0110\u1ED9 l\u1EC7ch chu\u1EA9n c\u1EE7a m\u1EABu gh\xE9p nh\xF3m",
      gen(r) {
        let g = groupedData(r, [2, 3, 4], [10, 20, 30, 50]), ex2 = g.f.reduce((a, fi, i) => a + fi * g.mids[i] ** 2, 0) / g.n, v = ex2 - g.mean ** 2, sd = Math.sqrt(v);
        need(decText(sd, 2).length <= 4);
        let sol = `Gi\xE1 tr\u1ECB \u0111\u1EA1i di\u1EC7n: ${g.mids.map((x) => `$${dec(x)}$`).join("; ")}; $n=${g.n}$.

$\\bar x=\\dfrac{1}{${g.n}}\\left(${g.f.map((fi, i) => `${fi}\\cdot ${dec(g.mids[i])}`).join("+")}\\right)\\approx ${dec(g.mean, 4)}$.

$s^2=\\dfrac{1}{n}\\sum n_i x_i^2-\\bar x^2\\approx ${dec(ex2, 4)}-${dec(g.mean, 4)}^2\\approx ${dec(v, 4)}$.

$s=\\sqrt{s^2}\\approx ${dec(sd, 2)}$.`, res = sa(`Cho m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m v\u1EC1 chi\u1EC1u d\xE0i (cm) c\u1EE7a m\u1ED9t s\u1ED1 chi\u1EBFc l\xE1 nh\u01B0 b\u1EA3ng sau. T\xEDnh \u0111\u1ED9 l\u1EC7ch chu\u1EA9n c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u${roundNote(2)}.`, sd, 2, sol, { table: g.table });
        return res.check = () => {
          let v2 = g.f.reduce((a, fi, i) => a + fi * (g.mids[i] - g.mean) ** 2, 0) / g.n;
          return approxEq(Math.sqrt(v2), sd);
        }, res;
      }
    },
    // ======================= XÁC SUẤT =======================
    {
      id: "XS-DIEUKIEN",
      topic: "xac-suat",
      level: "TH",
      type: "mcq",
      title: "X\xE1c su\u1EA5t c\xF3 \u0111i\u1EC1u ki\u1EC7n",
      gen(r) {
        let pa = r.pick([40, 50, 60, 80]), t = r.pick([25, 50, 75]), pab = pa * t / 100;
        need(Number.isInteger(pab));
        let pbChoices = [pab + 10, pab + 20, pab + 30, pab + 40].filter((pb2) => pb2 <= 100 && pa + pb2 - pab <= 100 && pb2 !== pa);
        need(pbChoices.length > 0);
        let pb = r.pick(pbChoices), P = (n, d) => n * 100 % d === 0 ? dec(n / d) : frac(n, d), askBA = r.bool(), [num, den] = askBA ? [pab, pa] : [pab, pb], sol = askBA ? `$P(B\\mid A)=\\dfrac{P(A\\cap B)}{P(A)}=\\dfrac{${dec(pab / 100)}}{${dec(pa / 100)}}=${P(pab, pa)}$.` : `$P(A\\mid B)=\\dfrac{P(A\\cap B)}{P(B)}=\\dfrac{${dec(pab / 100)}}{${dec(pb / 100)}}=${P(pab, pb)}$.`, wrongs = askBA ? [P(pab, pb), dec(pa * pb / 1e4, 4), P(pa, 100)] : [P(pab, pa), dec(pa * pb / 1e4, 4), P(pb, 100)];
        return mcq(
          r,
          `Cho hai bi\u1EBFn c\u1ED1 ${m("A")}, ${m("B")} v\u1EDBi ${m(`P(A)=${dec(pa / 100)}`)}, ${m(`P(B)=${dec(pb / 100)}`)} v\xE0 ${m(`P(A\\cap B)=${dec(pab / 100)}`)}. Gi\xE1 tr\u1ECB c\u1EE7a ${m(askBA ? "P(B\\mid A)" : "P(A\\mid B)")} b\u1EB1ng`,
          m(P(num, den)),
          wrongs.map(m),
          sol
        );
      }
    },
    {
      id: "XS-TF-TOANPHAN",
      topic: "xac-suat",
      level: "VD",
      type: "tf",
      title: "C\xF4ng th\u1EE9c x\xE1c su\u1EA5t to\xE0n ph\u1EA7n v\xE0 Bayes (\u0111\xFAng/sai)",
      gen(r) {
        let al = r.pick([40, 55, 60, 70]), p1 = r.pick([2, 3, 4, 5]), p2 = r.pick([1, 2, 6]);
        need(p1 !== p2);
        let PD = (al * p1 + (100 - al) * p2) / 1e4, post = al * p1 / (al * p1 + (100 - al) * p2), wrongPost = post + (post < 0.85 ? 0.1 : -0.1), avg = (p1 + p2) / 200;
        need(Math.abs(avg - PD) > 1e-9);
        let items = [
          { t: `X\xE1c su\u1EA5t \u0111\u1EC3 s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn do m\xE1y I s\u1EA3n xu\u1EA5t l\xE0 $${dec(al / 100)}$.`, f: `X\xE1c su\u1EA5t \u0111\u1EC3 s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn do m\xE1y I s\u1EA3n xu\u1EA5t l\xE0 $${dec((100 - al) / 100)}$.`, why: `M\xE1y I s\u1EA3n xu\u1EA5t $${al}\\%$ t\u1ED5ng s\u1ED1 s\u1EA3n ph\u1EA9m n\xEAn $P(A)=${dec(al / 100)}$.` },
          {
            t: `X\xE1c su\u1EA5t \u0111\u1EC3 s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn l\xE0 ph\u1EBF ph\u1EA9m b\u1EB1ng $${dec(PD, 4)}$.`,
            f: `X\xE1c su\u1EA5t \u0111\u1EC3 s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn l\xE0 ph\u1EBF ph\u1EA9m b\u1EB1ng $${dec(avg, 4)}$.`,
            why: `G\u1ECDi $A$: "s\u1EA3n ph\u1EA9m do m\xE1y I s\u1EA3n xu\u1EA5t", $D$: "s\u1EA3n ph\u1EA9m l\xE0 ph\u1EBF ph\u1EA9m". Theo c\xF4ng th\u1EE9c x\xE1c su\u1EA5t to\xE0n ph\u1EA7n: $P(D)=P(A)P(D\\mid A)+P(\\bar A)P(D\\mid\\bar A)=${dec(al / 100)}\\cdot ${dec(p1 / 100)}+${dec((100 - al) / 100)}\\cdot ${dec(p2 / 100)}=${dec(PD, 4)}$.`
          },
          {
            t: `Bi\u1EBFt s\u1EA3n ph\u1EA9m do m\xE1y II s\u1EA3n xu\u1EA5t, x\xE1c su\u1EA5t n\xF3 l\xE0 ph\u1EBF ph\u1EA9m b\u1EB1ng $${dec(p2 / 100)}$.`,
            f: `Bi\u1EBFt s\u1EA3n ph\u1EA9m do m\xE1y II s\u1EA3n xu\u1EA5t, x\xE1c su\u1EA5t n\xF3 l\xE0 ph\u1EBF ph\u1EA9m b\u1EB1ng $${dec((100 - al) * p2 / 1e4, 4)}$.`,
            why: `\u0110\xE2y l\xE0 x\xE1c su\u1EA5t c\xF3 \u0111i\u1EC1u ki\u1EC7n $P(D\\mid\\bar A)=${dec(p2 / 100)}$ (t\u1EC9 l\u1EC7 ph\u1EBF ph\u1EA9m c\u1EE7a m\xE1y II).`
          },
          {
            t: `Bi\u1EBFt s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn l\xE0 ph\u1EBF ph\u1EA9m, x\xE1c su\u1EA5t n\xF3 do m\xE1y I s\u1EA3n xu\u1EA5t x\u1EA5p x\u1EC9 $${dec(post)}$.`,
            f: `Bi\u1EBFt s\u1EA3n ph\u1EA9m \u0111\u01B0\u1EE3c ch\u1ECDn l\xE0 ph\u1EBF ph\u1EA9m, x\xE1c su\u1EA5t n\xF3 do m\xE1y I s\u1EA3n xu\u1EA5t x\u1EA5p x\u1EC9 $${dec(wrongPost)}$.`,
            why: `Theo c\xF4ng th\u1EE9c Bayes: $P(A\\mid D)=\\dfrac{P(A)P(D\\mid A)}{P(D)}=\\dfrac{${dec(al / 100)}\\cdot ${dec(p1 / 100)}}{${dec(PD, 4)}}\\approx ${dec(post)}$.`
          }
        ];
        need(dec(post) !== dec(wrongPost));
        let g = tf(r, `M\u1ED9t nh\xE0 m\xE1y c\xF3 hai m\xE1y I v\xE0 II. M\xE1y I s\u1EA3n xu\u1EA5t ${m(`${al}\\%`)} t\u1ED5ng s\u1ED1 s\u1EA3n ph\u1EA9m v\u1EDBi t\u1EC9 l\u1EC7 ph\u1EBF ph\u1EA9m ${m(`${p1}\\%`)}; m\xE1y II s\u1EA3n xu\u1EA5t ph\u1EA7n c\xF2n l\u1EA1i v\u1EDBi t\u1EC9 l\u1EC7 ph\u1EBF ph\u1EA9m ${m(`${p2}\\%`)}. Ch\u1ECDn ng\u1EABu nhi\xEAn m\u1ED9t s\u1EA3n ph\u1EA9m c\u1EE7a nh\xE0 m\xE1y.`, items, "");
        return g.check = () => {
          let nI = al * 100, nII = (100 - al) * 100, dI = nI * p1 / 100, dII = nII * p2 / 100;
          return approxEq((dI + dII) / 1e4, PD) && approxEq(dI / (dI + dII), post);
        }, g;
      }
    },
    {
      id: "XS-BAYES-TN",
      topic: "xac-suat",
      level: "VD",
      type: "sa",
      title: "Bayes: bi\u1EBFt \u0111\xE1p \xE1n hay \u0111o\xE1n m\xF2",
      gen(r) {
        let p = r.pick([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80]), k = r.pick([4, 4, 5]), post = p / (p + (100 - p) / k), gk = 1 / k, sol = `G\u1ECDi $K$: "h\u1ECDc sinh bi\u1EBFt \u0111\xE1p \xE1n", $D$: "h\u1ECDc sinh tr\u1EA3 l\u1EDDi \u0111\xFAng". $P(K)=${dec(p / 100)}$, $P(\\bar K)=${dec(1 - p / 100)}$, $P(D\\mid K)=1$, $P(D\\mid\\bar K)=\\dfrac{1}{${k}}=${dec(gk)}$.

$P(D)=${dec(p / 100)}\\cdot 1+${dec(1 - p / 100)}\\cdot ${dec(gk)}=${dec(p / 100 + (1 - p / 100) / k, 4)}$.

$P(K\\mid D)=\\dfrac{P(K)P(D\\mid K)}{P(D)}=\\dfrac{${dec(p / 100)}}{${dec(p / 100 + (1 - p / 100) / k, 4)}}\\approx ${dec(post)}$.`, g = sa(
          `Trong m\u1ED9t c\xE2u h\u1ECFi tr\u1EAFc nghi\u1EC7m c\xF3 ${k} ph\u01B0\u01A1ng \xE1n (ch\u1EC9 1 ph\u01B0\u01A1ng \xE1n \u0111\xFAng), m\u1ED9t h\u1ECDc sinh bi\u1EBFt \u0111\xE1p \xE1n v\u1EDBi x\xE1c su\u1EA5t ${m(dec(p / 100))}; n\u1EBFu kh\xF4ng bi\u1EBFt, h\u1ECDc sinh ch\u1ECDn ng\u1EABu nhi\xEAn m\u1ED9t ph\u01B0\u01A1ng \xE1n. Bi\u1EBFt h\u1ECDc sinh \u0111\xE3 tr\u1EA3 l\u1EDDi \u0111\xFAng, t\xEDnh x\xE1c su\u1EA5t h\u1ECDc sinh \u0111\xF3 th\u1EF1c s\u1EF1 bi\u1EBFt \u0111\xE1p \xE1n${roundNote(2)}.`,
          post,
          2,
          sol
        );
        return g.check = () => {
          let know = p * k, guessRight = 100 - p;
          return approxEq(know / (know + guessRight), post);
        }, g;
      }
    },
    {
      id: "XS-TOHOP",
      topic: "xac-suat",
      level: "TH",
      type: "sa",
      title: "X\xE1c su\u1EA5t c\u1ED5 \u0111i\u1EC3n d\xF9ng t\u1ED5 h\u1EE3p",
      gen(r) {
        let a = r.int(3, 7), b = r.int(3, 7), k = r.pick([2, 3]), total = comb(a + b, k), atLeast = r.bool(), fav = atLeast ? total - comb(b, k) : a * comb(b, k - 1), P = fav / total, sol = atLeast ? `$n(\\Omega)=C_{${a + b}}^{${k}}=${total}$. Bi\u1EBFn c\u1ED1 \u0111\u1ED1i: "kh\xF4ng c\xF3 bi \u0111\u1ECF" c\xF3 $C_{${b}}^{${k}}=${comb(b, k)}$ c\xE1ch.

$P=1-\\dfrac{${comb(b, k)}}{${total}}=\\dfrac{${fav}}{${total}}\\approx ${dec(P)}$.` : `$n(\\Omega)=C_{${a + b}}^{${k}}=${total}$. Ch\u1ECDn \u0111\xFAng 1 bi \u0111\u1ECF v\xE0 ${k - 1} bi xanh: $C_{${a}}^{1}\\cdot C_{${b}}^{${k - 1}}=${a}\\cdot ${comb(b, k - 1)}=${fav}$ c\xE1ch.

$P=\\dfrac{${fav}}{${total}}\\approx ${dec(P)}$.`, g = sa(
          `M\u1ED9t h\u1ED9p c\xF3 ${m(a)} vi\xEAn bi \u0111\u1ECF v\xE0 ${m(b)} vi\xEAn bi xanh (c\xE1c vi\xEAn bi kh\xE1c nhau). L\u1EA5y ng\u1EABu nhi\xEAn \u0111\u1ED3ng th\u1EDDi ${m(k)} vi\xEAn bi. T\xEDnh x\xE1c su\u1EA5t \u0111\u1EC3 ${atLeast ? "c\xF3 \xEDt nh\u1EA5t 1 vi\xEAn bi \u0111\u1ECF" : "c\xF3 \u0111\xFAng 1 vi\xEAn bi \u0111\u1ECF"}${roundNote(2)}.`,
          P,
          2,
          sol
        );
        return g.check = () => {
          let n = a + b, cnt = 0, tot = 0;
          for (let mask = 0; mask < 1 << n; mask++) {
            let bits = 0, red = 0;
            for (let i = 0; i < n; i++)
              mask & 1 << i && (bits++, i < a && red++);
            bits === k && (tot++, (atLeast ? red >= 1 : red === 1) && cnt++);
          }
          return tot === total && cnt === fav;
        }, g;
      }
    },
    // ======================= MŨ – LOGARIT =======================
    {
      id: "ML-LOGARIT",
      topic: "mu-log",
      level: "NB",
      type: "mcq",
      title: "T\xEDnh gi\xE1 tr\u1ECB logarit",
      gen(r) {
        let k = r.int(2, 4), mm = r.int(1, 9);
        need(mm !== k);
        let sol = `V\u1EDBi $a>0,\\ a\\ne 1$: $\\log_{a^{k}} a^{m}=\\dfrac{m}{k}\\log_a a=\\dfrac{m}{k}$.

V\u1EADy $\\log_{a^{${k}}} a^{${mm}}=${frac(mm, k)}$.`;
        return mcq(r, `V\u1EDBi ${m("a")} l\xE0 s\u1ED1 th\u1EF1c d\u01B0\u01A1ng tu\u1EF3 \xFD kh\xE1c ${m(1)}, gi\xE1 tr\u1ECB c\u1EE7a ${m(`\\log_{a^{${k}}}\\left(a^{${mm}}\\right)`)} b\u1EB1ng`, m(frac(mm, k)), [m(frac(k, mm)), m(mm * k), m(mm - k)], sol);
      }
    },
    {
      id: "ML-BPT-MU",
      topic: "mu-log",
      level: "TH",
      type: "mcq",
      title: "B\u1EA5t ph\u01B0\u01A1ng tr\xECnh m\u0169 c\u01A1 b\u1EA3n",
      gen(r) {
        let base = r.pick([
          { t: "2", gt1: !0 },
          { t: "3", gt1: !0 },
          { t: "5", gt1: !0 },
          { t: "\\left(\\dfrac{1}{2}\\right)", gt1: !1 },
          { t: "\\left(\\dfrac{1}{3}\\right)", gt1: !1 }
        ]), p = r.int(-3, 3), q = r.int(-2, 3), strict = r.bool(), c = p + q, rel = strict ? ">" : "\\ge", sets = {
          geC: `[${c};\\,+\\infty)`,
          gtC: `(${c};\\,+\\infty)`,
          leC: `(-\\infty;\\,${c}]`,
          ltC: `(-\\infty;\\,${c})`
        }, correct = base.gt1 ? strict ? sets.gtC : sets.geC : strict ? sets.ltC : sets.leC, wrong = Object.values(sets).filter((s) => s !== correct), sol = base.gt1 ? `V\xEC c\u01A1 s\u1ED1 l\u1EDBn h\u01A1n $1$ n\xEAn h\xE0m s\u1ED1 m\u0169 \u0111\u1ED3ng bi\u1EBFn, b\u1EA5t ph\u01B0\u01A1ng tr\xECnh t\u01B0\u01A1ng \u0111\u01B0\u01A1ng $${shift("x", p)} ${rel} ${q}\\Leftrightarrow x ${rel} ${c}$.

T\u1EADp nghi\u1EC7m $S=${correct}$.` : `V\xEC c\u01A1 s\u1ED1 thu\u1ED9c $(0;1)$ n\xEAn h\xE0m s\u1ED1 m\u0169 ngh\u1ECBch bi\u1EBFn, b\u1EA5t ph\u01B0\u01A1ng tr\xECnh t\u01B0\u01A1ng \u0111\u01B0\u01A1ng $${shift("x", p)} ${strict ? "<" : "\\le"} ${q}\\Leftrightarrow x ${strict ? "<" : "\\le"} ${c}$ (\u0111\u1ED5i chi\u1EC1u b\u1EA5t \u0111\u1EB3ng th\u1EE9c).

T\u1EADp nghi\u1EC7m $S=${correct}$.`;
        return mcq(r, `T\u1EADp nghi\u1EC7m c\u1EE7a b\u1EA5t ph\u01B0\u01A1ng tr\xECnh ${m(`${base.t}^{${shift("x", p)}} ${rel} ${base.t}^{${q}}`)} l\xE0`, m(correct), wrong.map(m), sol);
      }
    },
    {
      id: "ML-DAOHAM-LOG",
      topic: "mu-log",
      level: "NB",
      type: "mcq",
      title: "\u0110\u1EA1o h\xE0m h\xE0m logarit",
      gen(r) {
        let b = r.pick([2, 3, 5, 7]), sol = `C\xF4ng th\u1EE9c: $(\\log_a x)'=\\dfrac{1}{x\\ln a}$ v\u1EDBi $x>0$.

V\u1EADy $y'=\\dfrac{1}{x\\ln ${b}}$.`;
        return mcq(r, `\u0110\u1EA1o h\xE0m c\u1EE7a h\xE0m s\u1ED1 ${m(`y=\\log_{${b}} x`)} tr\xEAn kho\u1EA3ng ${m("(0;\\,+\\infty)")} l\xE0`, m(`y'=\\dfrac{1}{x\\ln ${b}}`), [m(`y'=\\dfrac{\\ln ${b}}{x}`), m("y'=\\dfrac{1}{x}"), m(`y'=x\\ln ${b}`)], sol);
      }
    },
    {
      id: "ML-LAIKEP",
      topic: "mu-log",
      level: "VD",
      type: "sa",
      title: "L\xE3i k\xE9p \u2013 s\u1ED1 n\u0103m t\u1ED1i thi\u1EC3u",
      gen(r) {
        let rate = r.pick([5, 6, 6.5, 7, 7.5, 8]), k = r.pick([1.5, 2]), A = r.pick([100, 200, 500]), q = 1 + rate / 100, n = Math.ceil(Math.log(k) / Math.log(q));
        need(Math.pow(q, n) >= k && Math.pow(q, n - 1) < k);
        let sol = `Sau $n$ n\u0103m s\u1ED1 ti\u1EC1n l\xE0 $T_n=${A}\\cdot(1+${dec(rate / 100, 3)})^n$ (tri\u1EC7u \u0111\u1ED3ng).

$T_n\\ge ${dec(A * k)}\\Leftrightarrow ${dec(q, 3)}^n\\ge ${dec(k)}\\Leftrightarrow n\\ge \\log_{${dec(q, 3)}} ${dec(k)}\\approx ${dec(Math.log(k) / Math.log(q), 3)}$.

V\xEC $n$ nguy\xEAn d\u01B0\u01A1ng n\xEAn $n_{\\min}=${n}$ (ki\u1EC3m tra: $${dec(q, 3)}^{${n - 1}}\\approx ${dec(Math.pow(q, n - 1), 3)}<${dec(k)}$, $${dec(q, 3)}^{${n}}\\approx ${dec(Math.pow(q, n), 3)}\\ge ${dec(k)}$).`;
        return sa(
          `B\xE1c An g\u1EEDi ${m(A)} tri\u1EC7u \u0111\u1ED3ng v\xE0o ng\xE2n h\xE0ng v\u1EDBi l\xE3i su\u1EA5t ${m(`${dec(rate, 1)}\\%`)}/n\u0103m theo h\xECnh th\u1EE9c l\xE3i k\xE9p (ti\u1EC1n l\xE3i m\u1ED7i n\u0103m \u0111\u01B0\u1EE3c nh\u1EADp v\xE0o v\u1ED1n). H\u1ECFi sau \xEDt nh\u1EA5t bao nhi\xEAu n\u0103m b\xE1c An nh\u1EADn \u0111\u01B0\u1EE3c s\u1ED1 ti\u1EC1n (c\u1EA3 v\u1ED1n l\u1EABn l\xE3i) kh\xF4ng \xEDt h\u01A1n ${m(dec(A * k))} tri\u1EC7u \u0111\u1ED3ng? (Gi\u1EA3 s\u1EED l\xE3i su\u1EA5t kh\xF4ng \u0111\u1ED5i v\xE0 b\xE1c kh\xF4ng r\xFAt ti\u1EC1n.)`,
          n,
          0,
          sol
        );
      }
    },
    // ======================= HÌNH HỌC KHÔNG GIAN =======================
    {
      id: "HK-THETICH-CHOP",
      topic: "hhkg",
      level: "TH",
      type: "mcq",
      title: "Th\u1EC3 t\xEDch kh\u1ED1i ch\xF3p",
      gen(r) {
        let k = r.int(1, 3), mm = r.int(1, 3), km = k * mm, AD = mm === 1 ? "a" : `${mm}a`, SA = k === 1 ? "a" : `${k}a`, base = mm === 1 ? "h\xECnh vu\xF4ng c\u1EA1nh $a$" : `h\xECnh ch\u1EEF nh\u1EADt v\u1EDBi $AB=a$, $AD=${AD}$`, sol = `Di\u1EC7n t\xEDch \u0111\xE1y $S_{ABCD}=AB\\cdot AD=a\\cdot ${AD}=${frac(mm, 1, "a^2")}$. V\xEC $SA\\perp(ABCD)$ n\xEAn chi\u1EC1u cao l\xE0 $SA=${SA}$.

$V=\\dfrac13 S_{ABCD}\\cdot SA=\\dfrac13\\cdot ${frac(mm, 1, "a^2")}\\cdot ${SA}=${frac(km, 3, "a^3")}$.`;
        return mcq(
          r,
          `Cho h\xECnh ch\xF3p ${m("S.ABCD")} c\xF3 \u0111\xE1y ${base}, ${m("SA")} vu\xF4ng g\xF3c v\u1EDBi m\u1EB7t ph\u1EB3ng \u0111\xE1y v\xE0 ${m(`SA=${SA}`)}. Th\u1EC3 t\xEDch kh\u1ED1i ch\xF3p ${m("S.ABCD")} b\u1EB1ng`,
          m(frac(km, 3, "a^3")),
          [m(frac(km, 1, "a^3")), m(frac(km, 6, "a^3")), m(frac(km, 2, "a^3"))],
          sol,
          { figure: pyramidSVG({ labels: { SA, AB: "a", AD } }) }
        );
      }
    },
    {
      id: "HK-GOC-LAPPHUONG",
      topic: "hhkg",
      level: "TH",
      type: "mcq",
      title: "G\xF3c gi\u1EEFa hai \u0111\u01B0\u1EDDng th\u1EB3ng trong h\xECnh l\u1EADp ph\u01B0\u01A1ng",
      gen(r) {
        let cases = [
          { l1: "AC", l2: "A'D'", ans: 45, why: "$A'D'\\parallel AD$ n\xEAn $(AC,A'D')=(AC,AD)=\\widehat{CAD}=45^\\circ$ (\u0111\u01B0\u1EDDng ch\xE9o h\xECnh vu\xF4ng t\u1EA1o v\u1EDBi c\u1EA1nh g\xF3c $45^\\circ$)." },
          { l1: "AB'", l2: "CD'", ans: 90, why: "$CD'\\parallel BA'$ n\xEAn $(AB',CD')=(AB',BA')=90^\\circ$ v\xEC hai \u0111\u01B0\u1EDDng ch\xE9o c\u1EE7a h\xECnh vu\xF4ng $ABB'A'$ vu\xF4ng g\xF3c." },
          { l1: "AB'", l2: "BC'", ans: 60, why: "$BC'\\parallel AD'$ n\xEAn $(AB',BC')=(AB',AD')=\\widehat{B'AD'}=60^\\circ$ v\xEC tam gi\xE1c $AB'D'$ \u0111\u1EC1u (ba c\u1EA1nh l\xE0 \u0111\u01B0\u1EDDng ch\xE9o c\u1EE7a ba h\xECnh vu\xF4ng b\u1EB1ng nhau)." },
          { l1: "A'C'", l2: "BD", ans: 90, why: "$A'C'\\parallel AC$ n\xEAn $(A'C',BD)=(AC,BD)=90^\\circ$ (hai \u0111\u01B0\u1EDDng ch\xE9o c\u1EE7a h\xECnh vu\xF4ng $ABCD$)." },
          { l1: "AC", l2: "CD'", ans: 60, why: "Tam gi\xE1c $ACD'$ c\xF3 $AC=CD'=AD'$ (\u0111\u01B0\u1EDDng ch\xE9o c\xE1c m\u1EB7t) n\xEAn l\xE0 tam gi\xE1c \u0111\u1EC1u, do \u0111\xF3 $(AC,CD')=\\widehat{ACD'}=60^\\circ$." }
        ], c = r.pick(cases), all = [30, 45, 60, 90];
        return mcq(
          r,
          `Cho h\xECnh l\u1EADp ph\u01B0\u01A1ng ${m("ABCD.A'B'C'D'")} (h\xECnh v\u1EBD). G\xF3c gi\u1EEFa hai \u0111\u01B0\u1EDDng th\u1EB3ng ${m(c.l1)} v\xE0 ${m(c.l2)} b\u1EB1ng`,
          m(`${c.ans}^\\circ`),
          all.filter((x) => x !== c.ans).map((x) => m(`${x}^\\circ`)),
          c.why,
          { figure: cubeSVG() }
        );
      }
    },
    {
      id: "HK-KHOANGCACH",
      topic: "hhkg",
      level: "VD",
      type: "sa",
      title: "Kho\u1EA3ng c\xE1ch t\u1EEB \u0111i\u1EC3m \u0111\u1EBFn m\u1EB7t ph\u1EB3ng trong h\xECnh ch\xF3p",
      gen(r) {
        let a = r.int(1, 6), h = r.int(1, 6);
        need(a !== h || r.bool());
        let d = a * h / Math.sqrt(a * a + h * h), sol = `V\xEC $BC\\perp AB$ v\xE0 $BC\\perp SA$ n\xEAn $BC\\perp(SAB)$. K\u1EBB $AH\\perp SB$ t\u1EA1i $H$, khi \u0111\xF3 $AH\\perp BC$, suy ra $AH\\perp(SBC)$, t\u1EE9c $d\\big(A,(SBC)\\big)=AH$.

Trong tam gi\xE1c $SAB$ vu\xF4ng t\u1EA1i $A$: $\\dfrac{1}{AH^2}=\\dfrac{1}{SA^2}+\\dfrac{1}{AB^2}=\\dfrac1{${h * h}}+\\dfrac1{${a * a}}$, n\xEAn $AH=\\dfrac{${a}\\cdot ${h}}{\\sqrt{${a * a}+${h * h}}}\\approx ${dec(d)}$ (cm).`, g = sa(
          `Cho h\xECnh ch\xF3p ${m("S.ABCD")} c\xF3 \u0111\xE1y l\xE0 h\xECnh vu\xF4ng c\u1EA1nh ${m(`${a}`)} cm, ${m("SA")} vu\xF4ng g\xF3c v\u1EDBi \u0111\xE1y v\xE0 ${m(`SA=${h}`)} cm. T\xEDnh kho\u1EA3ng c\xE1ch t\u1EEB ${m("A")} \u0111\u1EBFn m\u1EB7t ph\u1EB3ng ${m("(SBC)")} (\u0111\u01A1n v\u1ECB cm)${roundNote(2)}.`,
          d,
          2,
          sol,
          { figure: pyramidSVG({ labels: { SA: `${h}`, AB: `${a}` } }), solutionFigure: pyramidSVG({ foot: !0, highlight: "SB" }) }
        );
        return g.check = () => {
          let n = [h, 0, a];
          return approxEq(Math.abs(-a * h) / Math.hypot(...n), d) && Math.abs(dot(n, [a, 0, 0]) - a * h) < 1e-9 && Math.abs(dot(n, [a, a, 0]) - a * h) < 1e-9 && Math.abs(dot(n, [0, 0, h]) - a * h) < 1e-9;
        }, g;
      }
    },
    {
      id: "HK-GOC-SC",
      topic: "hhkg",
      level: "VD",
      type: "sa",
      title: "G\xF3c gi\u1EEFa \u0111\u01B0\u1EDDng th\u1EB3ng v\xE0 m\u1EB7t ph\u1EB3ng",
      gen(r) {
        let a = r.int(1, 5), h = r.int(1, 8), ang = Math.atan(h / (a * Math.SQRT2)) * 180 / Math.PI;
        need(Math.abs(ang - Math.round(ang) - 0.5) > 0.02 && Math.abs(ang - Math.round(ang) + 0.5) > 0.02);
        let sol = `V\xEC $SA\\perp(ABCD)$ n\xEAn $AC$ l\xE0 h\xECnh chi\u1EBFu c\u1EE7a $SC$ tr\xEAn m\u1EB7t \u0111\xE1y, do \u0111\xF3 g\xF3c gi\u1EEFa $SC$ v\xE0 \u0111\xE1y l\xE0 $\\widehat{SCA}$.

$AC=${a === 1 ? "" : a}\\sqrt2$, $\\tan\\widehat{SCA}=\\dfrac{SA}{AC}=\\dfrac{${h}}{${a === 1 ? "" : a}\\sqrt2}\\approx ${dec(h / (a * Math.SQRT2), 4)}$, suy ra $\\widehat{SCA}\\approx ${dec(ang, 2)}^\\circ\\approx ${Math.round(ang)}^\\circ$.`, g = sa(
          `Cho h\xECnh ch\xF3p ${m("S.ABCD")} c\xF3 \u0111\xE1y l\xE0 h\xECnh vu\xF4ng c\u1EA1nh ${m(a)}, ${m("SA")} vu\xF4ng g\xF3c v\u1EDBi \u0111\xE1y v\xE0 ${m(`SA=${h}`)}. T\xEDnh g\xF3c gi\u1EEFa \u0111\u01B0\u1EDDng th\u1EB3ng ${m("SC")} v\xE0 m\u1EB7t ph\u1EB3ng \u0111\xE1y (\u0111\u01A1n v\u1ECB \u0111\u1ED9, l\xE0m tr\xF2n \u0111\u1EBFn h\xE0ng \u0111\u01A1n v\u1ECB).`,
          ang,
          0,
          sol,
          { figure: pyramidSVG({ showAC: !0, highlight: "SC", labels: { SA: `${h}`, AB: `${a}` } }) }
        );
        return g.check = () => {
          let SC = [a, a, -h], sinv = h / Math.hypot(...SC);
          return Math.abs(Math.asin(sinv) * 180 / Math.PI - ang) < 1e-9;
        }, g;
      }
    },
    // ======================= LƯỢNG GIÁC – DÃY SỐ =======================
    {
      id: "LG-PTLG",
      topic: "lg-day-so",
      level: "NB",
      type: "mcq",
      title: "Ph\u01B0\u01A1ng tr\xECnh l\u01B0\u1EE3ng gi\xE1c c\u01A1 b\u1EA3n",
      gen(r) {
        let P = (n, d) => d === 1 ? n === 1 ? "\\pi" : `${n}\\pi` : `\\dfrac{${n === 1 ? "" : n}\\pi}{${d}}`, two = (a, b, per) => `x=${a}+${per},\\ x=${b}+${per}`, pm = (a, per) => `x=\\pm${a}+${per}`, one = (a, per) => `x=${a}+${per}`, K2 = "k2\\pi", K = "k\\pi", cases = [
          { eq: "2\\sin x-1=0", c: two(P(1, 6), P(5, 6), K2), w: [pm(P(1, 6), K2), two(P(1, 3), P(2, 3), K2), one(P(1, 6), K)], why: "$\\sin x=\\dfrac12=\\sin\\dfrac{\\pi}{6}\\Leftrightarrow x=\\dfrac{\\pi}{6}+k2\\pi$ ho\u1EB7c $x=\\pi-\\dfrac{\\pi}{6}+k2\\pi=\\dfrac{5\\pi}{6}+k2\\pi$." },
          { eq: "2\\cos x-1=0", c: pm(P(1, 3), K2), w: [pm(P(1, 6), K2), one(P(1, 3), K), two(P(1, 3), P(2, 3), K2)], why: "$\\cos x=\\dfrac12=\\cos\\dfrac{\\pi}{3}\\Leftrightarrow x=\\pm\\dfrac{\\pi}{3}+k2\\pi$." },
          { eq: "2\\cos x-\\sqrt2=0", c: pm(P(1, 4), K2), w: [two(P(1, 4), P(3, 4), K2), pm(P(1, 4), K), one(P(1, 4), K)], why: "$\\cos x=\\dfrac{\\sqrt2}{2}=\\cos\\dfrac{\\pi}{4}\\Leftrightarrow x=\\pm\\dfrac{\\pi}{4}+k2\\pi$." },
          { eq: "\\tan x-1=0", c: one(P(1, 4), K), w: [one(P(1, 4), K2), pm(P(1, 4), K), one(`-${P(1, 4)}`, K)], why: "$\\tan x=1=\\tan\\dfrac{\\pi}{4}\\Leftrightarrow x=\\dfrac{\\pi}{4}+k\\pi$ (h\xE0m $\\tan$ tu\u1EA7n ho\xE0n chu k\u1EF3 $\\pi$)." },
          { eq: "\\tan x=\\sqrt3", c: one(P(1, 3), K), w: [one(P(1, 6), K), one(P(1, 3), K2), pm(P(1, 3), K)], why: "$\\tan x=\\sqrt3=\\tan\\dfrac{\\pi}{3}\\Leftrightarrow x=\\dfrac{\\pi}{3}+k\\pi$." },
          { eq: "2\\sin x-\\sqrt3=0", c: two(P(1, 3), P(2, 3), K2), w: [pm(P(1, 3), K2), two(P(1, 6), P(5, 6), K2), one(P(1, 3), K)], why: "$\\sin x=\\dfrac{\\sqrt3}{2}=\\sin\\dfrac{\\pi}{3}\\Leftrightarrow x=\\dfrac{\\pi}{3}+k2\\pi$ ho\u1EB7c $x=\\dfrac{2\\pi}{3}+k2\\pi$." }
        ], c = r.pick(cases);
        return mcq(r, `Nghi\u1EC7m c\u1EE7a ph\u01B0\u01A1ng tr\xECnh ${m(c.eq)} l\xE0 ${m("(k\\in\\mathbb{Z})")}`, m(c.c), c.w.map(m), c.why);
      }
    },
    {
      id: "DS-CSC",
      topic: "lg-day-so",
      level: "NB",
      type: "mcq",
      title: "S\u1ED1 h\u1EA1ng t\u1ED5ng qu\xE1t c\u1EA5p s\u1ED1 c\u1ED9ng",
      gen(r) {
        let u1 = r.int(-5, 9), d = r.intNZ(-4, 5), n = r.int(5, 20), un = u1 + (n - 1) * d, sol = `C\u1EA5p s\u1ED1 c\u1ED9ng c\xF3 $u_n=u_1+(n-1)d$. Do \u0111\xF3 $u_{${n}}=${u1}+${n - 1}\\cdot(${d})=${un}$.`;
        return mcq(r, `Cho c\u1EA5p s\u1ED1 c\u1ED9ng ${m("(u_n)")} c\xF3 ${m(`u_1=${u1}`)} v\xE0 c\xF4ng sai ${m(`d=${d}`)}. Gi\xE1 tr\u1ECB c\u1EE7a ${m(`u_{${n}}`)} b\u1EB1ng`, m(un), [m(u1 + n * d), m(u1 + (n + 1) * d), m(u1 + (n - 2) * d)], sol);
      }
    },
    {
      id: "DS-CSN",
      topic: "lg-day-so",
      level: "NB",
      type: "mcq",
      title: "S\u1ED1 h\u1EA1ng t\u1ED5ng qu\xE1t c\u1EA5p s\u1ED1 nh\xE2n",
      gen(r) {
        let u1 = r.pick([1, 2, 3, -1, -2]), q = r.pick([2, 3, -2, -3]), n = r.int(4, 7), un = u1 * q ** (n - 1), sol = `C\u1EA5p s\u1ED1 nh\xE2n c\xF3 $u_n=u_1\\cdot q^{n-1}$. Do \u0111\xF3 $u_{${n}}=${u1}\\cdot(${q})^{${n - 1}}=${un}$.`;
        return mcq(r, `Cho c\u1EA5p s\u1ED1 nh\xE2n ${m("(u_n)")} c\xF3 ${m(`u_1=${u1}`)} v\xE0 c\xF4ng b\u1ED9i ${m(`q=${q}`)}. Gi\xE1 tr\u1ECB c\u1EE7a ${m(`u_{${n}}`)} b\u1EB1ng`, m(un), [m(u1 * q ** n), m(u1 * q ** (n - 2)), m(u1 * q * (n - 1))], sol);
      }
    },
    {
      id: "DS-TONG-CSC",
      topic: "lg-day-so",
      level: "VD",
      type: "sa",
      title: "T\u1ED5ng c\u1EA5p s\u1ED1 c\u1ED9ng (th\u1EF1c t\u1EBF)",
      gen(r) {
        let u1 = r.int(10, 20), d = r.int(1, 4), n = r.int(10, 25), S = n * (2 * u1 + (n - 1) * d) / 2, sol = `S\u1ED1 gh\u1EBF c\xE1c h\xE0ng l\u1EADp th\xE0nh c\u1EA5p s\u1ED1 c\u1ED9ng v\u1EDBi $u_1=${u1}$, $d=${d}$. T\u1ED5ng s\u1ED1 gh\u1EBF c\u1EE7a $${n}$ h\xE0ng:

$$S_{${n}}=\\dfrac{n\\left[2u_1+(n-1)d\\right]}{2}=\\dfrac{${n}\\cdot\\left(2\\cdot ${u1}+${n - 1}\\cdot ${d}\\right)}{2}=${S}.$$`, g = sa(
          `M\u1ED9t h\u1ED9i tr\u01B0\u1EDDng c\xF3 ${m(n)} h\xE0ng gh\u1EBF. H\xE0ng th\u1EE9 nh\u1EA5t c\xF3 ${m(u1)} gh\u1EBF, m\u1ED7i h\xE0ng sau nhi\u1EC1u h\u01A1n h\xE0ng li\u1EC1n tr\u01B0\u1EDBc ${m(d)} gh\u1EBF. H\u1ECFi h\u1ED9i tr\u01B0\u1EDDng c\xF3 t\u1EA5t c\u1EA3 bao nhi\xEAu gh\u1EBF?`,
          S,
          0,
          sol
        );
        return g.check = () => {
          let s = 0;
          for (let i = 0; i < n; i++) s += u1 + i * d;
          return s === S;
        }, g;
      }
    },
    // ======================= VẬN DỤNG – VẬN DỤNG CAO (bổ sung) =======================
    {
      id: "DH-SO-NGHIEM-M",
      topic: "dao-ham",
      level: "VD",
      type: "sa",
      title: "S\u1ED1 gi\xE1 tr\u1ECB m \u0111\u1EC3 ph\u01B0\u01A1ng tr\xECnh c\xF3 3 nghi\u1EC7m ph\xE2n bi\u1EC7t",
      gen(r) {
        let a = r.pick([1, 2]), b = r.int(-5, 5), lo = b - 2 * a ** 3, hi = b + 2 * a ** 3, count = hi - lo - 1, f = (x) => x ** 3 - 3 * a * a * x + b, fs = poly([
          [1, "x^3"],
          [-3 * a * a, "x"],
          [b, ""]
        ]), sol = `S\u1ED1 nghi\u1EC7m c\u1EE7a ph\u01B0\u01A1ng tr\xECnh $${fs}=m$ l\xE0 s\u1ED1 giao \u0111i\u1EC3m c\u1EE7a \u0111\u1ED3 th\u1ECB $y=${fs}$ v\u1EDBi \u0111\u01B0\u1EDDng th\u1EB3ng $y=m$.

$y'=3x^2-${3 * a * a}=0\\Leftrightarrow x=\\pm${a}$; $y_{\\text{C\u0110}}=y(-${a})=${f(-a)}$, $y_{\\text{CT}}=y(${a})=${f(a)}$.

Ph\u01B0\u01A1ng tr\xECnh c\xF3 3 nghi\u1EC7m ph\xE2n bi\u1EC7t $\\Leftrightarrow y_{\\text{CT}}<m<y_{\\text{C\u0110}}\\Leftrightarrow ${lo}<m<${hi}$. C\xE1c gi\xE1 tr\u1ECB nguy\xEAn: $m\\in\\{${lo + 1};\\dots;${hi - 1}\\}$, c\xF3 $${count}$ gi\xE1 tr\u1ECB.`, g = sa(`C\xF3 bao nhi\xEAu gi\xE1 tr\u1ECB nguy\xEAn c\u1EE7a tham s\u1ED1 ${m("m")} \u0111\u1EC3 ph\u01B0\u01A1ng tr\xECnh ${m(`${fs}=m`)} c\xF3 ba nghi\u1EC7m th\u1EF1c ph\xE2n bi\u1EC7t?`, count, 0, sol);
        return g.check = () => {
          let c = 0;
          for (let mm = lo - 3; mm <= hi + 3; mm++) {
            let roots = 0, last = Math.sign(f(-10) - mm);
            for (let i = 1; i <= 1e4; i++) {
              let sg = Math.sign(f(-10 + i * 2e-3) - mm);
              sg !== 0 && last !== 0 && sg !== last && roots++, sg !== 0 && (last = sg);
            }
            roots === 3 && c++;
          }
          return c === count;
        }, g;
      }
    },
    {
      id: "OXYZ-MIN-TONG-BP",
      topic: "oxyz",
      level: "VDC",
      type: "sa",
      title: "C\u1EF1c tr\u1ECB MA\xB2 + MB\xB2 v\u1EDBi M thu\u1ED9c m\u1EB7t ph\u1EB3ng",
      gen(r) {
        let n = r.pick([
          [1, 2, 2],
          [2, 1, 2],
          [2, 2, 1],
          [1, -2, 2]
        ]).map((x) => r.bool() ? x : -x), d = r.int(-6, 6), A = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)], B = [r.int(-3, 3), r.int(-3, 3), r.int(-3, 3)];
        need(dot(sub(A, B), sub(A, B)) > 0);
        let I = A.map((x, i) => (x + B[i]) / 2), dist = (dot(n, I) + d) / 3, AB2 = dot(sub(A, B), sub(A, B)), val = 2 * dist * dist + AB2 / 2, dd = val >= 100 ? 0 : 1;
        need(decText(val, dd).length <= 4);
        let t = (dot(n, I) + d) / 9, H2 = I.map((x, i) => x - t * n[i]), sol = `G\u1ECDi $I$ l\xE0 trung \u0111i\u1EC3m $AB$: $I\\left(${I.map((x) => dec(x)).join(";\\,")}\\right)$. V\u1EDBi m\u1ECDi \u0111i\u1EC3m $M$: $MA^2+MB^2=2MI^2+\\dfrac{AB^2}{2}$ (c\xF4ng th\u1EE9c \u0111\u01B0\u1EDDng trung tuy\u1EBFn).

Do \u0111\xF3 $MA^2+MB^2$ nh\u1ECF nh\u1EA5t khi $MI$ nh\u1ECF nh\u1EA5t, t\u1EE9c $M$ l\xE0 h\xECnh chi\u1EBFu vu\xF4ng g\xF3c $H$ c\u1EE7a $I$ tr\xEAn $(P)$, khi \u0111\xF3 $MI=d\\big(I,(P)\\big)=\\dfrac{|${dec(dot(n, I) + d)}|}{3}$.

$AB^2=${AB2}$, n\xEAn $\\min(MA^2+MB^2)=2\\cdot\\left(\\dfrac{${dec(Math.abs(dot(n, I) + d))}}{3}\\right)^2+\\dfrac{${AB2}}{2}\\approx ${dec(val, dd)}$.`, res = sa(
          `Trong kh\xF4ng gian ${m("Oxyz")}, cho hai \u0111i\u1EC3m ${m(`A${pt3(A)}`)}, ${m(`B${pt3(B)}`)} v\xE0 m\u1EB7t ph\u1EB3ng ${m(`(P):\\ ${plane(n[0], n[1], n[2], d)}`)}. \u0110i\u1EC3m ${m("M")} thay \u0111\u1ED5i tr\xEAn ${m("(P)")}. T\xECm gi\xE1 tr\u1ECB nh\u1ECF nh\u1EA5t c\u1EE7a ${m("MA^2+MB^2")}${roundNote(dd)}.`,
          val,
          dd,
          sol
        );
        return res.check = () => {
          let F = (P) => dot(sub(P, A), sub(P, A)) + dot(sub(P, B), sub(P, B));
          if (Math.abs(dot(n, H2) + d) > 1e-9 || Math.abs(F(H2) - val) > 1e-9) return !1;
          let u = cross(n, [1, 0, 0]).some((x) => x !== 0) ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]), v = cross(n, u);
          for (let i = -20; i <= 20; i++)
            for (let j = -20; j <= 20; j++) {
              let P = H2.map((x, k) => x + (i * u[k] + j * v[k]) / 10);
              if (F(P) < val - 1e-9) return !1;
            }
          return !0;
        }, res;
      }
    },
    {
      id: "XS-CHUYEN-BI",
      topic: "xac-suat",
      level: "VDC",
      type: "sa",
      title: "Bayes hai giai \u0111o\u1EA1n: chuy\u1EC3n bi gi\u1EEFa hai h\u1ED9p",
      gen(r) {
        let a1 = r.int(2, 6), b1 = r.int(2, 6), a2 = r.int(1, 5), b2 = r.int(2, 6), n1 = a1 + b1, n2 = a2 + b2, num = a1 * (a2 + 1), den = a1 * (a2 + 1) + b1 * a2, P = num / den, sol = `G\u1ECDi $A$: "bi chuy\u1EC3n t\u1EEB h\u1ED9p I sang l\xE0 bi \u0111\u1ECF", $D$: "bi l\u1EA5y ra t\u1EEB h\u1ED9p II l\xE0 bi \u0111\u1ECF". $P(A)=\\dfrac{${a1}}{${n1}}$, $P(\\bar A)=\\dfrac{${b1}}{${n1}}$.

Sau khi chuy\u1EC3n, h\u1ED9p II c\xF3 $${n2 + 1}$ bi: $P(D\\mid A)=\\dfrac{${a2 + 1}}{${n2 + 1}}$, $P(D\\mid\\bar A)=\\dfrac{${a2}}{${n2 + 1}}$.

$P(D)=\\dfrac{${a1}}{${n1}}\\cdot\\dfrac{${a2 + 1}}{${n2 + 1}}+\\dfrac{${b1}}{${n1}}\\cdot\\dfrac{${a2}}{${n2 + 1}}=\\dfrac{${den}}{${n1 * (n2 + 1)}}$.

Theo c\xF4ng th\u1EE9c Bayes: $P(A\\mid D)=\\dfrac{P(A)P(D\\mid A)}{P(D)}=\\dfrac{${num}}{${den}}\\approx ${dec(P)}$.`, g = sa(
          `H\u1ED9p I c\xF3 ${m(a1)} bi \u0111\u1ECF v\xE0 ${m(b1)} bi xanh; h\u1ED9p II c\xF3 ${m(a2)} bi \u0111\u1ECF v\xE0 ${m(b2)} bi xanh. L\u1EA5y ng\u1EABu nhi\xEAn 1 vi\xEAn bi t\u1EEB h\u1ED9p I b\u1ECF v\xE0o h\u1ED9p II, sau \u0111\xF3 l\u1EA5y ng\u1EABu nhi\xEAn 1 vi\xEAn bi t\u1EEB h\u1ED9p II. Bi\u1EBFt vi\xEAn bi l\u1EA5y ra t\u1EEB h\u1ED9p II l\xE0 bi \u0111\u1ECF, t\xEDnh x\xE1c su\u1EA5t vi\xEAn bi \u0111\xE3 chuy\u1EC3n t\u1EEB h\u1ED9p I sang l\xE0 bi \u0111\u1ECF${roundNote(2)}.`,
          P,
          2,
          sol
        );
        return g.check = () => {
          let redRed = 0, red = 0;
          for (let i = 0; i < n1; i++) {
            let tRed = i < a1, reds2 = a2 + (tRed ? 1 : 0);
            for (let j = 0; j < n2 + 1; j++)
              j < reds2 && (red++, tRed && redRed++);
          }
          return approxEq(redRed / red, P);
        }, g;
      }
    },
    {
      id: "DH-NON-NOI-TIEP",
      topic: "dao-ham",
      level: "VDC",
      type: "sa",
      title: "Th\u1EC3 t\xEDch l\u1EDBn nh\u1EA5t c\u1EE7a kh\u1ED1i n\xF3n n\u1ED9i ti\u1EBFp m\u1EB7t c\u1EA7u",
      gen(r) {
        let R = r.pick([1, 1.5, 2, 2.5, 3, 4]), V = 32 * Math.PI * R ** 3 / 81, dd = V < 10 ? 2 : V < 100 ? 1 : 0;
        need(decText(V, dd).length <= 4);
        let Rs = dec(R), sol = `G\u1ECDi $h$ l\xE0 chi\u1EC1u cao, $r$ l\xE0 b\xE1n k\xEDnh \u0111\xE1y c\u1EE7a kh\u1ED1i n\xF3n $(0<h<${dec(2 * R)})$. V\xEC \u0111\u1EC9nh v\xE0 \u0111\u01B0\u1EDDng tr\xF2n \u0111\xE1y n\u1EB1m tr\xEAn m\u1EB7t c\u1EA7u n\xEAn $r^2=h(2R-h)=h(${dec(2 * R)}-h)$.

$V(h)=\\dfrac{\\pi}{3}r^2h=\\dfrac{\\pi}{3}\\left(${dec(2 * R)}h^2-h^3\\right)$, $V'(h)=\\dfrac{\\pi}{3}\\left(${dec(4 * R)}h-3h^2\\right)=0\\Leftrightarrow h=\\dfrac{4R}{3}=${dec(4 * R / 3, 3)}$.

$V'$ \u0111\u1ED5i d\u1EA5u t\u1EEB $+$ sang $-$ qua $h=\\dfrac{4R}{3}$ n\xEAn $V_{\\max}=\\dfrac{32\\pi R^3}{81}=\\dfrac{32\\pi\\cdot ${Rs}^3}{81}\\approx ${dec(V, dd)}$ (dm\xB3).`, g = sa(
          `M\u1ED9t kh\u1ED1i n\xF3n c\xF3 \u0111\u1EC9nh v\xE0 \u0111\u01B0\u1EDDng tr\xF2n \u0111\xE1y n\u1EB1m tr\xEAn m\u1EB7t c\u1EA7u b\xE1n k\xEDnh ${m(`R=${Rs}`)} dm. T\xEDnh th\u1EC3 t\xEDch l\u1EDBn nh\u1EA5t c\u1EE7a kh\u1ED1i n\xF3n \u0111\xF3 (\u0111\u01A1n v\u1ECB dm\xB3)${roundNote(dd)}.`,
          V,
          dd,
          sol
        );
        return g.check = () => {
          let mx = 0;
          for (let i = 1; i < 2e4; i++) {
            let h = 2 * R * i / 2e4;
            mx = Math.max(mx, Math.PI / 3 * h * (2 * R - h) * h);
          }
          return Math.abs(mx - V) < 1e-4 * V;
        }, g;
      }
    }
  ];
  function linePath(k) {
    let xmax = k + 1, ymin = -1.5, ymax = k * k + 2, W = 340, H2 = 280, pad = 22, sx = (x) => pad + (x - -1.5) / (xmax - -1.5) * (W - 2 * pad), sy = (y) => H2 - pad - (y - ymin) / (ymax - ymin) * (H2 - 2 * pad), x1 = Math.max(-1.5, ymin / k), x2 = Math.min(xmax, ymax / k);
    return `<line x1="${sx(x1)}" y1="${sy(k * x1)}" x2="${sx(x2)}" y2="${sy(k * x2)}" stroke="#e0435a" stroke-width="2"/><text x="${sx(x2) - 4}" y="${sy(k * x2) + 16}" font-size="13" text-anchor="end" fill="#e0435a" font-style="italic">y = ${k}x</text></svg>`;
  }
  var TEMPLATE_MAP = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

  // src/lib/math/engine.ts
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function mathSegments(text) {
    let out = [], re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g, last = 0, mt;
    for (; mt = re.exec(text); )
      mt.index > last && out.push({ math: !1, display: !1, s: text.slice(last, mt.index) }), mt[1] !== void 0 ? out.push({ math: !0, display: !0, s: mt[1] }) : out.push({ math: !0, display: !1, s: mt[2] }), last = re.lastIndex;
    return last < text.length && out.push({ math: !1, display: !1, s: text.slice(last) }), out;
  }
  function latexSyntaxErrors(text) {
    let errs = [];
    (text.replace(/\\\$/g, "").match(/\$/g) || []).length % 2 && errs.push("S\u1ED1 d\u1EA5u $ kh\xF4ng c\xE2n b\u1EB1ng");
    for (let seg of mathSegments(text)) {
      if (!seg.math) continue;
      let t = seg.s.replace(/\\[{}]/g, ""), depth = 0;
      for (let ch of t)
        if (ch === "{" ? depth++ : ch === "}" && depth--, depth < 0) break;
      depth !== 0 && errs.push(`Ngo\u1EB7c nh\u1ECDn kh\xF4ng c\xE2n b\u1EB1ng trong "${seg.s.slice(0, 50)}"`);
      let lefts = (t.match(/\\left(?![a-z])/g) || []).length, rights = (t.match(/\\right(?![a-z])/g) || []).length;
      lefts !== rights && errs.push(`\\left/\\right kh\xF4ng kh\u1EDBp trong "${seg.s.slice(0, 50)}"`);
      let begins = (t.match(/\\begin\{(\w+\*?)\}/g) || []).map((x) => x.slice(7, -1)), ends = (t.match(/\\end\{(\w+\*?)\}/g) || []).map((x) => x.slice(5, -1));
      [...begins].sort().join() !== [...ends].sort().join() && errs.push(`\\begin/\\end kh\xF4ng kh\u1EDBp trong "${seg.s.slice(0, 50)}"`);
    }
    return errs;
  }
  function validateQuestion(q, latexCheck = latexSyntaxErrors) {
    var _a, _b, _c;
    let errs = [], texts = [q.stem, q.solution];
    if ((_a = q.stem) != null && _a.trim() || errs.push("Thi\u1EBFu \u0111\u1EC1 b\xE0i"), (_b = q.solution) != null && _b.trim() || errs.push("Thi\u1EBFu l\u1EDDi gi\u1EA3i"), q.type === "mcq") {
      if (!q.options || q.options.length !== 4) errs.push("C\xE2u tr\u1EAFc nghi\u1EC7m c\u1EA7n \u0111\xFAng 4 ph\u01B0\u01A1ng \xE1n");
      else {
        q.options.some((o) => !o.trim()) && errs.push("C\xF3 ph\u01B0\u01A1ng \xE1n r\u1ED7ng");
        let norm = q.options.map((o) => o.replace(/\s+/g, ""));
        new Set(norm).size !== 4 && errs.push("C\xE1c ph\u01B0\u01A1ng \xE1n b\u1ECB tr\xF9ng nhau"), texts.push(...q.options);
      }
      (q.answer === void 0 || q.answer < 0 || q.answer > 3) && errs.push("Ch\u01B0a ch\u1ECDn \u0111\xE1p \xE1n \u0111\xFAng");
    } else if (q.type === "tf")
      !q.statements || q.statements.length !== 4 ? errs.push("C\xE2u \u0111\xFAng/sai c\u1EA7n \u0111\xFAng 4 m\u1EC7nh \u0111\u1EC1") : (q.statements.some((o) => !o.trim()) && errs.push("C\xF3 m\u1EC7nh \u0111\u1EC1 r\u1ED7ng"), texts.push(...q.statements)), (!q.tfAnswers || q.tfAnswers.length !== 4 || q.tfAnswers.some((x) => typeof x != "boolean")) && errs.push("Thi\u1EBFu \u0111\xE1p \xE1n \u0111\xFAng/sai cho t\u1EEBng m\u1EC7nh \u0111\u1EC1");
    else if (q.type === "sa")
      if (typeof q.saAnswer != "number" || !isFinite(q.saAnswer)) errs.push("\u0110\xE1p s\u1ED1 tr\u1EA3 l\u1EDDi ng\u1EAFn kh\xF4ng h\u1EE3p l\u1EC7");
      else {
        let s = decText(q.saAnswer, (_c = q.saDecimals) != null ? _c : 2);
        s.length > 4 && errs.push(`\u0110\xE1p s\u1ED1 "${s}" v\u01B0\u1EE3t qu\xE1 4 k\xFD t\u1EF1 c\u1EE7a phi\u1EBFu tr\u1EA3 l\u1EDDi ng\u1EAFn`);
      }
    else errs.push("Lo\u1EA1i c\xE2u h\u1ECFi kh\xF4ng h\u1EE3p l\u1EC7");
    if (q.table) for (let row of [q.table.head, ...q.table.rows]) texts.push(...row);
    for (let t of texts)
      /NaN|Infinity|undefined|\[object/.test(t) && errs.push("N\u1ED9i dung ch\u1EE9a gi\xE1 tr\u1ECB l\u1ED7i (NaN/undefined)"), errs.push(...latexCheck(t));
    return Array.from(new Set(errs));
  }
  function generate(tplId, seed) {
    let tpl = TEMPLATE_MAP[tplId];
    if (!tpl) throw new Error(`Kh\xF4ng t\xECm th\u1EA5y m\u1EABu ${tplId}`);
    let lastErr = "";
    for (let attempt = 0; attempt < 80; attempt++) {
      let rng = makeRng((Math.imul(seed, 2654435761) ^ hashStr(tplId)) + attempt * 7919), g;
      try {
        g = tpl.gen(rng);
      } catch (e) {
        if (e instanceof Retry) continue;
        throw e;
      }
      let errs = validateQuestion({ ...g, solution: g.solution });
      if (errs.length) {
        lastErr = errs.join("; ");
        continue;
      }
      if (g.check && !g.check()) {
        lastErr = "Ki\u1EC3m ch\u1EE9ng \u0111\u1ED9c l\u1EADp th\u1EA5t b\u1EA1i";
        continue;
      }
      let { check: _c, ...rest } = g;
      return { ...rest, topic: tpl.topic, level: tpl.level, source: `tpl:${tplId}:${seed}`, verified: !0 };
    }
    throw new Error(`M\u1EABu ${tplId} (seed ${seed}) kh\xF4ng sinh \u0111\u01B0\u1EE3c c\xE2u h\u1EE3p l\u1EC7: ${lastErr}`);
  }
  function templatesBy(filter) {
    return TEMPLATES.filter((t) => (!filter.topic || t.topic === filter.topic) && (!filter.level || t.level === filter.level) && (!filter.type || t.type === filter.type));
  }
  var MCQ_PLAN = [
    ["dao-ham", 3],
    ["tich-phan", 2],
    ["oxyz", 2],
    ["thong-ke", 1],
    ["xac-suat", 1],
    ["mu-log", 1],
    ["hhkg", 1],
    ["lg-day-so", 1]
  ], TF_PLAN = [["dao-ham"], ["tich-phan"], ["oxyz"], ["thong-ke", "xac-suat"]], SA_PLAN = [["dao-ham"], ["tich-phan"], ["oxyz"], ["xac-suat"], ["hhkg"], ["mu-log", "lg-day-so", "thong-ke"]];
  function standardExamItems(examSeed) {
    let r = makeRng(examSeed * 977 + 13), items = [], k = 0, seedFor = () => examSeed * 1e3 + ++k;
    for (let [topic, n] of MCQ_PLAN) {
      let pool = r.shuffle(templatesBy({ topic, type: "mcq" }));
      for (let i = 0; i < n; i++) items.push({ kind: "tpl", tpl: pool[i % pool.length].id, seed: seedFor() });
    }
    for (let topics of TF_PLAN) {
      let pool = r.shuffle(TEMPLATES.filter((t) => t.type === "tf" && topics.includes(t.topic)));
      items.push({ kind: "tpl", tpl: pool[0].id, seed: seedFor() });
    }
    for (let topics of SA_PLAN) {
      let pool = r.shuffle(TEMPLATES.filter((t) => t.type === "sa" && topics.includes(t.topic)));
      items.push({ kind: "tpl", tpl: pool[0].id, seed: seedFor() });
    }
    return items;
  }
  function variantItems(items, salt) {
    return items.map((it, i) => it.kind === "tpl" ? { kind: "tpl", tpl: it.tpl, seed: (it.seed * 31 + salt * 7 + i * 101) % 2147483647 } : it);
  }
  function toPublic(q) {
    let { answer: _a, tfAnswers: _t, saAnswer: _s, solution: _so, solutionFigure: _sf, ...rest } = q;
    return rest;
  }
  function parseSA(s) {
    if (s === void 0) return null;
    let t = s.trim().replace(",", ".");
    return /^-?\d+(\.\d+)?$|^-?\.\d+$/.test(t) ? Number(t) : null;
  }
  function emptyResponse(q) {
    return q.type === "mcq" ? { mcq: null } : q.type === "tf" ? { tf: [null, null, null, null] } : { sa: "" };
  }
  function maxPoints(q, p) {
    return q.type === "mcq" ? p.mcq : q.type === "tf" ? p.tf[4] : p.sa;
  }
  function gradeQuestion(q, res, p) {
    var _a, _b;
    let max = maxPoints(q, p);
    if (q.type === "mcq") {
      let answered2 = (res == null ? void 0 : res.mcq) !== null && (res == null ? void 0 : res.mcq) !== void 0, ok2 = answered2 && res.mcq === q.answer;
      return { correct: ok2, partial: ok2 ? 1 : 0, score: ok2 ? max : 0, max, answered: answered2 };
    }
    if (q.type === "tf") {
      let arr = (res == null ? void 0 : res.tf) || [], answered2 = arr.some((x) => x != null), n = (q.tfAnswers || []).filter((v2, i) => arr[i] === v2).length;
      return { correct: n === 4, partial: n, score: (_a = p.tf[n]) != null ? _a : 0, max, answered: answered2 };
    }
    let v = parseSA(res == null ? void 0 : res.sa), answered = !!((_b = res == null ? void 0 : res.sa) != null && _b.trim()), ok = v !== null && Math.abs(v - q.saAnswer) < 1e-9;
    return { correct: ok, partial: ok ? 1 : 0, score: ok ? max : 0, max, answered };
  }
  function gradeAttempt(questions, responses, p, startedAt, endAt) {
    let perQuestion = questions.map((q, i) => gradeQuestion(q, responses[i], p)), score = round2(perQuestion.reduce((a, r) => a + r.score, 0)), max = round2(perQuestion.reduce((a, r) => a + r.max, 0)), correctCount = perQuestion.filter((r) => r.correct).length, blankCount = perQuestion.filter((r) => !r.answered).length;
    return {
      score,
      max,
      score10: max ? round2(score / max * 10) : 0,
      correctCount,
      wrongCount: questions.length - correctCount - blankCount,
      blankCount,
      durationSec: Math.max(0, Math.round((endAt.getTime() - new Date(startedAt).getTime()) / 1e3)),
      perQuestion
    };
  }
  function round2(x) {
    return Math.round(x * 100) / 100;
  }

  // src/lib/seed-data.ts
  var OLD_SEEDS = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010], SEED_EXAMS = Array.from({ length: 30 }, (_, i) => {
    var _a;
    let n = i + 1, nn = String(n).padStart(2, "0");
    return { code: `LT27-${nn}`, title: `\u0110\u1EC1 s\u1ED1 ${nn}`, seed: (_a = OLD_SEEDS[i]) != null ? _a : 1e3 + n * 101, number: n };
  }), EXAM_DESCRIPTION = "\u0110\u1EC1 luy\u1EC7n theo c\u1EA5u tr\xFAc \u0111\u1EC1 thi t\u1ED1t nghi\u1EC7p THPT m\xF4n To\xE1n n\u0103m 2026 (gi\u1EEF nh\u01B0 n\u0103m 2025): 12 c\xE2u tr\u1EAFc nghi\u1EC7m nhi\u1EC1u ph\u01B0\u01A1ng \xE1n, 4 c\xE2u \u0111\xFAng/sai, 6 c\xE2u tr\u1EA3 l\u1EDDi ng\u1EAFn; 90 ph\xFAt; thang \u0111i\u1EC3m 10. C\u1EA5u tr\xFAc n\u0103m 2027 ch\u01B0a c\xF3 v\u0103n b\u1EA3n ch\xEDnh th\u1EE9c \u2014 gi\xE1o vi\xEAn c\xF3 th\u1EC3 \u0111i\u1EC1u ch\u1EC9nh.", ALL = ["NB", "TH", "VD", "VDC"], SEED_TOPICS = [
    {
      key: "dao-ham",
      name: "\u1EE8ng d\u1EE5ng \u0111\u1EA1o h\xE0m \u0111\u1EC3 kh\u1EA3o s\xE1t h\xE0m s\u1ED1",
      order: 1,
      summary: "T\xEDnh \u0111\u01A1n \u0111i\u1EC7u, c\u1EF1c tr\u1ECB, gi\xE1 tr\u1ECB l\u1EDBn nh\u1EA5t \u2013 nh\u1ECF nh\u1EA5t, ti\u1EC7m c\u1EADn v\xE0 \u0111\u1ECDc \u0111\u1ED3 th\u1ECB, b\u1EA3ng bi\u1EBFn thi\xEAn; b\xE0i to\xE1n t\u1ED1i \u01B0u th\u1EF1c t\u1EBF.",
      keyPoints: [
        "N\u1EBFu $f'(x)>0$ tr\xEAn $K$ th\xEC $f$ \u0111\u1ED3ng bi\u1EBFn tr\xEAn $K$; n\u1EBFu $f'(x)<0$ tr\xEAn $K$ th\xEC $f$ ngh\u1ECBch bi\u1EBFn tr\xEAn $K$.",
        "$f'$ \u0111\u1ED5i d\u1EA5u t\u1EEB $+$ sang $-$ khi qua $x_0$ th\xEC $x_0$ l\xE0 \u0111i\u1EC3m c\u1EF1c \u0111\u1EA1i; t\u1EEB $-$ sang $+$ th\xEC $x_0$ l\xE0 \u0111i\u1EC3m c\u1EF1c ti\u1EC3u.",
        "T\xECm GTLN \u2013 GTNN tr\xEAn \u0111o\u1EA1n $[a;b]$: t\xEDnh $f$ t\u1EA1i hai \u0111\u1EA7u m\xFAt v\xE0 t\u1EA1i c\xE1c \u0111i\u1EC3m t\u1EDBi h\u1EA1n thu\u1ED9c $(a;b)$, r\u1ED3i so s\xE1nh.",
        "\u0110\u1ED3 th\u1ECB $y=\\dfrac{ax+b}{cx+d}$ $(c\\ne0,\\ ad-bc\\ne0)$ c\xF3 ti\u1EC7m c\u1EADn \u0111\u1EE9ng $x=-\\dfrac dc$ v\xE0 ti\u1EC7m c\u1EADn ngang $y=\\dfrac ac$.",
        "Ph\xE2n bi\u1EC7t **\u0111i\u1EC3m c\u1EF1c tr\u1ECB** (gi\xE1 tr\u1ECB $x$) v\u1EDBi **gi\xE1 tr\u1ECB c\u1EF1c tr\u1ECB** (gi\xE1 tr\u1ECB $y$)."
      ],
      formulas: [
        "$(x^n)'=nx^{n-1}$, $\\left(\\dfrac{ax+b}{cx+d}\\right)'=\\dfrac{ad-bc}{(cx+d)^2}$",
        "H\xE0m b\u1EADc ba $y=ax^3+bx^2+cx+d$ $(a>0)$ \u0111\u1ED3ng bi\u1EBFn tr\xEAn $\\mathbb R$ $\\Leftrightarrow \\Delta'_{y'}=b^2-3ac\\le 0$"
      ],
      examples: [
        {
          problem: "T\xECm gi\xE1 tr\u1ECB l\u1EDBn nh\u1EA5t c\u1EE7a $f(x)=x^3-3x+1$ tr\xEAn \u0111o\u1EA1n $[0;\\,2]$.",
          solution: `$f'(x)=3x^2-3=0\\Leftrightarrow x=\\pm1$; ch\u1EC9 $x=1\\in(0;2)$.

$f(0)=1$, $f(1)=-1$, $f(2)=3$. V\u1EADy $\\max\\limits_{[0;2]}f(x)=3$ t\u1EA1i $x=2$.`
        }
      ],
      levels: ALL
    },
    {
      key: "tich-phan",
      name: "Nguy\xEAn h\xE0m \u2013 T\xEDch ph\xE2n v\xE0 \u1EE9ng d\u1EE5ng",
      order: 2,
      summary: "Nguy\xEAn h\xE0m c\u01A1 b\u1EA3n, t\xEDch ph\xE2n, t\xEDnh ch\u1EA5t; di\u1EC7n t\xEDch h\xECnh ph\u1EB3ng, th\u1EC3 t\xEDch kh\u1ED1i tr\xF2n xoay, b\xE0i to\xE1n chuy\u1EC3n \u0111\u1ED9ng.",
      keyPoints: [
        "$F$ l\xE0 m\u1ED9t nguy\xEAn h\xE0m c\u1EE7a $f$ tr\xEAn $K$ n\u1EBFu $F'(x)=f(x)$ v\u1EDBi m\u1ECDi $x\\in K$.",
        "C\xF4ng th\u1EE9c Newton \u2013 Leibniz: $\\displaystyle\\int_a^b f(x)\\,dx=F(b)-F(a)$.",
        "Di\u1EC7n t\xEDch h\xECnh ph\u1EB3ng gi\u1EDBi h\u1EA1n b\u1EDFi $y=f(x)$, $y=g(x)$, $x=a$, $x=b$: $S=\\displaystyle\\int_a^b|f(x)-g(x)|\\,dx$.",
        "Th\u1EC3 t\xEDch kh\u1ED1i tr\xF2n xoay quanh $Ox$: $V=\\pi\\displaystyle\\int_a^b f^2(x)\\,dx$.",
        "Qu\xE3ng \u0111\u01B0\u1EDDng \u0111i \u0111\u01B0\u1EE3c t\u1EEB $t=a$ \u0111\u1EBFn $t=b$ (khi $v(t)\\ge0$): $s=\\displaystyle\\int_a^b v(t)\\,dt$."
      ],
      formulas: [
        "$\\displaystyle\\int x^n dx=\\dfrac{x^{n+1}}{n+1}+C\\ (n\\ne-1)$, $\\displaystyle\\int\\dfrac{dx}{x}=\\ln|x|+C$",
        "$\\displaystyle\\int e^x dx=e^x+C$, $\\displaystyle\\int\\cos x\\,dx=\\sin x+C$, $\\displaystyle\\int\\sin x\\,dx=-\\cos x+C$"
      ],
      examples: [
        {
          problem: "T\xEDnh di\u1EC7n t\xEDch h\xECnh ph\u1EB3ng gi\u1EDBi h\u1EA1n b\u1EDFi $y=x^2$ v\xE0 $y=2x$.",
          solution: `Ho\xE0nh \u0111\u1ED9 giao \u0111i\u1EC3m: $x^2=2x\\Leftrightarrow x=0$ ho\u1EB7c $x=2$.

$$S=\\int_0^2(2x-x^2)\\,dx=\\left(x^2-\\dfrac{x^3}{3}\\right)\\Bigg|_0^2=\\dfrac43.$$`
        }
      ],
      levels: ALL
    },
    {
      key: "oxyz",
      name: "Ph\u01B0\u01A1ng ph\xE1p to\u1EA1 \u0111\u1ED9 trong kh\xF4ng gian Oxyz",
      order: 3,
      summary: "To\u1EA1 \u0111\u1ED9 vect\u01A1, t\xEDch v\xF4 h\u01B0\u1EDBng, t\xEDch c\xF3 h\u01B0\u1EDBng; ph\u01B0\u01A1ng tr\xECnh m\u1EB7t ph\u1EB3ng, \u0111\u01B0\u1EDDng th\u1EB3ng, m\u1EB7t c\u1EA7u; kho\u1EA3ng c\xE1ch v\xE0 \u1EE9ng d\u1EE5ng th\u1EF1c t\u1EBF.",
      keyPoints: [
        "$\\overrightarrow{AB}=(x_B-x_A;\\,y_B-y_A;\\,z_B-z_A)$, $AB=|\\overrightarrow{AB}|$.",
        "M\u1EB7t ph\u1EB3ng qua $M(x_0;y_0;z_0)$ c\xF3 VTPT $\\vec n=(a;b;c)$: $a(x-x_0)+b(y-y_0)+c(z-z_0)=0$.",
        "\u0110\u01B0\u1EDDng th\u1EB3ng qua $M$ c\xF3 VTCP $\\vec u=(a;b;c)$ $(abc\\ne0)$: $\\dfrac{x-x_0}{a}=\\dfrac{y-y_0}{b}=\\dfrac{z-z_0}{c}$.",
        "M\u1EB7t c\u1EA7u t\xE2m $I(a;b;c)$, b\xE1n k\xEDnh $R$: $(x-a)^2+(y-b)^2+(z-c)^2=R^2$."
      ],
      formulas: [
        "$d\\big(M,(P)\\big)=\\dfrac{|ax_0+by_0+cz_0+d|}{\\sqrt{a^2+b^2+c^2}}$",
        "$S_{ABC}=\\dfrac12\\left|\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]\\right|$"
      ],
      examples: [
        {
          problem: "T\xEDnh kho\u1EA3ng c\xE1ch t\u1EEB $M(1;\\,2;\\,-1)$ \u0111\u1EBFn $(P):\\ 2x-y+2z+5=0$.",
          solution: "$d=\\dfrac{|2\\cdot1-2+2\\cdot(-1)+5|}{\\sqrt{4+1+4}}=\\dfrac{3}{3}=1$."
        }
      ],
      levels: ALL
    },
    {
      key: "thong-ke",
      name: "Th\u1ED1ng k\xEA \u2013 M\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m",
      order: 4,
      summary: "Kho\u1EA3ng bi\u1EBFn thi\xEAn, kho\u1EA3ng t\u1EE9 ph\xE2n v\u1ECB, s\u1ED1 trung b\xECnh, m\u1ED1t, ph\u01B0\u01A1ng sai v\xE0 \u0111\u1ED9 l\u1EC7ch chu\u1EA9n c\u1EE7a m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m.",
      keyPoints: [
        "Kho\u1EA3ng bi\u1EBFn thi\xEAn $R$ = \u0111\u1EA7u m\xFAt ph\u1EA3i nh\xF3m cu\u1ED1i \u2212 \u0111\u1EA7u m\xFAt tr\xE1i nh\xF3m \u0111\u1EA7u.",
        "Gi\xE1 tr\u1ECB \u0111\u1EA1i di\u1EC7n c\u1EE7a nh\xF3m $[a_i;a_{i+1})$ l\xE0 $x_i=\\dfrac{a_i+a_{i+1}}{2}$.",
        "Kho\u1EA3ng t\u1EE9 ph\xE2n v\u1ECB $\\Delta_Q=Q_3-Q_1$.",
        "\u0110\u1ED9 l\u1EC7ch chu\u1EA9n $s=\\sqrt{s^2}$ \u0111o m\u1EE9c \u0111\u1ED9 ph\xE2n t\xE1n quanh s\u1ED1 trung b\xECnh."
      ],
      formulas: [
        "$\\bar x=\\dfrac{n_1x_1+\\dots+n_kx_k}{n}$",
        "$s^2=\\dfrac1n\\left(n_1x_1^2+\\dots+n_kx_k^2\\right)-\\bar x^2$",
        "$Q_1=u_m+\\dfrac{\\frac n4-C}{n_m}\\,(u_{m+1}-u_m)$ ($C$: t\u1EA7n s\u1ED1 t\xEDch lu\u1EF9 tr\u01B0\u1EDBc nh\xF3m ch\u1EE9a $Q_1$)"
      ],
      examples: [
        {
          problem: "M\u1EABu gh\xE9p nh\xF3m c\xF3 c\xE1c nh\xF3m $[0;2),[2;4),[4;6)$ v\u1EDBi t\u1EA7n s\u1ED1 $3,5,2$. T\xEDnh $\\bar x$.",
          solution: "Gi\xE1 tr\u1ECB \u0111\u1EA1i di\u1EC7n $1;3;5$, $n=10$. $\\bar x=\\dfrac{3\\cdot1+5\\cdot3+2\\cdot5}{10}=2{,}8$."
        }
      ],
      levels: ALL
    },
    {
      key: "xac-suat",
      name: "X\xE1c su\u1EA5t c\xF3 \u0111i\u1EC1u ki\u1EC7n \u2013 C\xF4ng th\u1EE9c Bayes",
      order: 5,
      summary: "X\xE1c su\u1EA5t c\u1ED5 \u0111i\u1EC3n, x\xE1c su\u1EA5t c\xF3 \u0111i\u1EC1u ki\u1EC7n, c\xF4ng th\u1EE9c nh\xE2n, c\xF4ng th\u1EE9c x\xE1c su\u1EA5t to\xE0n ph\u1EA7n v\xE0 c\xF4ng th\u1EE9c Bayes.",
      keyPoints: [
        "$P(A\\mid B)=\\dfrac{P(A\\cap B)}{P(B)}$ v\u1EDBi $P(B)>0$.",
        "C\xF4ng th\u1EE9c nh\xE2n: $P(A\\cap B)=P(B)\\cdot P(A\\mid B)$.",
        "X\xE1c su\u1EA5t to\xE0n ph\u1EA7n: $P(A)=P(B)P(A\\mid B)+P(\\bar B)P(A\\mid\\bar B)$.",
        "Bayes: $P(B\\mid A)=\\dfrac{P(B)P(A\\mid B)}{P(A)}$."
      ],
      formulas: ["$C_n^k=\\dfrac{n!}{k!(n-k)!}$", "$P(\\bar A)=1-P(A)$"],
      examples: [
        {
          problem: "Cho $P(A)=0{,}5$, $P(A\\cap B)=0{,}2$. T\xEDnh $P(B\\mid A)$.",
          solution: "$P(B\\mid A)=\\dfrac{0{,}2}{0{,}5}=0{,}4$."
        }
      ],
      levels: ALL
    },
    {
      key: "mu-log",
      name: "H\xE0m s\u1ED1 m\u0169 v\xE0 h\xE0m s\u1ED1 logarit",
      order: 6,
      summary: "Lu\u1EF9 th\u1EEBa, logarit, h\xE0m s\u1ED1 m\u0169 \u2013 logarit, ph\u01B0\u01A1ng tr\xECnh v\xE0 b\u1EA5t ph\u01B0\u01A1ng tr\xECnh m\u0169 \u2013 logarit, b\xE0i to\xE1n l\xE3i k\xE9p.",
      keyPoints: [
        "$\\log_a b=c\\Leftrightarrow a^c=b$ $(0<a\\ne1,\\ b>0)$.",
        "V\u1EDBi $a>1$: $a^u>a^v\\Leftrightarrow u>v$. V\u1EDBi $0<a<1$: $a^u>a^v\\Leftrightarrow u<v$ (\u0111\u1ED5i chi\u1EC1u).",
        "L\xE3i k\xE9p: sau $n$ k\u1EF3, $T_n=A(1+r)^n$."
      ],
      formulas: ["$\\log_{a^k}b=\\dfrac1k\\log_a b$, $\\log_a b^m=m\\log_a b$", "$(a^x)'=a^x\\ln a$, $(\\log_a x)'=\\dfrac{1}{x\\ln a}$"],
      examples: [
        {
          problem: "Gi\u1EA3i b\u1EA5t ph\u01B0\u01A1ng tr\xECnh $2^{x-1}\\ge 8$.",
          solution: "$2^{x-1}\\ge2^3\\Leftrightarrow x-1\\ge3\\Leftrightarrow x\\ge4$. T\u1EADp nghi\u1EC7m $[4;+\\infty)$."
        }
      ],
      levels: ALL
    },
    {
      key: "hhkg",
      name: "H\xECnh h\u1ECDc kh\xF4ng gian: g\xF3c, kho\u1EA3ng c\xE1ch, th\u1EC3 t\xEDch",
      order: 7,
      summary: "Quan h\u1EC7 vu\xF4ng g\xF3c, g\xF3c gi\u1EEFa \u0111\u01B0\u1EDDng th\u1EB3ng v\xE0 m\u1EB7t ph\u1EB3ng, kho\u1EA3ng c\xE1ch t\u1EEB \u0111i\u1EC3m \u0111\u1EBFn m\u1EB7t ph\u1EB3ng, th\u1EC3 t\xEDch kh\u1ED1i ch\xF3p \u2013 l\u0103ng tr\u1EE5.",
      keyPoints: [
        "G\xF3c gi\u1EEFa \u0111\u01B0\u1EDDng th\u1EB3ng $d$ v\xE0 m\u1EB7t ph\u1EB3ng $(P)$ l\xE0 g\xF3c gi\u1EEFa $d$ v\xE0 h\xECnh chi\u1EBFu c\u1EE7a n\xF3 tr\xEAn $(P)$.",
        "H\xECnh ch\xF3p c\xF3 $SA\\perp(ABCD)$, \u0111\xE1y l\xE0 h\xECnh vu\xF4ng: $BC\\perp(SAB)$, k\u1EBB $AH\\perp SB$ th\xEC $AH\\perp(SBC)$.",
        "Trong tam gi\xE1c vu\xF4ng: $\\dfrac{1}{h^2}=\\dfrac1{b^2}+\\dfrac1{c^2}$."
      ],
      formulas: ["$V_{\\text{ch\xF3p}}=\\dfrac13 S_{\\text{\u0111\xE1y}}\\cdot h$", "$V_{\\text{l\u0103ng tr\u1EE5}}=S_{\\text{\u0111\xE1y}}\\cdot h$"],
      examples: [
        {
          problem: "H\xECnh ch\xF3p $S.ABCD$ \u0111\xE1y vu\xF4ng c\u1EA1nh $a$, $SA\\perp(ABCD)$, $SA=a$. T\xEDnh $d(A,(SBC))$.",
          solution: "K\u1EBB $AH\\perp SB$ th\xEC $AH\\perp(SBC)$. $\\dfrac1{AH^2}=\\dfrac1{a^2}+\\dfrac1{a^2}\\Rightarrow AH=\\dfrac{a\\sqrt2}{2}$."
        }
      ],
      levels: ALL
    },
    {
      key: "lg-day-so",
      name: "L\u01B0\u1EE3ng gi\xE1c \u2013 D\xE3y s\u1ED1 \u2013 C\u1EA5p s\u1ED1",
      order: 8,
      summary: "Ph\u01B0\u01A1ng tr\xECnh l\u01B0\u1EE3ng gi\xE1c c\u01A1 b\u1EA3n; c\u1EA5p s\u1ED1 c\u1ED9ng, c\u1EA5p s\u1ED1 nh\xE2n v\xE0 b\xE0i to\xE1n th\u1EF1c t\u1EBF.",
      keyPoints: [
        "$\\sin x=\\sin\\alpha\\Leftrightarrow x=\\alpha+k2\\pi$ ho\u1EB7c $x=\\pi-\\alpha+k2\\pi$.",
        "$\\cos x=\\cos\\alpha\\Leftrightarrow x=\\pm\\alpha+k2\\pi$; $\\tan x=\\tan\\alpha\\Leftrightarrow x=\\alpha+k\\pi$.",
        "C\u1EA5p s\u1ED1 c\u1ED9ng: $u_n=u_1+(n-1)d$; c\u1EA5p s\u1ED1 nh\xE2n: $u_n=u_1q^{n-1}$."
      ],
      formulas: ["$S_n=\\dfrac{n(u_1+u_n)}{2}=\\dfrac{n\\left[2u_1+(n-1)d\\right]}{2}$", "$S_n=u_1\\dfrac{1-q^n}{1-q}\\ (q\\ne1)$"],
      examples: [
        {
          problem: "C\u1EA5p s\u1ED1 c\u1ED9ng c\xF3 $u_1=3$, $d=2$. T\xEDnh $S_{10}$.",
          solution: "$S_{10}=\\dfrac{10\\,(2\\cdot3+9\\cdot2)}{2}=120$."
        }
      ],
      levels: ALL
    }
  ];

  // src/lib/types.ts
  var DEFAULT_POINTS = { mcq: 0.25, tf: [0, 0.1, 0.25, 0.5, 1], sa: 0.5 };

  // src/server/services.ts
  function now() {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  var memo = {};
  function generateMany(env, list) {
    let keys = list.map((x) => `g2:${x.tpl}:${x.seed}`), missing = keys.filter((k) => !memo[k]);
    if (missing.length) {
      let cached = {};
      try {
        cached = env.cacheGetAll(missing);
      } catch {
        cached = {};
      }
      let toPut = {};
      if (list.forEach((x, i) => {
        let k = keys[i];
        if (!memo[k])
          if (cached[k]) memo[k] = JSON.parse(cached[k]);
          else {
            memo[k] = generate(x.tpl, x.seed);
            let json2 = JSON.stringify(memo[k]);
            json2.length < 95e3 && (toPut[k] = json2);
          }
      }), Object.keys(toPut).length)
        try {
          env.cachePutAll(toPut, 21600);
        } catch {
        }
    }
    return keys.map((k) => memo[k]);
  }
  function bankToQuestion(b) {
    let { id, createdBy: _c, createdAt: _a, updatedAt: _u, origin: _o, aiCheck: _k, ...rest } = b;
    return { ...rest, source: `bank:${id}` };
  }
  function toAttemptItems(env, items) {
    return items.map((it) => {
      if (it.kind === "tpl") return it;
      let b = env.store.get("questions", it.qid);
      if (!b) throw new HttpError(409, "\u0110\u1EC1 c\xF3 c\xE2u h\u1ECFi ng\xE2n h\xE0ng \u0111\xE3 b\u1ECB xo\xE1. Gi\xE1o vi\xEAn c\u1EA7n c\u1EADp nh\u1EADt \u0111\u1EC1.");
      return { kind: "snap", q: bankToQuestion(b) };
    });
  }
  function resolveAttemptItems(env, items) {
    let tpls = items.filter((x) => x.kind === "tpl"), gen = generateMany(env, tpls), k = 0;
    return items.map((x) => x.kind === "tpl" ? gen[k++] : x.q);
  }
  function resolveExamItems(env, items) {
    return resolveAttemptItems(env, toAttemptItems(env, items));
  }
  function shortStem(s, n = 220) {
    if (s.length <= n) return s;
    let cut = s.slice(0, n);
    return (cut.match(/\$/g) || []).length % 2 && (cut = cut.slice(0, cut.lastIndexOf("$"))), cut + "\u2026";
  }
  function metaOf(q) {
    return { type: q.type, topic: q.topic, level: q.level, source: q.source, stem: shortStem(q.stem) };
  }
  function examProblems(env, e) {
    let out = [];
    return e.items.forEach((it, i) => {
      if (it.kind !== "bank") return;
      let q = env.store.get("questions", it.qid);
      q ? q.verified || out.push(`C\xE2u ${i + 1}: ch\u01B0a \u0111\u01B0\u1EE3c gi\xE1o vi\xEAn x\xE1c th\u1EF1c`) : out.push(`C\xE2u ${i + 1}: c\xE2u h\u1ECFi \u0111\xE3 b\u1ECB xo\xE1`);
    }), out;
  }
  function examSummary(env, e) {
    var _a;
    let types = e.items.map((it) => {
      var _a2, _b;
      return it.kind === "tpl" ? (_a2 = TEMPLATES.find((t) => t.id === it.tpl)) == null ? void 0 : _a2.type : (_b = env.store.get("questions", it.qid)) == null ? void 0 : _b.type;
    });
    return {
      id: e.id,
      code: e.code,
      title: e.title,
      description: e.description,
      duration: e.duration,
      questionCount: e.items.length,
      counts: { mcq: types.filter((t) => t === "mcq").length, tf: types.filter((t) => t === "tf").length, sa: types.filter((t) => t === "sa").length },
      parentId: e.parentId,
      createdBy: e.createdBy,
      ownerOnly: !!e.ownerOnly,
      published: e.published,
      source: e.source || "manual",
      number: e.number,
      color: (_a = e.color) != null ? _a : e.number ? (e.number - 1) % 30 : Math.abs([...e.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 30,
      guest: !!e.guest,
      createdAt: e.createdAt
    };
  }
  function canSeeExam(e, u) {
    return (u == null ? void 0 : u.role) === "teacher" ? !0 : e.ownerOnly ? !!u && e.createdBy === u.id : e.published;
  }
  function finalizeIfExpired(env, a) {
    return a.status === "in_progress" && Date.now() > new Date(a.deadline).getTime() + 5e3 && submitInPlace(env, a, new Date(a.deadline)), a;
  }
  function submitInPlace(env, a, at) {
    let qs = resolveAttemptItems(env, a.items);
    a.status = "submitted", a.submittedAt = at.toISOString(), a.result = gradeAttempt(qs, a.responses, a.points, a.startedAt, at), env.store.put("attempts", a, a.userId);
  }
  function submitAttempt(env, a) {
    if (a.status === "submitted") return a;
    let n = /* @__PURE__ */ new Date();
    return submitInPlace(env, a, n.getTime() > new Date(a.deadline).getTime() ? new Date(a.deadline) : n), a;
  }
  function createAttempt(env, u, spec) {
    let qs = resolveAttemptItems(env, spec.items), start = /* @__PURE__ */ new Date(), a = {
      id: "at_" + env.randomId(),
      userId: u.id,
      examId: spec.examId,
      topicId: spec.topicId,
      assignmentId: spec.assignmentId,
      title: spec.title,
      mode: spec.mode,
      items: spec.items,
      meta: qs.map(metaOf),
      points: spec.points,
      responses: qs.map(emptyResponse),
      flags: qs.map(() => !1),
      startedAt: start.toISOString(),
      deadline: new Date(start.getTime() + spec.duration * 6e4).toISOString(),
      status: "in_progress"
    };
    return env.store.put("attempts", a, u.id), a;
  }
  function attemptView(env, a) {
    let qs = resolveAttemptItems(env, a.items), base = {
      id: a.id,
      title: a.title,
      mode: a.mode,
      examId: a.examId,
      topicId: a.topicId,
      status: a.status,
      startedAt: a.startedAt,
      deadline: a.deadline,
      submittedAt: a.submittedAt,
      responses: a.responses,
      flags: a.flags,
      points: a.points,
      serverNow: now()
    };
    return a.status === "in_progress" ? { ...base, questions: qs.map(toPublic) } : { ...base, questions: qs, result: a.result };
  }
  function practiceItems(env, topicKey, levels, count, seed) {
    let r = makeRng(seed), tpls = TEMPLATES.filter((t) => t.topic === topicKey && levels.includes(t.level)), bank = env.store.all("questions").filter((q) => q.topic === topicKey && q.verified && levels.includes(q.level)), pool = [];
    for (let t of tpls) for (let i = 0; i < 3; i++) pool.push({ kind: "tpl", tpl: t.id, seed: r.int(1, 2e9) });
    for (let b of bank) pool.push({ kind: "snap", q: bankToQuestion(b) });
    if (!pool.length) throw new HttpError(404, "Ch\u01B0a c\xF3 c\xE2u h\u1ECFi cho chuy\xEAn \u0111\u1EC1/m\u1EE9c \u0111\u1ED9 \u0111\xE3 ch\u1ECDn. Gi\xE1o vi\xEAn c\xF3 th\u1EC3 b\u1ED5 sung c\xE2u h\u1ECFi v\xE0o ng\xE2n h\xE0ng.");
    let chosen = r.shuffle(pool).slice(0, Math.min(count, pool.length)), typeOf = (x) => x.kind === "snap" ? x.q.type : TEMPLATES.find((t) => t.id === x.tpl).type, order = { mcq: 0, tf: 1, sa: 2 };
    return chosen.sort((a, b) => order[typeOf(a)] - order[typeOf(b)]);
  }
  function topicName(env, key, topics) {
    var _a;
    return ((_a = (topics || env.store.all("topics")).find((t) => t.key === key)) == null ? void 0 : _a.name) || key;
  }
  function round22(x) {
    return Math.round(x * 100) / 100;
  }
  function studentStats(env, userId) {
    let topicsAll = env.store.all("topics"), atts = env.store.findBy("attempts", userId).filter((a) => a.status === "submitted" && a.result).sort((a, b) => a.submittedAt < b.submittedAt ? -1 : 1), exams = atts.filter((a) => a.mode === "exam"), scores = exams.map((a) => a.result.score10), byTopic = {}, wrongMap = {}, totalQ = 0, totalCorrect = 0, totalTime = 0;
    for (let a of atts)
      totalTime += a.result.durationSec, a.meta.forEach((q, i) => {
        var _a;
        let r = a.result.perQuestion[i], t = byTopic[_a = q.topic] || (byTopic[_a] = { total: 0, correct: 0, earned: 0, max: 0 });
        if (t.total++, t.earned += r.score, t.max += r.max, totalQ++, r.correct)
          t.correct++, totalCorrect++;
        else {
          let key = q.source.split(":").slice(0, 2).join(":"), w = wrongMap[key] || (wrongMap[key] = { source: key, topic: q.topic, count: 0, lastAttemptId: a.id, index: i, stem: q.stem });
          w.count++, w.lastAttemptId = a.id, w.index = i, w.stem = q.stem;
        }
      });
    let topics = Object.entries(byTopic).map(([key, v]) => ({ key, name: topicName(env, key, topicsAll), ...v, rate: v.max ? v.earned / v.max : 0 })).sort((a, b) => a.rate - b.rate), last = atts[atts.length - 1];
    return {
      attemptsCount: atts.length,
      examsCount: exams.length,
      practiceCount: atts.length - exams.length,
      avgScore: scores.length ? round22(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      bestScore: scores.length ? Math.max(...scores) : null,
      lastScore: last ? last.result.score10 : null,
      lastTitle: (last == null ? void 0 : last.title) || null,
      correctRate: totalQ ? totalCorrect / totalQ : null,
      avgTimeSec: atts.length ? Math.round(totalTime / atts.length) : null,
      progress: atts.map((a) => ({ id: a.id, title: a.title, mode: a.mode, at: a.submittedAt, score10: a.result.score10 })),
      topics,
      weakTopics: topics.filter((t) => t.total >= 2 && t.rate < 0.6).slice(0, 3),
      frequentWrong: Object.values(wrongMap).sort((a, b) => b.count - a.count).slice(0, 10).map((w) => ({ ...w, topicName: topicName(env, w.topic, topicsAll) }))
    };
  }
  function buildReport(env, f) {
    let users = env.store.all("users"), classes = env.store.all("classes"), topicsAll = env.store.all("topics"), inClass = f.classId ? new Set(users.filter((u) => u.classIds.includes(f.classId)).map((u) => u.id)) : null, atts = env.store.all("attempts").filter((a) => a.status === "submitted" && a.result && (!inClass || inClass.has(a.userId)) && (!f.examId || a.examId === f.examId) && (!f.userId || a.userId === f.userId) && (!f.mode || a.mode === f.mode)), U = (id) => users.find((u) => u.id === id), classesOf = (id) => {
      var _a;
      return (((_a = U(id)) == null ? void 0 : _a.classIds) || []).map((c) => {
        var _a2;
        return (_a2 = classes.find((x) => x.id === c)) == null ? void 0 : _a2.name;
      }).filter(Boolean).join(", ");
    }, nameOf = (a) => {
      var _a;
      return ((_a = U(a.userId)) == null ? void 0 : _a.name) || (a.guestKey ? `${a.guestName || "Kh\xE1ch"} (luy\u1EC7n t\u1EF1 do)` : "(\u0111\xE3 xo\xE1)");
    }, rows = atts.map((a) => {
      var _a;
      return {
        attemptId: a.id,
        student: nameOf(a),
        email: ((_a = U(a.userId)) == null ? void 0 : _a.email) || (a.guestKey, ""),
        classes: a.guestKey ? a.guestClass || "" : classesOf(a.userId),
        title: a.title,
        mode: a.mode,
        score10: a.result.score10,
        score: a.result.score,
        max: a.result.max,
        correct: a.result.correctCount,
        wrong: a.result.wrongCount,
        blank: a.result.blankCount,
        total: a.meta.length,
        durationMin: round22(a.result.durationSec / 60),
        submittedAt: a.submittedAt
      };
    }).sort((a, b) => a.submittedAt < b.submittedAt ? 1 : -1), agg = (list) => {
      let s = list.map((a) => a.result.score10), q = list.reduce((x, a) => x + a.meta.length, 0), c = list.reduce((x, a) => x + a.result.correctCount, 0);
      return { count: list.length, avg: s.length ? round22(s.reduce((x, y) => x + y, 0) / s.length) : 0, best: s.length ? Math.max(...s) : 0, worst: s.length ? Math.min(...s) : 0, correctRate: q ? round22(c / q) : 0 };
    }, group = (keyFn) => {
      var _a;
      let m2 = {};
      for (let a of atts) (m2[_a = keyFn(a)] || (m2[_a] = [])).push(a);
      return Object.entries(m2);
    }, byStudent = group((a) => a.guestKey ? "guest:" + (a.guestName || "Kh\xE1ch") + "|" + (a.guestClass || "") : a.userId).map(([id, list]) => {
      var _a;
      return { id, student: nameOf(list[0]), email: ((_a = U(id)) == null ? void 0 : _a.email) || "", classes: list[0].guestKey ? list[0].guestClass || "" : classesOf(id), ...agg(list) };
    }), byExam = group((a) => a.examId || "practice:" + (a.topicId || "")).map(([id, list]) => ({ id, title: list[0].title, ...agg(list) })), byClass = classes.filter((c) => !f.classId || c.id === f.classId).map((c) => ({ id: c.id, name: c.name, ...agg(atts.filter((a) => {
      var _a;
      return (_a = U(a.userId)) == null ? void 0 : _a.classIds.includes(c.id);
    })) })), topicMap = {}, wrong = {};
    for (let a of atts)
      a.meta.forEach((q, i) => {
        var _a;
        let r = a.result.perQuestion[i], t = topicMap[_a = q.topic] || (topicMap[_a] = { total: 0, correct: 0, earned: 0, max: 0 });
        t.total++, t.earned += r.score, t.max += r.max, r.correct && t.correct++;
        let key = q.source.split(":").slice(0, 2).join(":"), w = wrong[key] || (wrong[key] = { key, topic: q.topic, stem: q.stem, wrong: 0, total: 0 });
        w.total++, r.correct || w.wrong++;
      });
    return {
      summary: agg(atts),
      rows,
      byStudent,
      byExam,
      byClass,
      byTopic: Object.entries(topicMap).map(([key, v]) => ({ key, name: topicName(env, key, topicsAll), ...v, rate: v.max ? round22(v.earned / v.max) : 0 })).sort((a, b) => a.rate - b.rate),
      frequentWrong: Object.values(wrong).filter((w) => w.wrong > 0).map((w) => ({ ...w, topicName: topicName(env, w.topic, topicsAll), wrongRate: round22(w.wrong / w.total) })).sort((a, b) => b.wrong - a.wrong || b.wrongRate - a.wrongRate).slice(0, 15)
    };
  }
  function normalizePoints(p) {
    let tf2 = Array.isArray(p == null ? void 0 : p.tf) && p.tf.length === 5 && p.tf.every((x) => typeof x == "number" && x >= 0) ? p.tf.map(Number) : [...DEFAULT_POINTS.tf], mcq2 = typeof (p == null ? void 0 : p.mcq) == "number" && p.mcq >= 0 ? p.mcq : DEFAULT_POINTS.mcq, sa2 = typeof (p == null ? void 0 : p.sa) == "number" && p.sa >= 0 ? p.sa : DEFAULT_POINTS.sa;
    return { mcq: mcq2, tf: tf2, sa: sa2 };
  }
  var SEED_VERSION = "3";
  function systemExam(e, t) {
    return {
      id: "e_" + e.code.toLowerCase().replace(/[^a-z0-9]/g, ""),
      code: e.code,
      title: e.title,
      description: EXAM_DESCRIPTION,
      duration: 90,
      items: standardExamItems(e.seed),
      points: { ...DEFAULT_POINTS, tf: [...DEFAULT_POINTS.tf] },
      createdBy: "system",
      source: "system",
      number: e.number,
      color: (e.number - 1) % 30,
      guest: !0,
      published: !0,
      createdAt: t
    };
  }
  function ensureSeed(env, hash) {
    var _a;
    if (env.prop("SEED_VERSION") === SEED_VERSION && env.store.all("topics").length) return;
    let t = now(), topics = env.store.all("topics");
    for (let tp of SEED_TOPICS) topics.some((x) => x.key === tp.key) || env.store.put("topics", { ...tp, id: "t_" + tp.key });
    let exams = env.store.all("exams");
    for (let e of SEED_EXAMS) {
      let fresh = systemExam(e, t), cur = exams.find((x) => x.id === fresh.id);
      cur ? cur.createdBy === "system" && env.store.put("exams", { ...cur, title: fresh.title, description: EXAM_DESCRIPTION, number: e.number, color: fresh.color, guest: (_a = cur.guest) != null ? _a : !0 }) : env.store.put("exams", fresh);
    }
    if (env.demo && !env.store.get("users", "u_demo_gv")) {
      let cls = { id: "c_demo", name: "12A1 (l\u1EDBp m\u1EABu)", code: "DEMO12", teacherId: "u_demo_gv", createdAt: t };
      env.store.put("classes", cls), env.store.put("users", { id: "u_demo_gv", email: "giaovien@demo.vn", name: "Gi\xE1o vi\xEAn Demo", role: "teacher", passwordHash: hash("giaovien123"), classIds: [], createdAt: t }, "giaovien@demo.vn"), env.store.put("users", { id: "u_demo_hs", email: "hocsinh@demo.vn", name: "H\u1ECDc sinh Demo", role: "student", passwordHash: hash("hocsinh123"), classIds: [cls.id], createdAt: t }, "hocsinh@demo.vn");
    }
    env.setProp("SEED_VERSION", SEED_VERSION);
  }
  function nextExamNumber(env) {
    return Math.max(0, ...env.store.all("exams").map((e) => e.number || 0)) + 1;
  }

  // src/server/ai.ts
  var TOPIC_KEYS = {
    "dao-ham": "\u1EE8ng d\u1EE5ng \u0111\u1EA1o h\xE0m, kh\u1EA3o s\xE1t h\xE0m s\u1ED1",
    "tich-phan": "Nguy\xEAn h\xE0m \u2013 t\xEDch ph\xE2n v\xE0 \u1EE9ng d\u1EE5ng",
    oxyz: "Ph\u01B0\u01A1ng ph\xE1p to\u1EA1 \u0111\u1ED9 trong kh\xF4ng gian Oxyz",
    "thong-ke": "Th\u1ED1ng k\xEA \u2013 m\u1EABu s\u1ED1 li\u1EC7u gh\xE9p nh\xF3m",
    "xac-suat": "X\xE1c su\u1EA5t c\xF3 \u0111i\u1EC1u ki\u1EC7n, c\xF4ng th\u1EE9c Bayes",
    "mu-log": "H\xE0m s\u1ED1 m\u0169 v\xE0 logarit",
    hhkg: "H\xECnh h\u1ECDc kh\xF4ng gian (g\xF3c, kho\u1EA3ng c\xE1ch, th\u1EC3 t\xEDch)",
    "lg-day-so": "L\u01B0\u1EE3ng gi\xE1c, d\xE3y s\u1ED1, c\u1EA5p s\u1ED1"
  }, DEFAULT_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-2.5-flash"];
  function aiConfig(env) {
    return {
      provider: env.prop("AI_PROVIDER") === "openai" ? "openai" : "gemini",
      geminiKey: env.prop("GEMINI_API_KEY") || "",
      geminiModel: env.prop("GEMINI_MODEL") || DEFAULT_GEMINI_MODELS[0],
      openaiKey: env.prop("OPENAI_API_KEY") || "",
      openaiModel: env.prop("OPENAI_MODEL") || "",
      openaiBase: (env.prop("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/+$/, "")
    };
  }
  var FORMAT_RULES = `QUY T\u1EAEC TR\xCCNH B\xC0Y (b\u1EAFt bu\u1ED9c):
- M\u1ECDi bi\u1EC3u th\u1EE9c to\xE1n vi\u1EBFt b\u1EB1ng LaTeX \u0111\u1EB7t trong $...$ (trong d\xF2ng) ho\u1EB7c $$...$$ (c\xF4ng th\u1EE9c ri\xEAng d\xF2ng). KH\xD4NG d\xF9ng \\( \\) hay \\[ \\].
- D\xF9ng \\dfrac, \\sqrt, \\overrightarrow, \\vec, \\left( \\right), \\begin{cases}...\\end{cases}, \\displaystyle\\int, \\lim\\limits.
- S\u1ED1 th\u1EADp ph\xE2n trong c\xF4ng th\u1EE9c d\xF9ng d\u1EA5u ph\u1EA9y d\u1EA1ng {,} v\xED d\u1EE5 $2{,}5$. To\u1EA1 \u0111\u1ED9 \u0111i\u1EC3m vi\u1EBFt $A(1;\\,2;\\,3)$.
- Ph\u01B0\u01A1ng \xE1n tr\u1EAFc nghi\u1EC7m KH\xD4NG ghi ch\u1EEF "A.", m\u1EC7nh \u0111\u1EC1 \u0111\xFAng/sai KH\xD4NG ghi "a)".
- L\u1EDDi gi\u1EA3i tr\xECnh b\xE0y t\u1EEBng b\u01B0\u1EDBc, gi\u1EA3i th\xEDch l\xFD do d\xF9ng c\xF4ng th\u1EE9c v\xE0 c\xE1c b\u01B0\u1EDBc bi\u1EBFn \u0111\u1ED5i quan tr\u1ECDng; xu\u1ED1ng d\xF2ng b\u1EB1ng \\n\\n gi\u1EEFa c\xE1c b\u01B0\u1EDBc.
- \u0110\xE1p s\u1ED1 c\xE2u tr\u1EA3 l\u1EDDi ng\u1EAFn l\xE0 m\u1ED9t s\u1ED1 vi\u1EBFt \u0111\u01B0\u1EE3c trong t\u1ED1i \u0111a 4 k\xFD t\u1EF1 (k\u1EC3 c\u1EA3 d\u1EA5u "-" v\xE0 d\u1EA5u ","); n\u1EBFu c\u1EA7n l\xE0m tr\xF2n ph\u1EA3i ghi r\xF5 trong \u0111\u1EC1.
- Ch\u1EC9 tr\u1EA3 v\u1EC1 JSON h\u1EE3p l\u1EC7 (nh\u1EDB nh\xE2n \u0111\xF4i d\u1EA5u \\ trong chu\u1ED7i JSON).`, QUESTION_SCHEMA_TEXT = `M\u1ED7i c\xE2u h\u1ECFi l\xE0 m\u1ED9t \u0111\u1ED1i t\u01B0\u1EE3ng JSON:
{"number": s\u1ED1 th\u1EE9 t\u1EF1 c\xE2u trong \u0111\u1EC1 (n\u1EBFu c\xF3),
 "type": "mcq" (tr\u1EAFc nghi\u1EC7m 4 ph\u01B0\u01A1ng \xE1n) | "tf" (\u0111\xFAng/sai 4 \xFD) | "sa" (tr\u1EA3 l\u1EDDi ng\u1EAFn),
 "stem": "\u0111\u1EC1 b\xE0i",
 "options": ["...","...","...","..."]            // ch\u1EC9 v\u1EDBi mcq
 "answer": "A"|"B"|"C"|"D"|null                    // ch\u1EC9 v\u1EDBi mcq
 "statements": ["...","...","...","..."]         // ch\u1EC9 v\u1EDBi tf
 "tfAnswers": [true,false,true,false] | null        // ch\u1EC9 v\u1EDBi tf
 "saAnswer": s\u1ED1 | null, "saDecimals": 0|1|2       // ch\u1EC9 v\u1EDBi sa
 "solution": "l\u1EDDi gi\u1EA3i chi ti\u1EBFt ho\u1EB7c chu\u1ED7i r\u1ED7ng",
 "level": "NB"|"TH"|"VD"|"VDC",
 "topic": m\u1ED9t trong ${Object.keys(TOPIC_KEYS).map((k) => `"${k}"`).join(", ")} (g\u1EA7n nh\u1EA5t),
 "hasFigure": true|false, "figureDescription": "m\xF4 t\u1EA3 h\xECnh v\u1EBD \u0111\u1EE7 \u0111\u1EC3 v\u1EBD l\u1EA1i (n\u1EBFu c\xF3)"}`;
  function repairLatex(v) {
    if (typeof v == "string")
      return v.replace(/\u000c/g, "\\f").replace(/\u0008/g, "\\b").replace(/\r(?=[a-zA-Z])/g, "\\r").replace(/\t(?=[a-zA-Z])/g, "\\t").replace(/\n(?=(eq|e\b|abla|ot|otin|u\b|mid|leq|geq|parallel|subseteq|exists)\b)/g, "\\n");
    if (Array.isArray(v)) return v.map(repairLatex);
    if (v && typeof v == "object") {
      let o = {};
      for (let k of Object.keys(v)) o[k] = repairLatex(v[k]);
      return o;
    }
    return v;
  }
  function parseJsonLoose(text) {
    let t = text.trim(), fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
    fence && (t = fence[1].trim());
    let first = Math.min(...["{", "["].map((c) => t.indexOf(c) < 0 ? 1 / 0 : t.indexOf(c)));
    first > 0 && first < 1 / 0 && (t = t.slice(first));
    try {
      return repairLatex(JSON.parse(t));
    } catch {
      let fixed = t.replace(/(^|[^\\])((?:\\\\)*)\\(?=[a-zA-Z]{2})/g, "$1$2\\\\").replace(/(^|[^\\])((?:\\\\)*)\\(?=[{}(),;!|%# ])/g, "$1$2\\\\");
      try {
        return repairLatex(JSON.parse(fixed));
      } catch {
        throw new HttpError(502, "AI tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng JSON. H\xE3y th\u1EED l\u1EA1i (c\xF3 th\u1EC3 gi\u1EA3m s\u1ED1 trang/s\u1ED1 c\xE2u m\u1ED7i l\u1EA7n).");
      }
    }
  }
  function callGemini(env, system, parts, temperature) {
    var _a, _b, _c, _d;
    let cfg = aiConfig(env);
    if (!cfg.geminiKey) throw new HttpError(400, "Ch\u01B0a c\u1EA5u h\xECnh kho\xE1 Gemini API. V\xE0o Qu\u1EA3n tr\u1ECB \u2192 C\xE0i \u0111\u1EB7t AI \u0111\u1EC3 nh\u1EADp kho\xE1.");
    let models = [cfg.geminiModel, ...DEFAULT_GEMINI_MODELS.filter((x) => x !== cfg.geminiModel)], body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: parts.map((p) => p.inline ? { inline_data: { mime_type: p.inline.mime, data: p.inline.data } } : { text: p.text }) }],
      generationConfig: { responseMimeType: "application/json", temperature }
    }, lastErr = "";
    for (let model of models) {
      let res = env.postJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, body, { "x-goog-api-key": cfg.geminiKey });
      if (res.status === 200) {
        let data = JSON.parse(res.text), cand = (_a = data.candidates) == null ? void 0 : _a[0], text = (((_b = cand == null ? void 0 : cand.content) == null ? void 0 : _b.parts) || []).filter((p) => !p.thought && p.text).map((p) => p.text).join("");
        if (!text) throw new HttpError(502, `AI kh\xF4ng tr\u1EA3 l\u1EDDi (l\xFD do: ${(cand == null ? void 0 : cand.finishReason) || ((_c = data.promptFeedback) == null ? void 0 : _c.blockReason) || "kh\xF4ng r\xF5"}).`);
        return text;
      }
      let msg = res.text;
      try {
        msg = ((_d = JSON.parse(res.text).error) == null ? void 0 : _d.message) || msg;
      } catch {
      }
      if (lastErr = msg, res.status !== 404)
        throw res.status === 429 ? new HttpError(429, "\u0110\xE3 h\u1EBFt h\u1EA1n m\u1EE9c g\u1ECDi Gemini (quota). Vui l\xF2ng th\u1EED l\u1EA1i sau \xEDt ph\xFAt ho\u1EB7c d\xF9ng kho\xE1 kh\xE1c.") : res.status === 400 && /API key/i.test(msg) ? new HttpError(400, "Kho\xE1 Gemini API kh\xF4ng h\u1EE3p l\u1EC7.") : res.status === 403 ? new HttpError(403, "Kho\xE1 Gemini API kh\xF4ng c\xF3 quy\u1EC1n: " + msg.slice(0, 200)) : new HttpError(502, `Gemini b\xE1o l\u1ED7i (${res.status}): ${msg.slice(0, 300)}`);
    }
    throw new HttpError(502, "Kh\xF4ng t\xECm th\u1EA5y m\u1EABu Gemini ph\xF9 h\u1EE3p. Ki\u1EC3m tra t\xEAn m\u1EABu trong C\xE0i \u0111\u1EB7t AI. Chi ti\u1EBFt: " + lastErr.slice(0, 200));
  }
  function callOpenAI(env, system, parts, temperature) {
    var _a, _b, _c, _d;
    let cfg = aiConfig(env);
    if (!cfg.openaiKey || !cfg.openaiModel) throw new HttpError(400, "Ch\u01B0a c\u1EA5u h\xECnh kho\xE1 v\xE0 t\xEAn m\u1EABu OpenAI trong C\xE0i \u0111\u1EB7t AI.");
    let content = parts.map((p) => p.text ? { type: "text", text: p.text } : p.inline.mime === "application/pdf" ? { type: "file", file: { filename: "de-thi.pdf", file_data: `data:application/pdf;base64,${p.inline.data}` } } : { type: "image_url", image_url: { url: `data:${p.inline.mime};base64,${p.inline.data}` } }), res = env.postJson(
      `${cfg.openaiBase}/chat/completions`,
      { model: cfg.openaiModel, temperature, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content }] },
      { Authorization: `Bearer ${cfg.openaiKey}` }
    );
    if (res.status !== 200) {
      let msg = res.text;
      try {
        msg = ((_a = JSON.parse(res.text).error) == null ? void 0 : _a.message) || msg;
      } catch {
      }
      throw res.status === 429 ? new HttpError(429, "\u0110\xE3 h\u1EBFt h\u1EA1n m\u1EE9c g\u1ECDi OpenAI. Th\u1EED l\u1EA1i sau.") : new HttpError(502, `OpenAI b\xE1o l\u1ED7i (${res.status}): ${msg.slice(0, 300)}`);
    }
    return ((_d = (_c = (_b = JSON.parse(res.text).choices) == null ? void 0 : _b[0]) == null ? void 0 : _c.message) == null ? void 0 : _d.content) || "";
  }
  function callAI(env, system, parts, temperature = 0.2) {
    if (env.aiMock) return mockAI(system, parts);
    let text = aiConfig(env).provider === "openai" ? callOpenAI(env, system, parts, temperature) : callGemini(env, system, parts, temperature);
    return parseJsonLoose(text);
  }
  var LETTER = ["A", "B", "C", "D"];
  function toNum(v) {
    if (typeof v == "number" && isFinite(v)) return v;
    if (typeof v == "string") {
      let t = v.trim().replace(",", ".").replace(/[^0-9.\-]/g, "");
      if (t && isFinite(Number(t))) return Number(t);
    }
  }
  function cleanLead(s, re) {
    return String(s != null ? s : "").replace(re, "").trim();
  }
  function normalizeDraft(raw, defaults = {}) {
    var _a, _b, _c;
    let type = (raw == null ? void 0 : raw.type) === "tf" || (raw == null ? void 0 : raw.type) === "sa" ? raw.type : "mcq", level = ["NB", "TH", "VD", "VDC"].includes(raw == null ? void 0 : raw.level) ? raw.level : defaults.level || "TH", topic = TOPIC_KEYS[raw == null ? void 0 : raw.topic] ? raw.topic : defaults.topic || "dao-ham", d = {
      type,
      level,
      topic,
      stem: String((_a = raw == null ? void 0 : raw.stem) != null ? _a : "").trim(),
      solution: String((_b = raw == null ? void 0 : raw.solution) != null ? _b : "").trim(),
      number: typeof (raw == null ? void 0 : raw.number) == "number" ? raw.number : toNum(raw == null ? void 0 : raw.number),
      sourceIndex: typeof (raw == null ? void 0 : raw.sourceIndex) == "number" ? raw.sourceIndex : void 0,
      figureNote: raw != null && raw.hasFigure ? String((raw == null ? void 0 : raw.figureDescription) || "\u0110\u1EC1 g\u1ED1c c\xF3 h\xECnh v\u1EBD.").trim() : void 0,
      errors: []
    };
    if (type === "mcq") {
      d.options = (Array.isArray(raw == null ? void 0 : raw.options) ? raw.options : []).slice(0, 4).map((o) => cleanLead(o, /^\s*[A-D][.)]\s*/));
      let a = typeof (raw == null ? void 0 : raw.answer) == "number" ? raw.answer : LETTER.indexOf(String((_c = raw == null ? void 0 : raw.answer) != null ? _c : "").trim().toUpperCase().charAt(0));
      a >= 0 && a <= 3 && (d.answer = a);
    } else type === "tf" ? (d.statements = (Array.isArray(raw == null ? void 0 : raw.statements) ? raw.statements : []).slice(0, 4).map((o) => cleanLead(o, /^\s*[a-d][.)]\s*/)), Array.isArray(raw == null ? void 0 : raw.tfAnswers) && raw.tfAnswers.length === 4 && (d.tfAnswers = raw.tfAnswers.map((x) => x === !0 || x === "true" || x === "\u0110" || x === "D"))) : (d.saAnswer = toNum(raw == null ? void 0 : raw.saAnswer), d.saDecimals = [0, 1, 2].includes(raw == null ? void 0 : raw.saDecimals) ? raw.saDecimals : d.saAnswer !== void 0 && !Number.isInteger(d.saAnswer) ? 2 : 0, d.saAnswer !== void 0 && (d.saAnswer = round(d.saAnswer, d.saDecimals)));
    return d.errors = checkDraft(d), d;
  }
  function shuffleOptions(d) {
    if (d.type !== "mcq" || !d.options || d.options.length !== 4 || d.answer === void 0) return d;
    let order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    let options = order.map((k) => d.options[k]), answer = order.indexOf(d.answer), L = "ABCD", solution = d.solution.replace(/(đáp án|phương án|chọn)\s+([A-D])\b/gi, (m2, w, x) => `${w} ${L[order.indexOf(L.indexOf(x.toUpperCase()))]}`);
    return { ...d, options, answer, solution };
  }
  function checkDraft(d) {
    var _a;
    let missingKey = d.type === "mcq" && d.answer === void 0 || d.type === "tf" && !d.tfAnswers || d.type === "sa" && d.saAnswer === void 0, errs = validateQuestion({ ...d, solution: d.solution || "(ch\u01B0a c\xF3)", saAnswer: (_a = d.saAnswer) != null ? _a : d.type === "sa" ? 0 : void 0 });
    return missingKey && errs.unshift("Ch\u01B0a c\xF3 \u0111\xE1p \xE1n"), d.solution || errs.push("Ch\u01B0a c\xF3 l\u1EDDi gi\u1EA3i"), errs;
  }
  var SYS_EXPERT = "B\u1EA1n l\xE0 gi\xE1o vi\xEAn To\xE1n THPT Vi\u1EC7t Nam gi\xE0u kinh nghi\u1EC7m ra \u0111\u1EC1 thi t\u1ED1t nghi\u1EC7p THPT (ch\u01B0\u01A1ng tr\xECnh GDPT 2018), c\u1EA9n th\u1EADn, ch\xEDnh x\xE1c tuy\u1EC7t \u0111\u1ED1i v\u1EC1 to\xE1n h\u1ECDc.";
  function aiExtract(env, file, note) {
    let prompt = `\u0110\xE2y l\xE0 m\u1ED9t ph\u1EA7n c\u1EE7a \u0111\u1EC1 thi To\xE1n (${note || "to\xE0n b\u1ED9 t\xE0i li\u1EC7u"}). H\xE3y TR\xCDCH XU\u1EA4T CH\xCDNH X\xC1C t\u1EEBng c\xE2u h\u1ECFi c\xF3 trong t\xE0i li\u1EC7u, gi\u1EEF nguy\xEAn n\u1ED9i dung, KH\xD4NG t\u1EF1 s\u1EEDa \u0111\u1EC1, KH\xD4NG b\u1ECF s\xF3t c\xE2u.
- Nh\u1EADn di\u1EC7n lo\u1EA1i c\xE2u: Ph\u1EA7n I tr\u1EAFc nghi\u1EC7m nhi\u1EC1u ph\u01B0\u01A1ng \xE1n (mcq), Ph\u1EA7n II \u0111\xFAng/sai 4 \xFD (tf), Ph\u1EA7n III tr\u1EA3 l\u1EDDi ng\u1EAFn (sa).
- N\u1EBFu t\xE0i li\u1EC7u c\xF3 \u0111\xE1p \xE1n/l\u1EDDi gi\u1EA3i c\u1EE7a c\xE2u th\xEC \u0111i\u1EC1n; n\u1EBFu KH\xD4NG c\xF3 th\xEC \u0111\u1EC3 answer/tfAnswers/saAnswer = null v\xE0 solution = "".
- C\xE2u c\xF3 h\xECnh v\u1EBD, \u0111\u1ED3 th\u1ECB, b\u1EA3ng bi\u1EBFn thi\xEAn: hasFigure = true v\xE0 m\xF4 t\u1EA3 chi ti\u1EBFt (to\u1EA1 \u0111\u1ED9 \u0111i\u1EC3m, c\xE1c gi\xE1 tr\u1ECB trong b\u1EA3ng bi\u1EBFn thi\xEAn...) trong figureDescription; b\u1EA3ng s\u1ED1 li\u1EC7u th\xEC chuy\u1EC3n th\xE0nh b\u1EA3ng trong stem b\u1EB1ng LaTeX \\begin{array}.
- N\u1EBFu m\u1ED9t c\xE2u b\u1ECB c\u1EAFt \u1EDF \u0111\u1EA7u/cu\u1ED1i trang, v\u1EABn tr\xEDch ph\u1EA7n nh\xECn th\u1EA5y.
Tr\u1EA3 v\u1EC1 JSON d\u1EA1ng {"questions":[...]}.
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`, out = callAI(env, SYS_EXPERT, [{ inline: file }, { text: prompt }], 0.1);
    return ((out == null ? void 0 : out.questions) || []).map((q) => normalizeDraft(q));
  }
  function aiAnswerKey(env, file) {
    let out = callAI(env, SYS_EXPERT, [{ inline: file }, { text: `T\xECm B\u1EA2NG \u0110\xC1P \xC1N (n\u1EBFu c\xF3) trong t\xE0i li\u1EC7u \u0111\u1EC1 thi n\xE0y. Tr\u1EA3 v\u1EC1 JSON {"answers":[{"part":"I"|"II"|"III","number":s\u1ED1 c\xE2u,"answer":"..."}]}.
- Ph\u1EA7n I: answer l\xE0 "A"/"B"/"C"/"D". Ph\u1EA7n II: answer l\xE0 chu\u1ED7i 4 k\xFD t\u1EF1 \u0110/S theo th\u1EE9 t\u1EF1 a,b,c,d (v\xED d\u1EE5 "\u0110S\u0110S"). Ph\u1EA7n III: answer l\xE0 \u0111\xE1p s\u1ED1 (v\xED d\u1EE5 "2,5").
N\u1EBFu kh\xF4ng c\xF3 b\u1EA3ng \u0111\xE1p \xE1n, tr\u1EA3 v\u1EC1 {"answers":[]}.` }], 0);
    return (out == null ? void 0 : out.answers) || [];
  }
  function aiGenerate(env, spec) {
    let typeName = { mcq: "tr\u1EAFc nghi\u1EC7m nhi\u1EC1u ph\u01B0\u01A1ng \xE1n (4 ph\u01B0\u01A1ng \xE1n, 1 \u0111\xE1p \xE1n \u0111\xFAng)", tf: "\u0111\xFAng/sai (4 m\u1EC7nh \u0111\u1EC1 a, b, c, d)", sa: "tr\u1EA3 l\u1EDDi ng\u1EAFn (\u0111\xE1p s\u1ED1 l\xE0 m\u1ED9t s\u1ED1)" }[spec.type], prompt = `H\xE3y so\u1EA1n ${spec.count} c\xE2u h\u1ECFi M\u1EDAI, kh\xE1c nhau, lo\u1EA1i ${typeName}, chuy\xEAn \u0111\u1EC1 "${TOPIC_KEYS[spec.topic] || spec.topic}", m\u1EE9c \u0111\u1ED9 ${spec.level} (NB=nh\u1EADn bi\u1EBFt, TH=th\xF4ng hi\u1EC3u, VD=v\u1EADn d\u1EE5ng, VDC=v\u1EADn d\u1EE5ng cao), theo \u0111\u1ECBnh d\u1EA1ng \u0111\u1EC1 thi t\u1ED1t nghi\u1EC7p THPT m\xF4n To\xE1n.
${spec.request ? `Y\xEAu c\u1EA7u th\xEAm c\u1EE7a gi\xE1o vi\xEAn: ${spec.request}
` : ""}Y\xEAu c\u1EA7u ch\u1EA5t l\u01B0\u1EE3ng:
- \u0110\u1EE7 d\u1EEF ki\u1EC7n, \u0111\xE1p \xE1n duy nh\u1EA5t, s\u1ED1 li\u1EC7u \u0111\u1EB9p, ki\u1EC3m tra \u0111i\u1EC1u ki\u1EC7n x\xE1c \u0111\u1ECBnh v\xE0 \u0111\u01A1n v\u1ECB.
- T\u1EF1 gi\u1EA3i l\u1EA1i \u0111\u1EC3 ch\u1EAFc ch\u1EAFn \u0111\xE1p \xE1n \u0111\xFAng; ph\u01B0\u01A1ng \xE1n nhi\u1EC5u h\u1EE3p l\xFD (sai l\u1EA7m th\u01B0\u1EDDng g\u1EB7p).
- Tr\xE1nh c\xE2u b\u1EAFt bu\u1ED9c ph\u1EA3i nh\xECn h\xECnh; n\u1EBFu c\u1EA7n h\xECnh h\xE3y m\xF4 t\u1EA3 \u0111\u1EA7y \u0111\u1EE7 b\u1EB1ng l\u1EDDi trong \u0111\u1EC1.
- C\xE2u \u0111\xFAng/sai n\xEAn c\xF3 c\u1EA3 m\u1EC7nh \u0111\u1EC1 \u0111\xFAng v\xE0 m\u1EC7nh \u0111\u1EC1 sai, m\u1EE9c \u0111\u1ED9 t\u0103ng d\u1EA7n t\u1EEB a \u0111\u1EBFn d.
Tr\u1EA3 v\u1EC1 JSON {"questions":[...]} v\u1EDBi "topic":"${spec.topic}", "level":"${spec.level}", "type":"${spec.type}".
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`, out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.7);
    return ((out == null ? void 0 : out.questions) || []).map((q) => (env.aiMock ? (x) => x : shuffleOptions)(normalizeDraft({ ...q, type: spec.type }, { topic: spec.topic, level: spec.level })));
  }
  function aiSimilar(env, sources) {
    let list = sources.map((q, i) => ({ sourceIndex: i, type: q.type, level: q.level, topic: q.topic, stem: q.stem, options: q.options, statements: q.statements, figureDescription: q.figureNote })), prompt = `D\u01B0\u1EDBi \u0111\xE2y l\xE0 c\xE1c c\xE2u h\u1ECFi g\u1ED1c. V\u1EDBi M\u1ED6I c\xE2u g\u1ED1c, h\xE3y so\u1EA1n \u0111\xFAng 1 c\xE2u T\u01AF\u01A0NG T\u1EF0:
- Gi\u1EEF nguy\xEAn d\u1EA1ng to\xE1n, ki\u1EBFn th\u1EE9c, lo\u1EA1i c\xE2u (mcq/tf/sa), m\u1EE9c \u0111\u1ED9 v\xE0 m\u1EE5c ti\xEAu \u0111\xE1nh gi\xE1.
- Thay \u0111\u1ED5i s\u1ED1 li\u1EC7u, bi\u1EC3u th\u1EE9c, tham s\u1ED1 ho\u1EB7c ng\u1EEF c\u1EA3nh cho ph\xF9 h\u1EE3p; KH\xD4NG thay s\u1ED1 m\xE1y m\xF3c l\xE0m c\xE2u sai ho\u1EB7c m\u1EA5t \xFD ngh\u0129a; ki\u1EC3m tra \u0111i\u1EC1u ki\u1EC7n x\xE1c \u0111\u1ECBnh, mi\u1EC1n gi\xE1 tr\u1ECB, \u0111\u01A1n v\u1ECB.
- T\xEDnh l\u1EA1i \u0111\xE1p \xE1n ch\xEDnh x\xE1c v\xE0 vi\u1EBFt l\u1EDDi gi\u1EA3i chi ti\u1EBFt t\u1EEBng b\u01B0\u1EDBc.
- N\u1EBFu c\xE2u g\u1ED1c d\u1EF1a v\xE0o h\xECnh v\u1EBD, h\xE3y chuy\u1EC3n th\xE0nh d\u1EEF ki\u1EC7n m\xF4 t\u1EA3 b\u1EB1ng l\u1EDDi (kh\xF4ng c\u1EA7n h\xECnh).
- Ghi "sourceIndex" b\u1EB1ng ch\u1EC9 s\u1ED1 c\xE2u g\u1ED1c t\u01B0\u01A1ng \u1EE9ng.
C\xE2u g\u1ED1c (JSON): ${JSON.stringify(list)}
Tr\u1EA3 v\u1EC1 JSON {"questions":[...]}.
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`, out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.6);
    return ((out == null ? void 0 : out.questions) || []).map((q, i) => {
      let src = sources[typeof (q == null ? void 0 : q.sourceIndex) == "number" ? q.sourceIndex : i] || sources[0], d = normalizeDraft({ ...q, type: (q == null ? void 0 : q.type) || src.type }, { topic: src.topic, level: src.level });
      return env.aiMock ? d : shuffleOptions(d);
    });
  }
  function answerText(d) {
    return d.type === "mcq" ? d.answer === void 0 ? "?" : LETTER[d.answer] : d.type === "tf" ? d.tfAnswers ? d.tfAnswers.map((x) => x ? "\u0110" : "S").join("") : "?" : d.saAnswer === void 0 ? "?" : String(d.saAnswer).replace(".", ",");
  }
  function aiSolveCheck(env, drafts2) {
    let list = drafts2.map((q, i) => ({ index: i, type: q.type, stem: q.stem, options: q.options, statements: q.statements, figureDescription: q.figureNote, saDecimals: q.saDecimals })), prompt = `H\xE3y GI\u1EA2I \u0110\u1ED8C L\u1EACP v\xE0 c\u1EA9n th\u1EADn t\u1EEBng c\xE2u sau (t\u1EF1 ki\u1EC3m tra l\u1EA1i k\u1EBFt qu\u1EA3). Tr\u1EA3 v\u1EC1 JSON {"answers":[{"index":i,"answer":...,"brief":"t\xF3m t\u1EAFt c\xE1ch gi\u1EA3i 1-2 c\xE2u"}]}:
- mcq: answer l\xE0 "A"/"B"/"C"/"D".
- tf: answer l\xE0 m\u1EA3ng 4 gi\xE1 tr\u1ECB true/false cho a, b, c, d.
- sa: answer l\xE0 s\u1ED1 (l\xE0m tr\xF2n theo saDecimals ch\u1EEF s\u1ED1 th\u1EADp ph\xE2n n\u1EBFu \u0111\u1EC1 y\xEAu c\u1EA7u).
N\u1EBFu \u0111\u1EC1 sai, thi\u1EBFu d\u1EEF ki\u1EC7n ho\u1EB7c kh\xF4ng c\xF3 \u0111\xE1p \xE1n \u0111\xFAng, answer = null v\xE0 ghi l\xFD do trong brief.
C\xE1c c\xE2u (JSON): ${JSON.stringify(list)}`, out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0), arr = (out == null ? void 0 : out.answers) || [], at = (/* @__PURE__ */ new Date()).toISOString(), answers = [], checks = drafts2.map((d, i) => {
      var _a, _b;
      let r = (_a = arr.find((x) => x.index === i)) != null ? _a : arr[i];
      if (!r || r.answer === null || r.answer === void 0)
        return answers.push(null), { status: "unsolved", note: (r == null ? void 0 : r.brief) || "AI kh\xF4ng gi\u1EA3i \u0111\u01B0\u1EE3c ho\u1EB7c cho r\u1EB1ng \u0111\u1EC1 c\xF3 v\u1EA5n \u0111\u1EC1.", at };
      let probe = normalizeDraft({ type: d.type, stem: "x", options: d.options, statements: d.statements, answer: r.answer, tfAnswers: r.answer, saAnswer: r.answer, saDecimals: d.saDecimals, solution: "x" }), solver = answerText(probe);
      answers.push(solver);
      let mine = answerText(d), same = solver === mine;
      return d.type === "sa" && d.saAnswer !== void 0 && probe.saAnswer !== void 0 && (same = Math.abs(round(probe.saAnswer, (_b = d.saDecimals) != null ? _b : 2) - d.saAnswer) < 1e-9), mine === "?" ? { status: "unsolved", solverAnswer: solver, note: "C\xE2u ch\u01B0a c\xF3 \u0111\xE1p \xE1n; AI \u0111\u1EC1 xu\u1EA5t: " + solver, at } : { status: same ? "match" : "mismatch", solverAnswer: solver, note: r.brief, at };
    });
    return { answers, checks };
  }
  function aiWriteSolutions(env, drafts2) {
    let list = drafts2.map((q, i) => ({ index: i, type: q.type, stem: q.stem, options: q.options, statements: q.statements, answer: answerText(q), figureDescription: q.figureNote, saDecimals: q.saDecimals })), prompt = `H\xE3y VI\u1EBET L\u1EDCI GI\u1EA2I CHI TI\u1EBET cho t\u1EEBng c\xE2u d\u01B0\u1EDBi \u0111\xE2y. N\u1EBFu c\xE2u \u0111\xE3 c\xF3 "answer" (kh\xE1c "?") th\xEC l\u1EDDi gi\u1EA3i ph\u1EA3i d\u1EABn \u0111\u1EBFn \u0111\xFAng \u0111\xE1p \xE1n \u0111\xF3; n\u1EBFu th\u1EA5y \u0111\xE1p \xE1n \u0111\xE3 cho sai, v\u1EABn gi\u1EA3i \u0111\xFAng v\xE0 ghi r\xF5 trong l\u1EDDi gi\u1EA3i "L\u01B0u \xFD: \u0111\xE1p \xE1n \u0111\xE3 cho c\xF3 th\u1EC3 ch\u01B0a \u0111\xFAng". N\u1EBFu "answer" l\xE0 "?" th\xEC t\u1EF1 gi\u1EA3i v\xE0 \u0111i\u1EC1n \u0111\xE1p \xE1n.
Tr\u1EA3 v\u1EC1 JSON {"solutions":[{"index":i,"answer":... (mcq: "A"-"D"; tf: m\u1EA3ng 4 true/false; sa: s\u1ED1),"solution":"..."}]}.
C\xE1c c\xE2u (JSON): ${JSON.stringify(list)}
${FORMAT_RULES}`, out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.1), arr = (out == null ? void 0 : out.solutions) || [];
    return drafts2.map((d, i) => {
      var _a;
      let r = (_a = arr.find((x) => x.index === i)) != null ? _a : arr[i];
      if (!r) return d;
      let merged = { ...d, solution: r.solution || d.solution, hasFigure: !!d.figureNote, figureDescription: d.figureNote };
      return answerText(d).includes("?") && (d.type === "mcq" ? merged.answer = r.answer : d.type === "tf" ? merged.tfAnswers = r.answer : merged.saAnswer = r.answer), normalizeDraft(merged, { topic: d.topic, level: d.level });
    });
  }
  function aiPing(env) {
    let out = callAI(env, "Tr\u1EA3 l\u1EDDi b\u1EB1ng JSON.", [{ text: 'Tr\u1EA3 v\u1EC1 \u0111\xFAng JSON {"ok":true,"message":"Xin ch\xE0o"}.' }], 0);
    return { ok: !!(out != null && out.ok), provider: aiConfig(env).provider };
  }
  var mockMemo = {}, mockSeed = 7e3;
  function mockFromTemplate(topic, type, level) {
    let lists = [templatesBy({ topic, type }).filter((t) => !level || t.level === level), templatesBy({ topic, type }), templatesBy({ type })].filter((l) => l.length);
    for (let k = 0; k < 60; k++) {
      let list = lists[Math.min(lists.length - 1, Math.floor(k / 20))], t = list[(mockSeed + k) % list.length], q = generate(t.id, ++mockSeed);
      if (q.figure || q.table) continue;
      let raw = { type: q.type, stem: q.stem, options: q.options, answer: q.answer !== void 0 ? "ABCD"[q.answer] : void 0, statements: q.statements, tfAnswers: q.tfAnswers, saAnswer: q.saAnswer, saDecimals: q.saDecimals, solution: q.solution, level: q.level, topic: q.topic, hasFigure: !1 };
      return mockMemo[q.stem] = q.type === "mcq" ? "ABCD"[q.answer] : q.type === "tf" ? JSON.stringify(q.tfAnswers) : String(q.saAnswer), raw;
    }
    throw new HttpError(500, "Gi\u1EA3 l\u1EADp AI kh\xF4ng t\u1EA1o \u0111\u01B0\u1EE3c c\xE2u.");
  }
  function mockAI(system, parts) {
    var _a, _b, _c;
    let text = parts.map((p) => p.text || "").join(`
`), listIn = (re) => {
      let m2 = text.match(re);
      return m2 ? JSON.parse(m2[1]) : [];
    }, answerOf = (x) => {
      let a = mockMemo[x.stem];
      return a === void 0 ? x.type === "mcq" ? "A" : x.type === "tf" ? [!0, !0, !1, !0] : 1 : x.type === "tf" ? JSON.parse(a) : x.type === "sa" ? Number(a) : a;
    };
    if (text.includes("VI\u1EBET L\u1EDCI GI\u1EA2I"))
      return { solutions: listIn(/Các câu \(JSON\): (\[[\s\S]*?\])\n/).map((x) => ({ index: x.index, answer: answerOf(x), solution: "L\u1EDDi gi\u1EA3i chi ti\u1EBFt (gi\u1EA3 l\u1EADp): \xE1p d\u1EE5ng c\xF4ng th\u1EE9c ph\xF9 h\u1EE3p v\xE0 t\xEDnh to\xE1n t\u1EEBng b\u01B0\u1EDBc." })) };
    if (text.includes("B\u1EA2NG \u0110\xC1P \xC1N")) return { answers: [] };
    if (text.includes("GI\u1EA2I \u0110\u1ED8C L\u1EACP")) return { answers: listIn(/Các câu \(JSON\): (\[[\s\S]*\])/).map((x) => ({ index: x.index, answer: answerOf(x), brief: "Gi\u1EA3i l\u1EA1i \u0111\u1ED9c l\u1EADp, k\u1EBFt qu\u1EA3 kh\u1EDBp." })) };
    if (text.includes("T\u01AF\u01A0NG T\u1EF0")) return { questions: listIn(/Câu gốc \(JSON\): (\[[\s\S]*?\])\n/).map((x) => ({ ...mockFromTemplate(x.topic, x.type, x.level), sourceIndex: x.sourceIndex })) };
    if (text.includes("TR\xCDCH XU\u1EA4T"))
      return { questions: [
        ["dao-ham", "mcq"],
        ["oxyz", "mcq"],
        ["tich-phan", "tf"],
        ["xac-suat", "sa"]
      ].map(([t, ty], i) => ({ ...mockFromTemplate(t, ty), number: i + 1 })) };
    if (text.includes("H\xE3y so\u1EA1n")) {
      let n = Number(((_a = text.match(/soạn (\d+)/)) == null ? void 0 : _a[1]) || 2), type = ((_b = text.match(/"type":"(mcq|tf|sa)"/)) == null ? void 0 : _b[1]) || "mcq", topic = (_c = text.match(/"topic":"([a-z-]+)"/)) == null ? void 0 : _c[1];
      return { questions: Array.from({ length: n }, () => mockFromTemplate(topic, type)) };
    }
    return { ok: !0, message: "mock" };
  }

  // src/server/core.ts
  var API_VERSION = "2.0.0", str = (v, max = 5e3) => typeof v == "string" ? v.slice(0, max) : "", email = (v) => str(v, 120).trim().toLowerCase(), isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), isLoginId = (e) => isEmail(e) || /^[a-z0-9][a-z0-9._-]{2,39}$/.test(e);
  function slug(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }
  var LEVELS = ["NB", "TH", "VD", "VDC"], TYPES = ["mcq", "tf", "sa"];
  function classCode(env) {
    let chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (; ; ) {
      let hex2 = env.randomId(), c = "";
      for (let i = 0; i < 6; i++) c += chars[parseInt(hex2.slice(i * 2, i * 2 + 2), 16) % chars.length];
      if (!env.store.all("classes").some((x) => x.code === c)) return c;
    }
  }
  function userByEmail(env, e) {
    return env.store.findBy("users", e).find((u) => u.email === e);
  }
  function sanitizeSvg(svg) {
    let s = svg.trim();
    if (!s) return "";
    if (!/^<svg[\s>]/i.test(s)) throw new HttpError(400, "H\xECnh v\u1EBD ph\u1EA3i l\xE0 m\xE3 SVG b\u1EAFt \u0111\u1EA7u b\u1EB1ng <svg.");
    return s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "");
  }
  function parseQuestion(b) {
    var _a;
    let type = TYPES.includes(b.type) ? b.type : null;
    if (!type) throw new HttpError(400, "Lo\u1EA1i c\xE2u h\u1ECFi kh\xF4ng h\u1EE3p l\u1EC7.");
    let q = {
      type,
      level: LEVELS.includes(b.level) ? b.level : "TH",
      topic: str(b.topic, 60) || "dao-ham",
      stem: str(b.stem, 8e3),
      solution: str(b.solution, 12e3),
      figure: b.figure && sanitizeSvg(str(b.figure, 2e5)) || void 0,
      figureNote: str(b.figureNote, 2e3) || void 0,
      verified: !!b.verified,
      origin: b.origin === "ai" || b.origin === "pdf" ? b.origin : "manual",
      aiCheck: b.aiCheck && typeof b.aiCheck == "object" ? { status: b.aiCheck.status, solverAnswer: str(b.aiCheck.solverAnswer, 50), note: str(b.aiCheck.note, 1e3), at: str(b.aiCheck.at, 40) } : void 0
    };
    if (type === "mcq")
      q.options = Array.isArray(b.options) ? b.options.slice(0, 4).map((x) => str(x, 2e3)) : [], q.answer = b.answer === null || b.answer === void 0 || b.answer === "" ? void 0 : Number(b.answer);
    else if (type === "tf")
      q.statements = Array.isArray(b.statements) ? b.statements.slice(0, 4).map((x) => str(x, 2e3)) : [], q.tfAnswers = Array.isArray(b.tfAnswers) ? b.tfAnswers.slice(0, 4).map((x) => x === !0) : [];
    else {
      let raw = String((_a = b.saAnswer) != null ? _a : "").replace(",", ".").trim();
      q.saAnswer = raw === "" ? NaN : Number(raw), q.saDecimals = Math.min(3, Math.max(0, Number(b.saDecimals) || 0));
    }
    return { q, errors: validateQuestion(q) };
  }
  function parseExam(env, b) {
    let title = str(b.title, 200).trim(), code = str(b.code, 40).trim();
    if (!title) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp t\xEAn \u0111\u1EC1.");
    if (!code) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp m\xE3 \u0111\u1EC1.");
    let duration = Math.round(Number(b.duration));
    if (!(duration >= 5 && duration <= 300)) throw new HttpError(400, "Th\u1EDDi gian l\xE0m b\xE0i ph\u1EA3i t\u1EEB 5 \u0111\u1EBFn 300 ph\xFAt.");
    let raw = Array.isArray(b.items) ? b.items : [];
    if (!raw.length) throw new HttpError(400, "\u0110\u1EC1 c\u1EA7n \xEDt nh\u1EA5t 1 c\xE2u h\u1ECFi.");
    if (raw.length > 100) throw new HttpError(400, "\u0110\u1EC1 t\u1ED1i \u0111a 100 c\xE2u.");
    let items = raw.map((it, i) => {
      if ((it == null ? void 0 : it.kind) === "tpl") {
        if (!TEMPLATE_MAP[it.tpl]) throw new HttpError(400, `C\xE2u ${i + 1}: m\u1EABu kh\xF4ng t\u1ED3n t\u1EA1i.`);
        return { kind: "tpl", tpl: it.tpl, seed: Math.abs(Math.round(Number(it.seed))) || 1 };
      }
      if ((it == null ? void 0 : it.kind) === "bank") {
        if (!env.store.get("questions", it.qid)) throw new HttpError(400, `C\xE2u ${i + 1}: c\xE2u h\u1ECFi ng\xE2n h\xE0ng kh\xF4ng t\u1ED3n t\u1EA1i.`);
        return { kind: "bank", qid: it.qid };
      }
      throw new HttpError(400, `C\xE2u ${i + 1}: d\u1EEF li\u1EC7u kh\xF4ng h\u1EE3p l\u1EC7.`);
    });
    return { title, code, duration, items, description: str(b.description, 2e3), points: normalizePoints(b.points), published: b.published !== !1, guest: !!b.guest };
  }
  function assertPublishable(env, e) {
    if (!e.published) return;
    let p = examProblems(env, e);
    if (p.length) throw new HttpError(422, "\u0110\u1EC1 c\xF2n c\xE2u ch\u01B0a x\xE1c th\u1EF1c n\xEAn ch\u01B0a th\u1EC3 c\xF4ng khai/giao b\xE0i: " + p.slice(0, 5).join("; ") + (p.length > 5 ? "\u2026" : ""));
  }
  function parseTopic(b) {
    let name = str(b.name, 200).trim();
    if (!name) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp t\xEAn chuy\xEAn \u0111\u1EC1.");
    let lines = (v) => (Array.isArray(v) ? v : String(v != null ? v : "").split(`
`)).map((x) => str(x, 2e3).trim()).filter(Boolean).slice(0, 50), examples = Array.isArray(b.examples) ? b.examples.map((e) => ({ problem: str(e == null ? void 0 : e.problem, 4e3), solution: str(e == null ? void 0 : e.solution, 8e3) })).filter((e) => e.problem.trim()) : [], levels = Array.isArray(b.levels) ? b.levels.filter((l) => LEVELS.includes(l)) : LEVELS;
    return { name, summary: str(b.summary, 2e3), keyPoints: lines(b.keyPoints), formulas: lines(b.formulas), examples, levels };
  }
  function maskKey(k) {
    return k ? k.slice(0, 4) + "\u2022\u2022\u2022\u2022" + k.slice(-4) : "";
  }
  function drafts(list) {
    if (!Array.isArray(list) || !list.length) throw new HttpError(400, "Thi\u1EBFu danh s\xE1ch c\xE2u h\u1ECFi.");
    if (list.length > 8) throw new HttpError(400, "M\u1ED7i l\u1EA7n x\u1EED l\xFD t\u1ED1i \u0111a 8 c\xE2u \u0111\u1EC3 tr\xE1nh qu\xE1 th\u1EDDi gian ch\u1EA1y c\u1EE7a Apps Script.");
    return list.map((x) => normalizeDraft(x));
  }
  function fileArg(r) {
    let mime = str(r.mime, 60), data = str(r.data, 3e7);
    if (!/^(application\/pdf|image\/(png|jpe?g|webp))$/.test(mime)) throw new HttpError(400, "Ch\u1EC9 h\u1ED7 tr\u1EE3 t\u1EC7p PDF ho\u1EB7c \u1EA3nh PNG/JPG/WEBP.");
    if (!data) throw new HttpError(400, "Thi\u1EBFu n\u1ED9i dung t\u1EC7p.");
    if (data.length > 26e6) throw new HttpError(413, "T\u1EC7p qu\xE1 l\u1EDBn (t\u1ED1i \u0111a kho\u1EA3ng 18 MB m\u1ED7i l\u1EA7n g\u1EEDi). H\xE3y chia nh\u1ECF s\u1ED1 trang.");
    return { mime, data };
  }
  function guestAttempt(env, r) {
    let a = env.store.get("attempts", r.id);
    if (!a || !a.guestKey || a.guestKey !== r.key) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y b\xE0i luy\u1EC7n tr\xEAn m\xE1y n\xE0y.");
    return a;
  }
  function cleanResponses(a, list) {
    return !Array.isArray(list) || list.length !== a.meta.length ? a.responses : list.map((x, i) => {
      let t = a.meta[i].type;
      return t === "mcq" ? { mcq: typeof (x == null ? void 0 : x.mcq) == "number" && x.mcq >= 0 && x.mcq <= 3 ? x.mcq : null } : t === "tf" ? { tf: [0, 1, 2, 3].map((k) => {
        var _a;
        return typeof ((_a = x == null ? void 0 : x.tf) == null ? void 0 : _a[k]) == "boolean" ? x.tf[k] : null;
      }) } : { sa: typeof (x == null ? void 0 : x.sa) == "string" ? x.sa.slice(0, 8) : "" };
    });
  }
  function checkTeacherEmail(env, te) {
    if (!isEmail(te)) throw new HttpError(400, "Email th\u1EA7y/c\xF4 kh\xF4ng h\u1EE3p l\u1EC7.");
    let t = userByEmail(env, te);
    if (!t || t.role !== "teacher") throw new HttpError(404, "Email n\xE0y ch\u01B0a l\xE0 t\xE0i kho\u1EA3n gi\xE1o vi\xEAn trong h\u1EC7 th\u1ED1ng. H\xE3y h\u1ECFi l\u1EA1i th\u1EA7y/c\xF4 email \u0111\xE3 \u0111\u0103ng k\xFD.");
  }
  var esc2 = (s) => String(s != null ? s : "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function autoMail(env, a, site) {
    if (!a.teacherEmail || a.mailedAt || a.status !== "submitted" || !a.result || !env.sendMail) return;
    let r = a.result, parts = { mcq: [0, 0, 0], tf: [0, 0, 0], sa: [0, 0, 0] };
    a.meta.forEach((m2, i) => {
      let q = r.perQuestion[i];
      parts[m2.type][0] += q.score, parts[m2.type][1] += q.max, q.correct && parts[m2.type][2]++;
    });
    let fmt = (x) => String(Math.round(x * 100) / 100).replace(".", ","), mins = Math.round(r.durationSec / 60), link = /^https:\/\//.test(site) ? `<p><a href="${esc2(site)}">M\u1EDF trang Luy\u1EC7n To\xE1n TN.THPT2027</a></p>` : "", html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0f172a">
<h2 style="color:#2448d8;margin:0 0 8px">K\u1EBFt qu\u1EA3 luy\u1EC7n \u0111\u1EC1: ${esc2(a.title)}</h2>
<table cellpadding="6" style="border-collapse:collapse;border:1px solid #cbd5e1">
<tr><td><b>H\u1ECDc sinh</b></td><td>${esc2(a.guestName || "(kh\xF4ng ghi t\xEAn)")}</td></tr>
<tr><td><b>L\u1EDBp</b></td><td>${esc2(a.guestClass || "")}</td></tr>
<tr><td><b>\u0110i\u1EC3m</b></td><td style="font-size:20px;color:#16a34a"><b>${fmt(r.score10)}</b> / 10</td></tr>
<tr><td><b>C\xE2u \u0111\xFAng ho\xE0n to\xE0n</b></td><td>${r.correctCount}/${a.meta.length} (sai ${r.wrongCount}, b\u1ECF tr\u1ED1ng ${r.blankCount})</td></tr>
<tr><td><b>Ph\u1EA7n I \u2013 Tr\u1EAFc nghi\u1EC7m</b></td><td>${fmt(parts.mcq[0])}/${fmt(parts.mcq[1])} \u0111i\u1EC3m</td></tr>
<tr><td><b>Ph\u1EA7n II \u2013 \u0110\xFAng/Sai</b></td><td>${fmt(parts.tf[0])}/${fmt(parts.tf[1])} \u0111i\u1EC3m</td></tr>
<tr><td><b>Ph\u1EA7n III \u2013 Tr\u1EA3 l\u1EDDi ng\u1EAFn</b></td><td>${fmt(parts.sa[0])}/${fmt(parts.sa[1])} \u0111i\u1EC3m</td></tr>
<tr><td><b>Th\u1EDDi gian l\xE0m b\xE0i</b></td><td>${mins} ph\xFAt \xB7 n\u1ED9p l\xFAc ${esc2(new Date(a.submittedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }))}</td></tr>
</table>${link}<p style="color:#64748b;font-size:12px">Th\u01B0 g\u1EEDi t\u1EF1 \u0111\u1ED9ng t\u1EEB h\u1EC7 th\u1ED1ng Luy\u1EC7n To\xE1n TN.THPT2027 (h\u1ECDc sinh luy\u1EC7n kh\xF4ng c\u1EA7n \u0111\u0103ng nh\u1EADp). K\u1EBFt qu\u1EA3 c\u0169ng c\xF3 trong m\u1EE5c B\xE1o c\xE1o c\u1EE7a gi\xE1o vi\xEAn.</p></div>`;
    try {
      if (env.mailQuota && env.mailQuota() < 1) throw new Error("H\u1EBFt h\u1EA1n m\u1EE9c g\u1EEDi th\u01B0 trong ng\xE0y c\u1EE7a t\xE0i kho\u1EA3n Google ch\u1EA1y m\xE1y ch\u1EE7.");
      env.sendMail(a.teacherEmail, `[Luy\u1EC7n To\xE1n] ${a.guestName || "H\u1ECDc sinh"}${a.guestClass ? " \u2013 " + a.guestClass : ""}: ${fmt(r.score10)} \u0111i\u1EC3m \u2013 ${a.title}`, html), a.mailedAt = now(), a.mailError = void 0;
    } catch (e) {
      a.mailError = "Ch\u01B0a g\u1EEDi \u0111\u01B0\u1EE3c email: " + (e.message || String(e)).slice(0, 200);
    }
    env.store.put("attempts", a, "guest");
  }
  var H = {
    // ---------- công khai ----------
    ping: (env) => ({ ok: !0, name: "Luy\u1EC7n To\xE1n TN.THPT2027", version: API_VERSION, hasTeacher: env.store.all("users").some((u) => u.role === "teacher") }),
    "auth.login": (env, r) => {
      let u = userByEmail(env, email(r.email));
      if (!u || !checkPassword(env, str(r.password, 200), u.passwordHash)) throw new HttpError(401, "Email ho\u1EB7c m\u1EADt kh\u1EA9u kh\xF4ng \u0111\xFAng.");
      return { token: signToken(env, u.id, u.role), user: publicUser(u) };
    },
    "auth.register": (env, r) => {
      if (env.prop("ALLOW_REGISTER") === "false") throw new HttpError(403, "H\u1EC7 th\u1ED1ng \u0111ang t\u1EAFt ch\u1EE9c n\u0103ng t\u1EF1 \u0111\u0103ng k\xFD. H\xE3y li\xEAn h\u1EC7 gi\xE1o vi\xEAn \u0111\u1EC3 \u0111\u01B0\u1EE3c c\u1EA5p t\xE0i kho\u1EA3n.");
      let name = str(r.name, 80).trim(), e = email(r.email), pw = str(r.password, 200);
      if (name.length < 2) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp h\u1ECD t\xEAn (t\u1ED1i thi\u1EC3u 2 k\xFD t\u1EF1).");
      if (!isLoginId(e)) throw new HttpError(400, "Email/t\xEAn \u0111\u0103ng nh\u1EADp kh\xF4ng h\u1EE3p l\u1EC7 (t\xEAn \u0111\u0103ng nh\u1EADp vi\u1EBFt li\u1EC1n kh\xF4ng d\u1EA5u, 3\u201340 k\xFD t\u1EF1).");
      if (pw.length < 6) throw new HttpError(400, "M\u1EADt kh\u1EA9u c\u1EA7n t\u1ED1i thi\u1EC3u 6 k\xFD t\u1EF1.");
      if (userByEmail(env, e)) throw new HttpError(409, "Email/t\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 \u0111\u01B0\u1EE3c s\u1EED d\u1EE5ng.");
      let classIds = [], code = str(r.classCode, 20).trim().toUpperCase();
      if (code) {
        let c = env.store.all("classes").find((x) => x.code === code);
        if (!c) throw new HttpError(404, "M\xE3 l\u1EDBp kh\xF4ng t\u1ED3n t\u1EA1i.");
        classIds = [c.id];
      }
      let u = { id: "u_" + env.randomId(), name, email: e, role: "student", passwordHash: hashPassword(env, pw), classIds, createdAt: now() };
      return env.store.put("users", u, e), { token: signToken(env, u.id, u.role), user: publicUser(u) };
    },
    /** Tạo tài khoản quản trị đầu tiên bằng mã thiết lập (xem trong nhật ký khi chạy hàm setup ở Apps Script) */
    "auth.bootstrap": (env, r) => {
      if (env.store.all("users").some((u2) => u2.role === "teacher")) throw new HttpError(409, "H\u1EC7 th\u1ED1ng \u0111\xE3 c\xF3 t\xE0i kho\u1EA3n gi\xE1o vi\xEAn. H\xE3y \u0111\u0103ng nh\u1EADp.");
      let code = env.prop("SETUP_CODE");
      if (!code) throw new HttpError(400, "Ch\u01B0a c\xF3 m\xE3 thi\u1EBFt l\u1EADp. M\u1EDF Apps Script v\xE0 ch\u1EA1y h\xE0m setup m\u1ED9t l\u1EA7n \u0111\u1EC3 t\u1EA1o m\xE3.");
      if (str(r.setupCode, 64).trim().toUpperCase() !== code.toUpperCase()) throw new HttpError(403, "M\xE3 thi\u1EBFt l\u1EADp kh\xF4ng \u0111\xFAng.");
      let name = str(r.name, 80).trim(), e = email(r.email), pw = str(r.password, 200);
      if (name.length < 2 || !isEmail(e) || pw.length < 8) throw new HttpError(400, "C\u1EA7n h\u1ECD t\xEAn, email h\u1EE3p l\u1EC7 v\xE0 m\u1EADt kh\u1EA9u t\u1ED1i thi\u1EC3u 8 k\xFD t\u1EF1.");
      let u = { id: "u_" + env.randomId(), name, email: e, role: "teacher", passwordHash: hashPassword(env, pw), classIds: [], createdAt: now() };
      return env.store.put("users", u, e), { token: signToken(env, u.id, u.role), user: publicUser(u) };
    },
    // ---------- công khai: cấu hình hiển thị ----------
    "public.config": (env) => {
      let music = [];
      try {
        music = JSON.parse(env.prop("MUSIC_JSON") || "[]");
      } catch {
        music = [];
      }
      return { music, guestEnabled: env.prop("GUEST_ENABLED") !== "false", allowRegister: env.prop("ALLOW_REGISTER") !== "false" };
    },
    // ---------- luyện tự do (không đăng nhập) ----------
    "guest.start": (env, r) => {
      if (env.prop("GUEST_ENABLED") === "false") throw new HttpError(403, "Gi\xE1o vi\xEAn \u0111ang t\u1EAFt ch\u1EE9c n\u0103ng luy\u1EC7n kh\xF4ng c\u1EA7n \u0111\u0103ng nh\u1EADp.");
      let e = env.store.get("exams", r.examId);
      if (!e || !e.guest || !e.published || examProblems(env, e).length) throw new HttpError(404, "\u0110\u1EC1 n\xE0y c\u1EA7n \u0111\u0103ng nh\u1EADp \u0111\u1EC3 l\xE0m.");
      let day = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), cnt = Number(env.prop("GUEST_" + day) || 0);
      if (cnt >= 3e3) throw new HttpError(429, "H\xF4m nay h\u1EC7 th\u1ED1ng \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t luy\u1EC7n t\u1EF1 do. H\xE3y \u0111\u0103ng nh\u1EADp \u0111\u1EC3 l\xE0m b\xE0i.");
      env.setProp("GUEST_" + day, String(cnt + 1));
      let teacherEmail = email(r.teacherEmail);
      teacherEmail && checkTeacherEmail(env, teacherEmail);
      let guest = { id: "guest", email: "", name: str(r.name, 80).trim() || "Kh\xE1ch", role: "student", passwordHash: "", classIds: [], createdAt: "" }, a = createAttempt(env, guest, { title: `${e.code} \xB7 ${e.title}`, mode: "exam", items: toAttemptItems(env, e.items), points: e.points, duration: e.duration, examId: e.id });
      return a.guestKey = env.randomId() + env.randomId(), a.guestName = str(r.name, 80).trim(), a.guestClass = str(r.className, 40).trim(), a.teacherEmail = teacherEmail || void 0, env.store.put("attempts", a, "guest"), { attempt: { id: a.id, key: a.guestKey } };
    },
    "guest.get": (env, r) => {
      let a = guestAttempt(env, r);
      return finalizeIfExpired(env, a), a.status === "submitted" && autoMail(env, a, str(r.site, 300)), { attempt: { ...attemptView(env, a), guest: { name: a.guestName, className: a.guestClass, teacherEmail: a.teacherEmail, mailedAt: a.mailedAt, mailError: a.mailError } }, student: null };
    },
    "guest.save": (env, r) => {
      let a = guestAttempt(env, r);
      if (finalizeIfExpired(env, a), a.status !== "in_progress") throw new HttpError(409, "B\xE0i \u0111\xE3 n\u1ED9p, kh\xF4ng th\u1EC3 s\u1EEDa.");
      return a.responses = cleanResponses(a, r.responses), Array.isArray(r.flags) && r.flags.length === a.meta.length && (a.flags = r.flags.map(Boolean)), env.store.put("attempts", a, "guest"), { savedAt: now() };
    },
    "guest.submit": (env, r) => {
      let a = guestAttempt(env, r);
      return submitAttempt(env, a), autoMail(env, a, str(r.site, 300)), { attempt: { ...attemptView(env, a), guest: { name: a.guestName, className: a.guestClass, teacherEmail: a.teacherEmail, mailedAt: a.mailedAt, mailError: a.mailError } } };
    },
    /** Học sinh điền email thầy/cô sau khi làm xong để gửi điểm */
    "guest.mail": (env, r) => {
      let a = guestAttempt(env, r);
      if (a.status !== "submitted") throw new HttpError(409, "H\xE3y n\u1ED9p b\xE0i tr\u01B0\u1EDBc khi g\u1EEDi k\u1EBFt qu\u1EA3.");
      if (a.mailedAt) return { mailedAt: a.mailedAt, teacherEmail: a.teacherEmail };
      let te = email(r.teacherEmail);
      if (checkTeacherEmail(env, te), a.teacherEmail = te, str(r.name, 80).trim() && (a.guestName = str(r.name, 80).trim()), str(r.className, 40).trim() && (a.guestClass = str(r.className, 40).trim()), a.mailError = void 0, autoMail(env, a, str(r.site, 300)), a.mailError) throw new HttpError(502, a.mailError);
      return { mailedAt: a.mailedAt, teacherEmail: a.teacherEmail };
    },
    // ---------- người dùng ----------
    "auth.me": (env, r) => {
      let s = verifyToken(env, r.token), u = s ? env.store.get("users", s.uid) : void 0;
      return { user: u ? publicUser(u) : null };
    },
    "auth.changePassword": (env, r) => {
      let u = requireAuth(env, r.token);
      if (!checkPassword(env, str(r.oldPassword, 200), u.passwordHash)) throw new HttpError(400, "M\u1EADt kh\u1EA9u hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\xFAng.");
      let pw = str(r.newPassword, 200);
      if (pw.length < 6) throw new HttpError(400, "M\u1EADt kh\u1EA9u m\u1EDBi c\u1EA7n t\u1ED1i thi\u1EC3u 6 k\xFD t\u1EF1.");
      return u.passwordHash = hashPassword(env, pw), env.store.put("users", u, u.email), { ok: !0 };
    },
    "exams.list": (env, r) => {
      let s = verifyToken(env, r.token), u = s && env.store.get("users", s.uid) || null, mine = u ? env.store.findBy("attempts", u.id) : [];
      return {
        exams: env.store.all("exams").filter((e) => canSeeExam(e, u)).map((e) => {
          var _a;
          let at = mine.filter((a) => a.examId === e.id), done = at.filter((a) => a.status === "submitted");
          return { ...examSummary(env, e), myAttempts: done.length, myBest: done.length ? Math.max(...done.map((a) => a.result.score10)) : null, inProgressId: ((_a = at.find((a) => a.status === "in_progress")) == null ? void 0 : _a.id) || null };
        })
      };
    },
    "exams.get": (env, r) => {
      let s = verifyToken(env, r.token), u = s && env.store.get("users", s.uid) || null, all = env.store.all("exams"), e = all.find((x) => x.id === r.id);
      if (!e || !canSeeExam(e, u)) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
      let parent = e.parentId ? all.find((x) => x.id === e.parentId) : void 0, mine = u ? env.store.findBy("attempts", u.id).filter((a) => a.examId === e.id) : [];
      return {
        exam: examSummary(env, e),
        points: e.points,
        problems: (u == null ? void 0 : u.role) === "teacher" ? examProblems(env, e) : [],
        parent: parent ? examSummary(env, parent) : null,
        variants: all.filter((x) => x.parentId === e.id && canSeeExam(x, u)).map((x) => examSummary(env, x)),
        attempts: mine.map((a) => {
          var _a, _b;
          return { id: a.id, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt, score10: (_b = (_a = a.result) == null ? void 0 : _a.score10) != null ? _b : null };
        })
      };
    },
    "exams.variant": (env, r) => {
      let u = requireAuth(env, r.token), all = env.store.all("exams"), src = all.find((x) => x.id === r.id);
      if (!src || !canSeeExam(src, u)) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
      let root = src.parentId && all.find((x) => x.id === src.parentId) || src;
      if (!root.items.some((it) => it.kind === "tpl"))
        throw new HttpError(422, "\u0110\u1EC1 n\xE0y g\u1ED3m to\xE0n c\xE2u ng\xE2n h\xE0ng/AI n\xEAn kh\xF4ng t\u1EF1 \u0111\u1ED5i s\u1ED1 \u0111\u01B0\u1EE3c. Gi\xE1o vi\xEAn c\xF3 th\u1EC3 sinh \u0111\u1EC1 t\u01B0\u01A1ng t\u1EF1 b\u1EB1ng AI \u1EDF m\u1EE5c Qu\u1EA3n tr\u1ECB \u2192 Nh\u1EADn d\u1EA1ng PDF / Sinh c\xE2u AI.");
      let sib = all.filter((x) => x.parentId === root.id);
      if (u.role === "student" && sib.filter((x) => x.createdBy === u.id).length >= 20) throw new HttpError(429, "B\u1EA1n \u0111\xE3 t\u1EA1o t\u1ED1i \u0111a 20 \u0111\u1EC1 t\u01B0\u01A1ng \u0111\u01B0\u01A1ng cho \u0111\u1EC1 n\xE0y.");
      let n = sib.length + 1, items = variantItems(root.items, Date.now() % 1e6 + n), problems = [];
      try {
        resolveExamItems(env, items).forEach((q, i) => {
          let errs = validateQuestion(q);
          errs.length && problems.push(`C\xE2u ${i + 1}: ${errs.join(", ")}`);
        });
      } catch (e) {
        problems.push(e.message);
      }
      if (problems.length) throw new HttpError(422, "Kh\xF4ng t\u1EA1o \u0111\u01B0\u1EE3c \u0111\u1EC1 t\u01B0\u01A1ng \u0111\u01B0\u01A1ng h\u1EE3p l\u1EC7: " + problems.join("; "));
      let exam = {
        id: "e_" + env.randomId(),
        code: `${root.code}-T\u0110${n}`,
        title: `${root.title} \u2013 \u0110\u1EC1 t\u01B0\u01A1ng \u0111\u01B0\u01A1ng ${n}`,
        description: `\u0110\u1EC1 t\u01B0\u01A1ng \u0111\u01B0\u01A1ng c\u1EE7a ${root.code}: gi\u1EEF nguy\xEAn d\u1EA1ng to\xE1n, m\u1EE9c \u0111\u1ED9 v\xE0 m\u1EE5c ti\xEAu \u0111\xE1nh gi\xE1; thay \u0111\u1ED5i s\u1ED1 li\u1EC7u. M\u1ECDi c\xE2u t\u1EF1 sinh \u0111\xE3 \u0111\u01B0\u1EE3c h\u1EC7 th\u1ED1ng x\xE1c th\u1EF1c t\u1EF1 \u0111\u1ED9ng.`,
        duration: root.duration,
        items,
        points: { ...root.points, tf: [...root.points.tf] },
        parentId: root.id,
        createdBy: u.id,
        ownerOnly: u.role === "student",
        source: "variant",
        published: u.role === "student" ? !0 : examProblems(env, root).length === 0,
        createdAt: now()
      };
      return env.store.put("exams", exam), { exam: examSummary(env, exam) };
    },
    "attempts.list": (env, r) => {
      let u = requireAuth(env, r.token);
      return {
        attempts: env.store.findBy("attempts", u.id).map((a) => finalizeIfExpired(env, a)).sort((a, b) => a.startedAt < b.startedAt ? 1 : -1).map((a) => ({
          id: a.id,
          title: a.title,
          mode: a.mode,
          examId: a.examId,
          status: a.status,
          startedAt: a.startedAt,
          submittedAt: a.submittedAt,
          deadline: a.deadline,
          questionCount: a.meta.length,
          answered: a.responses.filter((x) => {
            var _a, _b;
            return ((_a = x.mcq) != null ? _a : null) !== null || (x.tf || []).some((y) => y !== null) || !!((_b = x.sa) != null && _b.trim());
          }).length,
          result: a.result ? { score10: a.result.score10, score: a.result.score, max: a.result.max, correctCount: a.result.correctCount, durationSec: a.result.durationSec } : null
        }))
      };
    },
    "attempts.create": (env, r) => {
      let u = requireAuth(env, r.token);
      if (r.examId) {
        let e = env.store.get("exams", r.examId);
        if (!e || !canSeeExam(e, u)) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
        if (u.role !== "teacher" && examProblems(env, e).length) throw new HttpError(409, "\u0110\u1EC1 \u0111ang ch\u1EDD gi\xE1o vi\xEAn duy\u1EC7t, ch\u01B0a th\u1EC3 l\xE0m b\xE0i.");
        if (!r.fresh) {
          let open = env.store.findBy("attempts", u.id).find((a2) => a2.examId === e.id && a2.status === "in_progress");
          if (open && finalizeIfExpired(env, open).status === "in_progress") return { attempt: { id: open.id }, resumed: !0 };
        }
        let assignmentId;
        if (r.assignmentId) {
          let as = env.store.get("assignments", r.assignmentId);
          as && as.examId === e.id && u.classIds.includes(as.classId) && (assignmentId = as.id);
        }
        return { attempt: { id: createAttempt(env, u, { title: `${e.code} \xB7 ${e.title}`, mode: "exam", items: toAttemptItems(env, e.items), points: e.points, duration: e.duration, examId: e.id, assignmentId }).id } };
      }
      if (r.topicId) {
        let t = env.store.get("topics", r.topicId);
        if (!t) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y chuy\xEAn \u0111\u1EC1.");
        let allowed = t.levels.length ? t.levels : LEVELS, levels = (Array.isArray(r.levels) && r.levels.length ? r.levels : allowed).filter((l) => allowed.includes(l));
        if (!levels.length) throw new HttpError(400, "M\u1EE9c \u0111\u1ED9 \u0111\xE3 ch\u1ECDn ch\u01B0a \u0111\u01B0\u1EE3c gi\xE1o vi\xEAn m\u1EDF cho chuy\xEAn \u0111\u1EC1 n\xE0y.");
        let count = Math.min(30, Math.max(3, Number(r.count) || 10)), duration = Math.min(120, Math.max(5, Number(r.duration) || count * 3)), items = practiceItems(env, t.key, levels, count, Math.floor(Math.random() * 2e9));
        return { attempt: { id: createAttempt(env, u, { title: `Luy\u1EC7n t\u1EADp: ${t.name}`, mode: "practice", items, points: DEFAULT_POINTS, duration, topicId: t.id }).id } };
      }
      throw new HttpError(400, "Thi\u1EBFu \u0111\u1EC1 ho\u1EB7c chuy\xEAn \u0111\u1EC1 c\u1EA7n l\xE0m.");
    },
    "attempts.get": (env, r) => {
      let u = requireAuth(env, r.token), a = env.store.get("attempts", r.id);
      if (!a || a.userId !== u.id && u.role !== "teacher") throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y b\xE0i l\xE0m.");
      finalizeIfExpired(env, a);
      let owner = env.store.get("users", a.userId);
      return { attempt: attemptView(env, a), student: owner ? { id: owner.id, name: owner.name } : null };
    },
    "attempts.save": (env, r) => {
      let u = requireAuth(env, r.token), a = env.store.get("attempts", r.id);
      if (!a || a.userId !== u.id) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y b\xE0i l\xE0m.");
      if (finalizeIfExpired(env, a), a.status !== "in_progress") throw new HttpError(409, "B\xE0i \u0111\xE3 n\u1ED9p, kh\xF4ng th\u1EC3 s\u1EEDa.");
      return Array.isArray(r.responses) && r.responses.length === a.meta.length && (a.responses = r.responses.map((x, i) => {
        let t = a.meta[i].type;
        return t === "mcq" ? { mcq: typeof (x == null ? void 0 : x.mcq) == "number" && x.mcq >= 0 && x.mcq <= 3 ? x.mcq : null } : t === "tf" ? { tf: [0, 1, 2, 3].map((k) => {
          var _a;
          return typeof ((_a = x == null ? void 0 : x.tf) == null ? void 0 : _a[k]) == "boolean" ? x.tf[k] : null;
        }) } : { sa: typeof (x == null ? void 0 : x.sa) == "string" ? x.sa.slice(0, 8) : "" };
      })), Array.isArray(r.flags) && r.flags.length === a.meta.length && (a.flags = r.flags.map(Boolean)), env.store.put("attempts", a, a.userId), { savedAt: now() };
    },
    "attempts.submit": (env, r) => {
      let u = requireAuth(env, r.token), a = env.store.get("attempts", r.id);
      if (!a || a.userId !== u.id) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y b\xE0i l\xE0m.");
      return submitAttempt(env, a), { attempt: attemptView(env, a) };
    },
    "me.stats": (env, r) => ({ stats: studentStats(env, requireAuth(env, r.token).id) }),
    "me.assignments": (env, r) => {
      let u = requireAuth(env, r.token), exams = env.store.all("exams"), classes = env.store.all("classes"), mine = env.store.findBy("attempts", u.id).filter((x) => x.status === "submitted");
      return {
        assignments: env.store.all("assignments").filter((a) => u.classIds.includes(a.classId)).map((a) => {
          var _a;
          let ex = exams.find((e) => e.id === a.examId), done = mine.filter((x) => x.examId === a.examId);
          return { id: a.id, title: a.title, dueAt: a.dueAt, examId: a.examId, examTitle: ex ? `${ex.code} \xB7 ${ex.title}` : "(\u0111\u1EC1 \u0111\xE3 xo\xE1)", className: ((_a = classes.find((c) => c.id === a.classId)) == null ? void 0 : _a.name) || "", done: done.length > 0, best: done.length ? Math.max(...done.map((x) => x.result.score10)) : null, createdAt: a.createdAt };
        }).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1),
        classes: classes.filter((c) => u.classIds.includes(c.id)).map((c) => ({ id: c.id, name: c.name }))
      };
    },
    "classes.join": (env, r) => {
      let u = requireAuth(env, r.token), code = str(r.code, 20).trim().toUpperCase(), c = env.store.all("classes").find((x) => x.code === code);
      if (!c) throw new HttpError(404, "M\xE3 l\u1EDBp kh\xF4ng t\u1ED3n t\u1EA1i.");
      if (u.classIds.includes(c.id)) throw new HttpError(409, "B\u1EA1n \u0111\xE3 \u1EDF trong l\u1EDBp n\xE0y.");
      return u.classIds.push(c.id), env.store.put("users", u, u.email), { class: { id: c.id, name: c.name } };
    },
    "topics.list": (env, r) => {
      let s = verifyToken(env, r.token), atts = s ? env.store.findBy("attempts", s.uid).filter((a) => a.status === "submitted" && a.result) : [], bank = env.store.all("questions");
      return {
        topics: env.store.all("topics").sort((a, b) => a.order - b.order).map((t) => {
          let total = 0, earned = 0, max = 0;
          for (let a of atts)
            a.meta.forEach((q, i) => {
              q.topic === t.key && (total++, earned += a.result.perQuestion[i].score, max += a.result.perQuestion[i].max);
            });
          return { id: t.id, key: t.key, name: t.name, summary: t.summary, order: t.order, levels: t.levels, templateCount: TEMPLATES.filter((x) => x.topic === t.key).length, bankCount: bank.filter((q) => q.topic === t.key && q.verified).length, progress: { answered: total, rate: max ? earned / max : null } };
        })
      };
    },
    "topics.get": (env, r) => {
      let t = env.store.get("topics", r.id);
      if (!t) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y chuy\xEAn \u0111\u1EC1.");
      return { topic: t, templates: TEMPLATES.filter((x) => x.topic === t.key).map((x) => ({ id: x.id, title: x.title, level: x.level, type: x.type })), bankCount: env.store.all("questions").filter((q) => q.topic === t.key && q.verified).length };
    },
    // ---------- giáo viên: ngân hàng câu hỏi ----------
    "admin.questions.list": (env, r) => {
      requireTeacher(env, r.token);
      let q = str(r.q, 200).toLowerCase();
      return {
        questions: env.store.all("questions").filter((x) => (!r.topic || x.topic === r.topic) && (!r.type || x.type === r.type) && (!r.level || x.level === r.level) && (!q || x.stem.toLowerCase().includes(q)) && (r.verified === void 0 || r.verified === "" || String(x.verified) === String(r.verified))).sort((a, b) => a.updatedAt < b.updatedAt ? 1 : -1)
      };
    },
    "admin.questions.validate": (env, r) => {
      requireTeacher(env, r.token);
      let { errors } = parseQuestion(r.question || {});
      return { valid: !errors.length, errors };
    },
    "admin.questions.save": (env, r) => {
      var _a;
      let u = requireTeacher(env, r.token), { q, errors } = parseQuestion(r.question || {});
      if (errors.length) throw new HttpError(422, "C\xE2u h\u1ECFi ch\u01B0a h\u1EE3p l\u1EC7: " + errors.join("; "));
      let id = str((_a = r.question) == null ? void 0 : _a.id, 40), cur = id ? env.store.get("questions", id) : void 0;
      if (id && !cur) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y c\xE2u h\u1ECFi.");
      let t = now(), item = cur ? { ...q, id: cur.id, createdBy: cur.createdBy, createdAt: cur.createdAt, updatedAt: t, origin: cur.origin || q.origin, aiCheck: q.aiCheck || cur.aiCheck } : { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
      return env.store.put("questions", item), { question: item };
    },
    /** Lưu nhiều câu (từ AI) vào ngân hàng. approveMatched: giáo viên đồng ý duyệt luôn câu hợp lệ và AI đối chiếu khớp */
    "admin.questions.saveMany": (env, r) => {
      var _a;
      let u = requireTeacher(env, r.token), list = Array.isArray(r.questions) ? r.questions.slice(0, 100) : [], t = now(), ids = [], approved = 0;
      for (let raw of list) {
        let { q, errors } = parseQuestion({ ...raw, origin: raw.origin || "ai" });
        q.verified = !!r.approveMatched && !errors.length && ((_a = q.aiCheck) == null ? void 0 : _a.status) === "match", q.verified && approved++;
        let item = { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
        env.store.put("questions", item), ids.push(item.id);
      }
      return { ids, approved };
    },
    /** Duyệt (xác thực) hoặc bỏ duyệt nhiều câu; chỉ câu hợp lệ và đủ đáp án mới duyệt được */
    "admin.questions.approve": (env, r) => {
      requireTeacher(env, r.token);
      let ids = Array.isArray(r.ids) ? r.ids : [], value = r.verified !== !1, done = [], skipped = [];
      for (let id of ids) {
        let q = env.store.get("questions", id);
        if (q) {
          if (value && validateQuestion(q).length) {
            skipped.push(id);
            continue;
          }
          q.verified = value, q.updatedAt = now(), env.store.put("questions", q), done.push(id);
        }
      }
      return { done, skipped };
    },
    "admin.questions.delete": (env, r) => {
      requireTeacher(env, r.token);
      let used = env.store.all("exams").filter((e) => e.items.some((it) => it.kind === "bank" && it.qid === r.id));
      if (used.length) throw new HttpError(409, `C\xE2u h\u1ECFi \u0111ang \u0111\u01B0\u1EE3c d\xF9ng trong ${used.length} \u0111\u1EC1 (${used.map((e) => e.code).join(", ")}). H\xE3y g\u1EE1 kh\u1ECFi \u0111\u1EC1 tr\u01B0\u1EDBc khi xo\xE1.`);
      return env.store.del("questions", r.id), { ok: !0 };
    },
    "admin.templates.list": (env, r) => (requireTeacher(env, r.token), { templates: TEMPLATES.map((t) => ({ id: t.id, title: t.title, topic: t.topic, level: t.level, type: t.type })) }),
    "admin.preview": (env, r) => {
      if (requireTeacher(env, r.token), !r.item) throw new HttpError(400, "Thi\u1EBFu c\xE2u h\u1ECFi c\u1EA7n xem.");
      return { question: resolveExamItems(env, [r.item])[0] };
    },
    // ---------- giáo viên: đề thi ----------
    "admin.exams.list": (env, r) => {
      requireTeacher(env, r.token);
      let atts = env.store.all("attempts"), users = env.store.all("users");
      return {
        exams: env.store.all("exams").map((e) => {
          var _a;
          return {
            ...examSummary(env, e),
            pending: examProblems(env, e).length,
            attempts: atts.filter((a) => a.examId === e.id && a.status === "submitted").length,
            creatorRole: e.createdBy === "system" ? "system" : ((_a = users.find((u) => u.id === e.createdBy)) == null ? void 0 : _a.role) || "?"
          };
        })
      };
    },
    "admin.exams.get": (env, r) => {
      requireTeacher(env, r.token);
      let e = env.store.get("exams", r.id);
      if (!e) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
      let bank = e.items.filter((it) => it.kind === "bank").map((it) => env.store.get("questions", it.qid)).filter(Boolean);
      return { exam: e, summary: examSummary(env, e), problems: examProblems(env, e), bank };
    },
    "admin.exams.save": (env, r) => {
      var _a, _b, _c;
      let u = requireTeacher(env, r.token), p = parseExam(env, r.exam || {});
      assertPublishable(env, p);
      let all = env.store.all("exams"), id = str((_a = r.exam) == null ? void 0 : _a.id, 40);
      if (all.some((x) => x.code === p.code && x.id !== id)) throw new HttpError(409, "M\xE3 \u0111\u1EC1 \u0111\xE3 t\u1ED3n t\u1EA1i.");
      let exam;
      if (id) {
        let cur = all.find((x) => x.id === id);
        if (!cur) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
        exam = { ...cur, ...p };
      } else exam = { id: "e_" + env.randomId(), ...p, source: ((_b = r.exam) == null ? void 0 : _b.source) === "pdf" || ((_c = r.exam) == null ? void 0 : _c.source) === "ai" ? r.exam.source : "manual", createdBy: u.id, createdAt: now() };
      return env.store.put("exams", exam), { exam: examSummary(env, exam) };
    },
    "admin.exams.publish": (env, r) => {
      requireTeacher(env, r.token);
      let e = env.store.get("exams", r.id);
      if (!e) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
      return e.published = !!r.published, assertPublishable(env, e), env.store.put("exams", e), { exam: examSummary(env, e) };
    },
    "admin.exams.delete": (env, r) => {
      if (requireTeacher(env, r.token), !env.store.get("exams", r.id)) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1EC1.");
      env.store.del("exams", r.id);
      for (let a of env.store.all("assignments")) a.examId === r.id && env.store.del("assignments", a.id);
      return { ok: !0 };
    },
    "admin.exams.auto": (env, r) => (requireTeacher(env, r.token), { items: standardExamItems(Math.floor(Math.random() * 1e6) + 2e3) }),
    /** Sinh thêm đề theo cấu trúc chuẩn với số thứ tự tăng dần: Đề 31, 32, ... */
    "admin.exams.generateNext": (env, r) => {
      let u = requireTeacher(env, r.token), count = Math.min(10, Math.max(1, Math.round(Number(r.count) || 1))), made = [], n = nextExamNumber(env), codes = new Set(env.store.all("exams").map((e) => e.code));
      for (let k = 0; k < count; k++, n++) {
        let nn = String(n).padStart(2, "0"), code = `LT27-${nn}`;
        for (; codes.has(code); ) code += "B";
        codes.add(code);
        let exam = {
          id: "e_" + env.randomId(),
          code,
          title: `\u0110\u1EC1 s\u1ED1 ${nn}`,
          description: "\u0110\u1EC1 do gi\xE1o vi\xEAn sinh th\xEAm theo c\u1EA5u tr\xFAc \u0111\u1EC1 thi t\u1ED1t nghi\u1EC7p THPT m\xF4n To\xE1n 2026 (12 TN + 4 \u0110\xFAng/Sai + 6 tr\u1EA3 l\u1EDDi ng\u1EAFn; 90 ph\xFAt).",
          duration: 90,
          items: standardExamItems(Math.floor(Math.random() * 9e8) + 5e3 + n),
          points: { ...DEFAULT_POINTS, tf: [...DEFAULT_POINTS.tf] },
          createdBy: u.id,
          source: "manual",
          number: n,
          color: (n - 1) % 30,
          guest: !!r.guest,
          published: r.published !== !1,
          createdAt: now()
        };
        env.store.put("exams", exam), made.push(examSummary(env, exam));
      }
      return { exams: made };
    },
    /** Nhập danh sách học sinh (từ tệp Excel/CSV mẫu): tự tạo lớp chưa có, tự sinh tên đăng nhập nếu bỏ trống */
    "admin.users.import": (env, r) => {
      let teacher = requireTeacher(env, r.token), rows = Array.isArray(r.rows) ? r.rows.slice(0, 60) : [], defPw = str(r.defaultPassword, 100) || "123456";
      if (defPw.length < 6) throw new HttpError(400, "M\u1EADt kh\u1EA9u m\u1EB7c \u0111\u1ECBnh t\u1ED1i thi\u1EC3u 6 k\xFD t\u1EF1.");
      let classes = env.store.all("classes"), results = [];
      for (let row of rows) {
        let name = str(row.name, 80).trim(), className = str(row.className, 40).trim(), pw = str(row.password, 100).trim() || defPw;
        if (!name) continue;
        let login = email(row.username);
        if (!login) {
          let base = (slug(className) ? slug(className) + "." : "") + slug(name);
          login = base.slice(0, 36) || "hs" + env.randomId().slice(0, 6);
          let k = 2;
          for (; userByEmail(env, login); ) login = base.slice(0, 34) + k++;
        }
        if (!isLoginId(login)) {
          results.push({ name, username: login, password: "", className, status: "L\u1ED7i: t\xEAn \u0111\u0103ng nh\u1EADp kh\xF4ng h\u1EE3p l\u1EC7" });
          continue;
        }
        if (pw.length < 6 && (pw = defPw), userByEmail(env, login)) {
          results.push({ name, username: login, password: "", className, status: "B\u1ECF qua: \u0111\xE3 c\xF3 t\xE0i kho\u1EA3n" });
          continue;
        }
        let cls = className ? classes.find((c) => c.name.trim().toLowerCase() === className.toLowerCase()) : void 0;
        className && !cls && (cls = { id: "c_" + env.randomId(), name: className, code: classCode(env), teacherId: teacher.id, createdAt: now() }, env.store.put("classes", cls), classes.push(cls));
        let u = { id: "u_" + env.randomId(), name, email: login, role: "student", passwordHash: hashPassword(env, pw), classIds: cls ? [cls.id] : [], createdAt: now() };
        env.store.put("users", u, login), results.push({ name, username: login, password: pw, className, status: "\u0110\xE3 t\u1EA1o" });
      }
      return { results };
    },
    /** Lưu một bộ đề mới từ danh sách câu (AI sinh / nhận dạng PDF): câu vào ngân hàng (chưa xác thực trừ khi GV duyệt) + đề chưa công khai */
    "admin.saveSet": (env, r) => {
      let u = requireTeacher(env, r.token), list = Array.isArray(r.questions) ? r.questions : [];
      if (!list.length) throw new HttpError(400, "B\u1ED9 \u0111\u1EC1 ch\u01B0a c\xF3 c\xE2u h\u1ECFi.");
      if (list.length > 100) throw new HttpError(400, "T\u1ED1i \u0111a 100 c\xE2u m\u1ED7i b\u1ED9 \u0111\u1EC1.");
      let code = str(r.code, 40).trim() || "AI-" + env.randomId().slice(0, 6).toUpperCase();
      if (env.store.all("exams").some((x) => x.code === code)) throw new HttpError(409, "M\xE3 \u0111\u1EC1 \u0111\xE3 t\u1ED3n t\u1EA1i.");
      let t = now(), ids = [], warnings = [];
      list.forEach((raw, i) => {
        var _a;
        let { q, errors } = parseQuestion({ ...raw, origin: r.origin === "pdf" ? "pdf" : "ai" });
        q.verified = !!r.approveMatched && !errors.length && ((_a = q.aiCheck) == null ? void 0 : _a.status) === "match", errors.length && (q.verified = !1, warnings.push(`C\xE2u ${i + 1}: ${errors.join(", ")}`));
        let item = { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
        env.store.put("questions", item), ids.push(item.id);
      });
      let exam = {
        id: "e_" + env.randomId(),
        code,
        title: str(r.title, 200).trim() || "B\u1ED9 \u0111\u1EC1 m\u1EDBi",
        description: str(r.description, 2e3),
        duration: Math.min(300, Math.max(5, Math.round(Number(r.duration) || 90))),
        items: ids.map((qid) => ({ kind: "bank", qid })),
        points: normalizePoints(r.points),
        source: r.origin === "pdf" ? "pdf" : "ai",
        createdBy: u.id,
        published: !1,
        createdAt: t
      };
      return env.store.put("exams", exam), { exam: examSummary(env, exam), questionIds: ids, warnings };
    },
    // ---------- giáo viên: chuyên đề ----------
    "admin.topics.list": (env, r) => (requireTeacher(env, r.token), { topics: env.store.all("topics").sort((a, b) => a.order - b.order) }),
    "admin.topics.save": (env, r) => {
      var _a, _b;
      requireTeacher(env, r.token);
      let p = parseTopic(r.topic || {}), id = str((_a = r.topic) == null ? void 0 : _a.id, 40), all = env.store.all("topics");
      if (id) {
        let t = all.find((x) => x.id === id);
        if (!t) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y chuy\xEAn \u0111\u1EC1.");
        let nt = { ...t, ...p };
        return env.store.put("topics", nt), { topic: nt };
      }
      let key = (str((_b = r.topic) == null ? void 0 : _b.key, 60).trim() || "cd-" + env.randomId().slice(0, 8)).replace(/[^a-z0-9-]/gi, "-").toLowerCase();
      if (all.some((t) => t.key === key)) throw new HttpError(409, "Kho\xE1 chuy\xEAn \u0111\u1EC1 \u0111\xE3 t\u1ED3n t\u1EA1i.");
      let topic = { id: "t_" + env.randomId(), key, order: Math.max(0, ...all.map((t) => t.order)) + 1, ...p };
      return env.store.put("topics", topic), { topic };
    },
    "admin.topics.delete": (env, r) => (requireTeacher(env, r.token), env.store.del("topics", r.id), { ok: !0 }),
    "admin.topics.reorder": (env, r) => (requireTeacher(env, r.token), (Array.isArray(r.ids) ? r.ids : []).forEach((id, i) => {
      let t = env.store.get("topics", id);
      t && t.order !== i + 1 && env.store.put("topics", { ...t, order: i + 1 });
    }), { ok: !0 }),
    // ---------- giáo viên: lớp, giao bài ----------
    "admin.classes.list": (env, r) => {
      requireTeacher(env, r.token);
      let users = env.store.all("users"), asg = env.store.all("assignments");
      return { classes: env.store.all("classes").map((c) => ({ ...c, memberCount: users.filter((u) => u.classIds.includes(c.id)).length, assignmentCount: asg.filter((a) => a.classId === c.id).length })) };
    },
    "admin.classes.get": (env, r) => {
      requireTeacher(env, r.token);
      let c = env.store.get("classes", r.id);
      if (!c) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y l\u1EDBp.");
      let atts = env.store.all("attempts");
      return {
        class: c,
        members: env.store.all("users").filter((u) => u.classIds.includes(c.id)).map((u) => {
          let done = atts.filter((a) => a.userId === u.id && a.status === "submitted" && a.mode === "exam");
          return { id: u.id, name: u.name, email: u.email, exams: done.length, avg: done.length ? round22(done.reduce((s, a) => s + a.result.score10, 0) / done.length) : null };
        })
      };
    },
    "admin.classes.save": (env, r) => {
      let u = requireTeacher(env, r.token), name = str(r.name, 100).trim();
      if (!name) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp t\xEAn l\u1EDBp/nh\xF3m.");
      let c = { id: "c_" + env.randomId(), name, code: classCode(env), teacherId: u.id, createdAt: now() };
      return env.store.put("classes", c), { class: c };
    },
    "admin.classes.member": (env, r) => {
      requireTeacher(env, r.token);
      let c = env.store.get("classes", r.id);
      if (!c) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y l\u1EDBp.");
      let target = r.userId ? env.store.get("users", r.userId) : userByEmail(env, email(r.email));
      if (!target) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n h\u1ECDc sinh.");
      if (r.remove) target.classIds = target.classIds.filter((x) => x !== c.id);
      else {
        if (target.classIds.includes(c.id)) throw new HttpError(409, "H\u1ECDc sinh \u0111\xE3 \u1EDF trong l\u1EDBp.");
        target.classIds.push(c.id);
      }
      return env.store.put("users", target, target.email), { ok: !0 };
    },
    "admin.classes.delete": (env, r) => {
      requireTeacher(env, r.token), env.store.del("classes", r.id);
      for (let a of env.store.all("assignments")) a.classId === r.id && env.store.del("assignments", a.id);
      for (let u of env.store.all("users"))
        u.classIds.includes(r.id) && (u.classIds = u.classIds.filter((x) => x !== r.id), env.store.put("users", u, u.email));
      return { ok: !0 };
    },
    "admin.assignments.list": (env, r) => {
      requireTeacher(env, r.token);
      let users = env.store.all("users"), atts = env.store.all("attempts"), classes = env.store.all("classes"), exams = env.store.all("exams");
      return {
        assignments: env.store.all("assignments").map((a) => {
          var _a, _b;
          let members = users.filter((u) => u.classIds.includes(a.classId)), done = members.filter((u) => atts.some((x) => x.userId === u.id && x.examId === a.examId && x.status === "submitted"));
          return { ...a, className: ((_a = classes.find((c) => c.id === a.classId)) == null ? void 0 : _a.name) || "", examTitle: ((_b = exams.find((e) => e.id === a.examId)) == null ? void 0 : _b.title) || "(\u0111\xE3 xo\xE1)", members: members.length, done: done.length };
        }).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1)
      };
    },
    "admin.assignments.save": (env, r) => {
      let u = requireTeacher(env, r.token), cls = env.store.get("classes", r.classId), exam = env.store.get("exams", r.examId);
      if (!cls) throw new HttpError(400, "Vui l\xF2ng ch\u1ECDn l\u1EDBp/nh\xF3m.");
      if (!exam) throw new HttpError(400, "Vui l\xF2ng ch\u1ECDn \u0111\u1EC1.");
      let p = examProblems(env, exam);
      if (p.length) throw new HttpError(422, "\u0110\u1EC1 c\xF2n c\xE2u ch\u01B0a x\xE1c th\u1EF1c, ch\u01B0a th\u1EC3 giao: " + p.slice(0, 3).join("; "));
      let due = str(r.dueAt, 40) ? new Date(str(r.dueAt, 40)) : null;
      if (due && isNaN(due.getTime())) throw new HttpError(400, "H\u1EA1n n\u1ED9p kh\xF4ng h\u1EE3p l\u1EC7.");
      let a = { id: "a_" + env.randomId(), classId: cls.id, examId: exam.id, title: str(r.title, 200).trim() || exam.title, dueAt: due == null ? void 0 : due.toISOString(), createdBy: u.id, createdAt: now() };
      return env.store.put("assignments", a), exam.published || env.store.put("exams", { ...exam, published: !0 }), { assignment: a };
    },
    "admin.assignments.delete": (env, r) => (requireTeacher(env, r.token), env.store.del("assignments", r.id), { ok: !0 }),
    "admin.reports": (env, r) => (requireTeacher(env, r.token), { report: buildReport(env, { classId: str(r.classId, 40), examId: str(r.examId, 40), userId: str(r.userId, 40), mode: str(r.mode, 20) }) }),
    // ---------- giáo viên: tài khoản ----------
    "admin.users.list": (env, r) => (requireTeacher(env, r.token), { users: env.store.all("users").map(publicUser) }),
    "admin.users.save": (env, r) => {
      requireTeacher(env, r.token);
      let name = str(r.name, 80).trim(), e = email(r.email), pw = str(r.password, 200);
      if (name.length < 2) throw new HttpError(400, "Vui l\xF2ng nh\u1EADp h\u1ECD t\xEAn.");
      if (!isLoginId(e)) throw new HttpError(400, "Email/t\xEAn \u0111\u0103ng nh\u1EADp kh\xF4ng h\u1EE3p l\u1EC7 (t\xEAn \u0111\u0103ng nh\u1EADp vi\u1EBFt li\u1EC1n kh\xF4ng d\u1EA5u, 3\u201340 k\xFD t\u1EF1).");
      if (pw.length < 6) throw new HttpError(400, "M\u1EADt kh\u1EA9u t\u1ED1i thi\u1EC3u 6 k\xFD t\u1EF1.");
      if (userByEmail(env, e)) throw new HttpError(409, "Email/t\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 t\u1ED3n t\u1EA1i.");
      let classId = str(r.classId, 40), u = { id: "u_" + env.randomId(), name, email: e, role: r.role === "teacher" ? "teacher" : "student", passwordHash: hashPassword(env, pw), classIds: classId && env.store.get("classes", classId) ? [classId] : [], createdAt: now() };
      return env.store.put("users", u, e), { user: publicUser(u) };
    },
    "admin.users.resetPassword": (env, r) => {
      requireTeacher(env, r.token);
      let u = env.store.get("users", r.id);
      if (!u) throw new HttpError(404, "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n.");
      let pw = str(r.password, 200);
      if (pw.length < 6) throw new HttpError(400, "M\u1EADt kh\u1EA9u m\u1EDBi t\u1ED1i thi\u1EC3u 6 k\xFD t\u1EF1.");
      return u.passwordHash = hashPassword(env, pw), env.store.put("users", u, u.email), { ok: !0 };
    },
    // ---------- giáo viên: cài đặt AI ----------
    "admin.settings.get": (env, r) => {
      requireTeacher(env, r.token);
      let c = aiConfig(env), music = [];
      try {
        music = JSON.parse(env.prop("MUSIC_JSON") || "[]");
      } catch {
        music = [];
      }
      return { provider: c.provider, geminiKey: maskKey(c.geminiKey), geminiModel: c.geminiModel, openaiKey: maskKey(c.openaiKey), openaiModel: c.openaiModel, openaiBase: c.openaiBase, allowRegister: env.prop("ALLOW_REGISTER") !== "false", guestEnabled: env.prop("GUEST_ENABLED") !== "false", music, mailQuota: env.mailQuota ? env.mailQuota() : null };
    },
    "admin.settings.save": (env, r) => (requireTeacher(env, r.token), r.provider && env.setProp("AI_PROVIDER", r.provider === "openai" ? "openai" : "gemini"), typeof r.geminiKey == "string" && r.geminiKey.trim() && !r.geminiKey.includes("\u2022\u2022") && env.setProp("GEMINI_API_KEY", r.geminiKey.trim()), typeof r.openaiKey == "string" && r.openaiKey.trim() && !r.openaiKey.includes("\u2022\u2022") && env.setProp("OPENAI_API_KEY", r.openaiKey.trim()), typeof r.geminiModel == "string" && r.geminiModel.trim() && env.setProp("GEMINI_MODEL", r.geminiModel.trim()), typeof r.openaiModel == "string" && env.setProp("OPENAI_MODEL", r.openaiModel.trim()), typeof r.openaiBase == "string" && r.openaiBase.trim() && env.setProp("OPENAI_BASE_URL", r.openaiBase.trim()), typeof r.allowRegister == "boolean" && env.setProp("ALLOW_REGISTER", r.allowRegister ? "true" : "false"), typeof r.guestEnabled == "boolean" && env.setProp("GUEST_ENABLED", r.guestEnabled ? "true" : "false"), Array.isArray(r.music) && env.setProp(
      "MUSIC_JSON",
      JSON.stringify(
        r.music.map((m2) => ({ title: str(m2 == null ? void 0 : m2.title, 100).trim(), url: str(m2 == null ? void 0 : m2.url, 500).trim() })).filter((m2) => /^https:\/\//.test(m2.url)).slice(0, 30)
      )
    ), { ok: !0 }),
    // ---------- AI ----------
    "ai.ping": (env, r) => (requireTeacher(env, r.token), aiPing(env)),
    "ai.extract": (env, r) => (requireTeacher(env, r.token), { questions: aiExtract(env, fileArg(r), str(r.note, 200)) }),
    "ai.answerKey": (env, r) => (requireTeacher(env, r.token), { answers: aiAnswerKey(env, fileArg(r)) }),
    "ai.generate": (env, r) => {
      requireTeacher(env, r.token);
      let type = TYPES.includes(r.type) ? r.type : "mcq", level = LEVELS.includes(r.level) ? r.level : "TH", count = Math.min(5, Math.max(1, Math.round(Number(r.count) || 3)));
      return { questions: aiGenerate(env, { topic: str(r.topic, 40) || "dao-ham", level, type, count, request: str(r.request, 1e3) }) };
    },
    "ai.similar": (env, r) => (requireTeacher(env, r.token), { questions: aiSimilar(env, drafts(r.questions)) }),
    "ai.solutions": (env, r) => (requireTeacher(env, r.token), { questions: aiWriteSolutions(env, drafts(r.questions)) }),
    "ai.check": (env, r) => (requireTeacher(env, r.token), aiSolveCheck(env, drafts(r.questions)))
  }, NO_LOCK = /* @__PURE__ */ new Set([
    "ping",
    "public.config",
    "guest.get",
    "guest.save",
    "auth.login",
    "auth.me",
    "exams.list",
    "exams.get",
    "attempts.list",
    "attempts.get",
    "attempts.save",
    "me.stats",
    "me.assignments",
    "topics.list",
    "topics.get",
    "admin.questions.list",
    "admin.questions.validate",
    "admin.templates.list",
    "admin.preview",
    "admin.exams.list",
    "admin.exams.get",
    "admin.exams.auto",
    "admin.classes.list",
    "admin.topics.list",
    "admin.classes.get",
    "admin.assignments.list",
    "admin.reports",
    "admin.users.list",
    "admin.settings.get",
    "ai.ping",
    "ai.extract",
    "ai.answerKey",
    "ai.generate",
    "ai.similar",
    "ai.check"
  ]);
  function needsLock(action) {
    return !NO_LOCK.has(action);
  }
  function dispatch(env, req) {
    try {
      let h = H[req == null ? void 0 : req.action];
      if (!h) throw new HttpError(400, `L\u1EC7nh kh\xF4ng h\u1EE3p l\u1EC7: ${String(req == null ? void 0 : req.action).slice(0, 40)}`);
      return ensureSeed(env, (pw) => hashPassword(env, pw)), { ok: !0, data: h(env, req) };
    } catch (e) {
      return e instanceof HttpError ? { ok: !1, status: e.status, error: e.message } : { ok: !1, status: 500, error: "L\u1ED7i m\xE1y ch\u1EE7: " + ((e == null ? void 0 : e.message) || String(e)) };
    }
  }
  function setupInstance(env) {
    ensureSeed(env, (pw) => hashPassword(env, pw)), env.prop("AUTH_SECRET") || env.setProp("AUTH_SECRET", env.randomId() + env.randomId() + env.randomId());
    let code = env.prop("SETUP_CODE");
    return code || (code = env.randomId().slice(0, 8).toUpperCase(), env.setProp("SETUP_CODE", code)), { setupCode: code };
  }

  // gas/entry.ts
  var CHUNK = 4e4, HEAD = ["id", "key", "updated"], SheetStore = class {
    constructor(id) {
      this.loaded = {};
      this.sheets = {};
      this.ss = SpreadsheetApp.openById(id);
    }
    sheet(coll) {
      if (this.sheets[coll]) return this.sheets[coll];
      let sh = this.ss.getSheetByName(coll);
      return sh || (sh = this.ss.insertSheet(coll), sh.getRange(1, 1, 1, 4).setValues([[...HEAD, "json"]]), sh.setFrozenRows(1), sh.getRange("A:Z").setNumberFormat("@")), this.sheets[coll] = sh;
    }
    parseRow(v) {
      let json2 = v.slice(3).map((c) => String(c || "")).filter((c) => c).map((c) => c.charAt(0) === "~" ? c.slice(1) : c).join("");
      return json2 ? JSON.parse(json2) : null;
    }
    loadAll(coll) {
      if (this.loaded[coll]) return this.loaded[coll];
      let sh = this.sheet(coll), last = sh.getLastRow(), rows = /* @__PURE__ */ new Map();
      return last >= 2 && sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues().forEach((v, i) => {
        if (!v[0]) return;
        let obj = this.parseRow(v);
        obj && rows.set(String(v[0]), { row: i + 2, key: String(v[1] || ""), obj });
      }), this.loaded[coll] = { rows };
    }
    findRow(coll, id) {
      let sh = this.sheet(coll);
      if (sh.getLastRow() < 2) return -1;
      let cell = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(!0).findNext();
      return cell ? cell.getRow() : -1;
    }
    clone(o) {
      return JSON.parse(JSON.stringify(o));
    }
    all(coll) {
      return Array.from(this.loadAll(coll).rows.values()).map((r) => this.clone(r.obj));
    }
    get(coll, id) {
      if (!id) return;
      if (this.loaded[coll]) {
        let r = this.loaded[coll].rows.get(id);
        return r ? this.clone(r.obj) : void 0;
      }
      let row = this.findRow(coll, id);
      if (row < 0) return;
      let sh = this.sheet(coll), v = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
      return this.parseRow(v) || void 0;
    }
    findBy(coll, key) {
      if (!key) return [];
      if (this.loaded[coll]) return Array.from(this.loaded[coll].rows.values()).filter((r) => r.key === key).map((r) => this.clone(r.obj));
      let sh = this.sheet(coll);
      if (sh.getLastRow() < 2) return [];
      let cells = sh.getRange(2, 2, sh.getLastRow() - 1, 1).createTextFinder(key).matchEntireCell(!0).findAll();
      if (cells.length > 25) return this.all(coll).filter((o) => {
        var _a;
        return ((_a = this.loaded[coll].rows.get(o.id)) == null ? void 0 : _a.key) === key;
      });
      let width = sh.getLastColumn();
      return cells.map((c) => this.parseRow(sh.getRange(c.getRow(), 1, 1, width).getValues()[0])).filter(Boolean);
    }
    put(coll, obj, key = "") {
      let sh = this.sheet(coll), json2 = JSON.stringify(obj), chunks = [];
      for (let i = 0; i < json2.length; i += CHUNK) chunks.push("~" + json2.slice(i, i + CHUNK));
      let row = this.findRow(coll, obj.id), k = key;
      !k && row > 0 && (k = String(sh.getRange(row, 2).getValue() || ""));
      let values = [obj.id, k, (/* @__PURE__ */ new Date()).toISOString(), ...chunks], width = Math.max(values.length, row > 0 ? sh.getLastColumn() : values.length);
      for (; values.length < width; ) values.push("");
      sh.getMaxColumns() < width && sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns()), row > 0 ? sh.getRange(row, 1, 1, width).setValues([values]) : sh.appendRow(values);
      let c = this.loaded[coll];
      if (c) {
        let existing = c.rows.get(obj.id);
        c.rows.set(obj.id, { row: existing ? existing.row : sh.getLastRow(), key: k, obj: this.clone(obj) });
      }
    }
    del(coll, id) {
      let row = this.findRow(coll, id);
      row > 0 && this.sheet(coll).deleteRow(row), this.loaded[coll] = void 0;
    }
  };
  function hex(bytes) {
    return bytes.map((b) => (b < 0 ? b + 256 : b).toString(16).padStart(2, "0")).join("");
  }
  function sheetId() {
    let props = PropertiesService.getScriptProperties(), id = props.getProperty("SHEET_ID");
    if (id) return id;
    let ss = null;
    try {
      ss = SpreadsheetApp.getActiveSpreadsheet();
    } catch {
      ss = null;
    }
    return ss || (ss = SpreadsheetApp.create("Luy\u1EC7n To\xE1n TN.THPT2027 \u2013 D\u1EEF li\u1EC7u")), id = ss.getId(), props.setProperty("SHEET_ID", id), id;
  }
  function makeEnv() {
    let props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
    return {
      store: new SheetStore(sheetId()),
      prop: (n) => props.getProperty(n),
      setProp: (n, v) => props.setProperty(n, v),
      hmacHex: (key, msg) => hex(Utilities.computeHmacSha256Signature(msg, key, Utilities.Charset.UTF_8)),
      randomId: () => Utilities.getUuid().replace(/-/g, "").slice(0, 16),
      postJson: (url, body, headers = {}) => {
        let r = UrlFetchApp.fetch(url, { method: "post", contentType: "application/json", payload: JSON.stringify(body), headers, muteHttpExceptions: !0 });
        return { status: r.getResponseCode(), text: r.getContentText() };
      },
      cacheGetAll: (keys) => cache.getAll(keys) || {},
      cachePutAll: (map, ttl) => cache.putAll(map, Math.min(21600, ttl)),
      sendMail: (to, subject, html) => MailApp.sendEmail({ to, subject, htmlBody: html, name: "Luy\u1EC7n To\xE1n TN.THPT2027" }),
      mailQuota: () => MailApp.getRemainingDailyQuota()
    };
  }
  function json(o) {
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  }
  function doGet() {
    try {
      return json(dispatch(makeEnv(), { action: "ping" }));
    } catch (e) {
      return json({ ok: !1, status: 500, error: String(e), version: API_VERSION });
    }
  }
  function doPost(e) {
    let req;
    try {
      req = JSON.parse(e && e.postData && e.postData.contents || "{}");
    } catch {
      return json({ ok: !1, status: 400, error: "D\u1EEF li\u1EC7u g\u1EEDi l\xEAn kh\xF4ng ph\u1EA3i JSON." });
    }
    let lock = needsLock(String(req.action)) ? LockService.getScriptLock() : null;
    try {
      return lock && !lock.tryLock(25e3) ? json({ ok: !1, status: 503, error: "M\xE1y ch\u1EE7 \u0111ang b\u1EADn, vui l\xF2ng th\u1EED l\u1EA1i sau gi\xE2y l\xE1t." }) : json(dispatch(makeEnv(), req));
    } catch (err) {
      return json({ ok: !1, status: 500, error: "L\u1ED7i m\xE1y ch\u1EE7: " + String(err) });
    } finally {
      lock && lock.releaseLock();
    }
  }
  function setup() {
    let env = makeEnv(), { setupCode } = setupInstance(env), mail = "";
    try {
      mail = `
S\u1ED1 email c\xF2n \u0111\u01B0\u1EE3c g\u1EEDi h\xF4m nay: ${MailApp.getRemainingDailyQuota()}`;
    } catch {
      mail = "";
    }
    let msg = `\u0110\xE3 kh\u1EDFi t\u1EA1o xong.${mail}
Google Sheet d\u1EEF li\u1EC7u: https://docs.google.com/spreadsheets/d/${sheetId()}
M\xC3 THI\u1EBET L\u1EACP t\xE0i kho\u1EA3n qu\u1EA3n tr\u1ECB \u0111\u1EA7u ti\xEAn: ${setupCode}`;
    return Logger.log(msg), msg;
  }
  return __toCommonJS(entry_exports);
})();

function doGet(e) { return LTT.doGet(e); }
function doPost(e) { return LTT.doPost(e); }
function setup() { return LTT.setup(); }

