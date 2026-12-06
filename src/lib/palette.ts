// Bảng 30 màu gradient cho thẻ đề (mỗi đề một màu, dễ nhớ, dễ phân biệt)
export const EXAM_COLORS: [string, string, string][] = [
  ["#6366f1", "#8b5cf6", "Tím xanh"],
  ["#06b6d4", "#3b82f6", "Biển"],
  ["#f43f5e", "#f97316", "Hoàng hôn"],
  ["#10b981", "#14b8a6", "Ngọc"],
  ["#f59e0b", "#ef4444", "Lửa"],
  ["#8b5cf6", "#ec4899", "Hoa tím"],
  ["#0ea5e9", "#22c55e", "Đồng cỏ"],
  ["#e11d48", "#9333ea", "Mận"],
  ["#14b8a6", "#6366f1", "Cực quang"],
  ["#f97316", "#facc15", "Cam vàng"],
  ["#2563eb", "#06b6d4", "Đại dương"],
  ["#db2777", "#f43f5e", "Hồng"],
  ["#16a34a", "#84cc16", "Lá non"],
  ["#7c3aed", "#2563eb", "Thiên hà"],
  ["#ea580c", "#db2777", "San hô"],
  ["#0891b2", "#0d9488", "Rêu biển"],
  ["#4f46e5", "#06b6d4", "Băng"],
  ["#c026d3", "#7c3aed", "Phong lan"],
  ["#059669", "#0284c7", "Rừng mưa"],
  ["#dc2626", "#f59e0b", "Hoa phượng"],
  ["#9333ea", "#f472b6", "Kẹo bông"],
  ["#0284c7", "#6366f1", "Bầu trời"],
  ["#65a30d", "#0d9488", "Chè xanh"],
  ["#e11d48", "#fb923c", "Dâu tây"],
  ["#4338ca", "#a855f7", "Đêm sao"],
  ["#0d9488", "#84cc16", "Mùa xuân"],
  ["#be185d", "#7c3aed", "Nho"],
  ["#1d4ed8", "#0ea5e9", "Sapphire"],
  ["#ca8a04", "#ea580c", "Mật ong"],
  ["#15803d", "#0891b2", "Ngọc lục bảo"],
];

export function examGradient(i?: number) {
  const [a, b] = EXAM_COLORS[(((i ?? 0) % 30) + 30) % 30];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

export function examColor(i?: number) {
  return EXAM_COLORS[(((i ?? 0) % 30) + 30) % 30][0];
}

export const TOPIC_COLORS: Record<string, [string, string]> = {
  "dao-ham": ["#6366f1", "#8b5cf6"],
  "tich-phan": ["#06b6d4", "#3b82f6"],
  oxyz: ["#10b981", "#14b8a6"],
  "thong-ke": ["#f59e0b", "#ef4444"],
  "xac-suat": ["#ec4899", "#f43f5e"],
  "mu-log": ["#8b5cf6", "#ec4899"],
  hhkg: ["#0ea5e9", "#22c55e"],
  "lg-day-so": ["#f97316", "#facc15"],
};
export function topicGradient(key: string, i = 0) {
  const c = TOPIC_COLORS[key] || EXAM_COLORS[i % 30];
  return `linear-gradient(135deg, ${c[0]}, ${c[1]})`;
}
