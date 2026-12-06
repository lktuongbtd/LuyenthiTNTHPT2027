// Phản hồi giả lập của Gemini REST API (định dạng candidates[].content.parts[].text) cho kiểm thử offline
const q = (i, kind = "mcq") =>
  kind === "mcq"
    ? { number: i + 1, type: "mcq", stem: `Đạo hàm của hàm số $y=x^${i + 2}$ là`, options: [`$y'=${i + 2}x^${i + 1}$`, `$y'=x^${i + 1}$`, `$y'=${i + 2}x^${i + 2}$`, `$y'=${i + 1}x^${i + 2}$`], answer: "A", solution: `Áp dụng $(x^n)'=nx^{n-1}$ ta được $y'=${i + 2}x^${i + 1}$.`, level: "NB", topic: "dao-ham", hasFigure: false }
    : kind === "tf"
      ? { number: i + 1, type: "tf", stem: "Cho hàm số $f(x)=x^2-4x+3$.", statements: ["$f(1)=0$", "$f'(x)=2x-4$", "Hàm số đồng biến trên $\\mathbb{R}$", "$\\min f(x)=-1$"], tfAnswers: [true, true, false, true], solution: "Thay số và tính đạo hàm trực tiếp.", level: "TH", topic: "dao-ham", hasFigure: true, figureDescription: "Parabol đỉnh (2;-1)" }
      : { number: i + 1, type: "sa", stem: `Tính $\\displaystyle\\int_0^{2} 2x\\,dx$.`, saAnswer: 4, saDecimals: 0, solution: `$\\displaystyle\\int_0^{2} 2x\\,dx=x^2\\Big|_0^{2}=4$.`, level: "TH", topic: "tich-phan", hasFigure: false };

export function fakeGemini(url, body) {
  if (!url.includes("generativelanguage.googleapis.com")) return { getResponseCode: () => 404, getContentText: () => "{}" };
  const text = body.contents[0].parts.map((p) => p.text || "").join("\n");
  let out;
  if (text.includes("GIẢI ĐỘC LẬP")) {
    const list = JSON.parse(text.match(/Các câu \(JSON\): (\[[\s\S]*\])/)[1]);
    out = { answers: list.map((x) => ({ index: x.index, answer: x.type === "mcq" ? "ABCD"[Math.max(0, (x.options || []).findIndex((o) => { const m = o.match(/y'=(\d+)x\^(\d+)/); return m && Number(m[1]) === Number(m[2]) + 1; }))] : x.type === "tf" ? [true, true, false, true] : 4, brief: "ok" })) };
  } else if (text.includes("TƯƠNG TỰ")) {
    const list = JSON.parse(text.match(/Câu gốc \(JSON\): (\[[\s\S]*?\])\n/)[1]);
    out = { questions: list.map((x, i) => ({ ...q(i + 2, x.type), sourceIndex: x.sourceIndex })) };
  } else if (text.includes("TRÍCH XUẤT")) out = { questions: [q(0), q(1), q(0, "tf"), q(1, "sa")] };
  else if (text.includes("Hãy soạn")) {
    const n = Number(text.match(/soạn (\d+)/)[1]);
    out = { questions: Array.from({ length: n }, (_, i) => q(i)) };
  } else out = { ok: true };
  // mô phỏng lỗi escape thường gặp của mô hình: \frac viết một dấu \ bên trong chuỗi JSON
  const raw = JSON.stringify(out).replace(/\\\\dfrac/g, "\\dfrac");
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: raw }] }, finishReason: "STOP" }] }) };
}
