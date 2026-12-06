/*
 * Kiểm thử tự động ngân hàng mẫu câu hỏi và 10 đề mẫu.
 * Chạy: npm run verify
 * - Mỗi mẫu sinh nhiều phiên bản (nhiều seed); mỗi phiên bản phải qua: kiểm tra cấu trúc,
 *   biên dịch KaTeX không lỗi, phương án không trùng, đáp số trả lời ngắn ≤ 4 ký tự,
 *   và hàm kiểm chứng độc lập (tích phân số, lấy mẫu, liệt kê...) nếu mẫu có.
 * - 10 đề mẫu và 3 đề tương đương của mỗi đề cũng được sinh lại và kiểm tra.
 */
import { TEMPLATES, generate, standardExamItems, variantItems, validateQuestion } from "../src/lib/math/engine";
import { SEED_EXAMS } from "../src/lib/seed-data";
import { katexErrors } from "../src/lib/latex-check";

const SEEDS = Number(process.env.VERIFY_SEEDS || 200);
let fail = 0;
let total = 0;
const t0 = Date.now();

for (const tpl of TEMPLATES) {
  let ok = 0;
  const distinct = new Set<string>();
  for (let s = 1; s <= SEEDS; s++) {
    total++;
    try {
      const q = generate(tpl.id, s);
      const errs = validateQuestion(q, katexErrors);
      if (errs.length) throw new Error(errs.join("; "));
      distinct.add(q.stem + JSON.stringify([q.options, q.statements, q.table, q.saAnswer]));
      ok++;
    } catch (e) {
      fail++;
      if (fail < 20) console.error(`✗ ${tpl.id} seed=${s}: ${(e as Error).message}`);
    }
  }
  console.log(`${ok === SEEDS ? "✓" : "✗"} ${tpl.id.padEnd(22)} ${tpl.type.padEnd(3)} ${tpl.level.padEnd(3)} ${ok}/${SEEDS} hợp lệ, ${distinct.size} phiên bản khác nhau`);
}

console.log("\nKiểm tra 10 đề mẫu và đề tương đương:");
for (const ex of SEED_EXAMS) {
  const items = standardExamItems(ex.seed);
  const counts = { mcq: 0, tf: 0, sa: 0 };
  for (const [vi, list] of [items, variantItems(items, 1), variantItems(items, 2), variantItems(items, 3)].entries()) {
    for (const it of list) {
      if (it.kind !== "tpl") continue;
      total++;
      try {
        const q = generate(it.tpl, it.seed);
        if (vi === 0) counts[q.type]++;
      } catch (e) {
        fail++;
        console.error(`✗ ${ex.code} (bản ${vi}) ${it.tpl}: ${(e as Error).message}`);
      }
    }
  }
  console.log(`  ${ex.code} ${ex.title}: ${counts.mcq} TN + ${counts.tf} Đ/S + ${counts.sa} TLN`);
  if (counts.mcq !== 12 || counts.tf !== 4 || counts.sa !== 6) {
    fail++;
    console.error("  ✗ Sai cấu trúc đề");
  }
}

console.log(`\nĐã kiểm tra ${total} câu trong ${((Date.now() - t0) / 1000).toFixed(1)} giây. Lỗi: ${fail}.`);
if (fail) process.exit(1);
