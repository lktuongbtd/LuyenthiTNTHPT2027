"use client";
import { useId, useMemo } from "react";

// Hình SVG do hệ thống sinh (hoặc giáo viên nhập, đã lọc script phía máy chủ).
// Đổi tên id nội bộ (marker, clipPath) để nhiều hình trên cùng trang không xung đột.
export function Figure({ svg, caption }: { svg?: string; caption?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const html = useMemo(() => {
    if (!svg) return "";
    const ids = Array.from(svg.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]);
    let out = svg;
    for (const id of ids) {
      out = out.split(`id="${id}"`).join(`id="${id}-${uid}"`).split(`url(#${id})`).join(`url(#${id}-${uid})`).split(`href="#${id}"`).join(`href="#${id}-${uid}"`);
    }
    return out;
  }, [svg, uid]);
  if (!svg) return null;
  return (
    <figure className="figure-box my-3 flex flex-col items-center">
      <div className="max-w-full overflow-x-auto rounded-xl border border-slate-100 bg-white p-2 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100" dangerouslySetInnerHTML={{ __html: html }} />
      {caption && <figcaption className="mt-1 text-xs italic text-slate-500">{caption}</figcaption>}
    </figure>
  );
}
