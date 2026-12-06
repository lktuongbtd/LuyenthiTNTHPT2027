// Kiểm tra công thức bằng KaTeX thật (dùng ở trình duyệt và trong lệnh npm run verify)
import katex from "katex";
import { mathSegments, latexSyntaxErrors } from "./math/engine";

export function katexErrors(text: string): string[] {
  const errs = latexSyntaxErrors(text).filter((e) => e.startsWith("Số dấu $"));
  for (const seg of mathSegments(text)) {
    if (!seg.math) continue;
    try {
      katex.renderToString(seg.s, { throwOnError: true, displayMode: seg.display, strict: "ignore" });
    } catch (e) {
      errs.push(`LaTeX lỗi "${seg.s.slice(0, 60)}": ${(e as Error).message.replace(/^KaTeX parse error: /, "").slice(0, 120)}`);
    }
  }
  return errs;
}
