"use client";
import katex from "katex";
import { memo, useMemo } from "react";

// Hiển thị văn bản có công thức LaTeX: $...$ (trong dòng), $$...$$ (độc lập, căn giữa).
// Hỗ trợ **đậm**, *nghiêng* và xuống dòng. Mọi ký tự HTML trong văn bản đều được thoát.
function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function textToHtml(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/\n/g, "<br/>");
}

const cache = new Map<string, string>();
function renderMath(tex: string, display: boolean): string {
  const key = (display ? "D" : "I") + tex;
  const hit = cache.get(key);
  if (hit) return hit;
  let html: string;
  try {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore", output: "htmlAndMathml" });
  } catch {
    html = `<code>${esc(tex)}</code>`;
  }
  if (!display) html = `<span class="math-inline-wrap">${html}</span>`;
  if (cache.size > 3000) cache.clear();
  cache.set(key, html);
  return html;
}

export function mathToHtml(text: string): string {
  const paras = text.split(/\n{2,}/);
  return paras
    .map((p) => {
      let out = "";
      let last = 0;
      const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(p))) {
        out += textToHtml(p.slice(last, m.index));
        last = re.lastIndex;
        if (m[1] !== undefined) out += renderMath(m[1], true);
        else {
          // giữ dấu câu ngay sau công thức trên cùng dòng
          const punct = p.slice(last).match(/^[.,;:!?)]+/)?.[0] || "";
          last += punct.length;
          out += punct ? `<span style="white-space:nowrap">${renderMath(m[2], false)}${esc(punct)}</span>` : renderMath(m[2], false);
        }
      }
      out += textToHtml(p.slice(last));
      return `<p>${out}</p>`;
    })
    .join("");
}

function MathTextBase({ text, className = "", inline = false }: { text: string; className?: string; inline?: boolean }) {
  const html = useMemo(() => (inline ? mathToHtml(text).replace(/^<p>|<\/p>$/g, "") : mathToHtml(text)), [text, inline]);
  if (inline) return <span className={"math-text " + className} dangerouslySetInnerHTML={{ __html: html }} />;
  return <div className={"math-text " + className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export const MathText = memo(MathTextBase);
