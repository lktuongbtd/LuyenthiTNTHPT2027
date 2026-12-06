"use client";
// Tiêu đề "Luyện Toán TN.THPT2027": từng từ xuất hiện mượt, gradient chuyển nhẹ, nhấc nhẹ khi rê chuột
export function AnimatedTitle({ light = false }: { light?: boolean }) {
  const words = ["Luyện", "Toán", "TN.THPT2027"];
  return (
    <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl" aria-label="Luyện Toán TN.THPT2027">
      {words.map((w, i) => (
        <span key={w} className="title-word" style={{ animationDelay: `${i * 0.15}s` }} aria-hidden="true">
          <span className={light ? "title-light" : "title-gradient"}>{w}</span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </h1>
  );
}
