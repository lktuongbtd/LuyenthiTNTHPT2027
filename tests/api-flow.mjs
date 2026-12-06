// Kịch bản kiểm thử các luồng chính qua API (dùng chung cho máy chủ dev và bản Apps Script mô phỏng)
export async function runFlow(call, { log = console.log, bootstrapCode } = {}) {
  let fails = 0;
  const ok = (c, m) => {
    log((c ? "✓ " : "✗ ") + m);
    if (!c) fails++;
  };
  const api = async (action, body = {}, token) => call({ action, token, ...body });

  let r = await api("ping");
  ok(r.ok && r.data.version, "ping máy chủ");
  if (!r.data.hasTeacher) {
    r = await api("auth.bootstrap", { setupCode: "SAI", name: "GV", email: "gv@truong.vn", password: "matkhau123" });
    ok(!r.ok && r.status === 403, "Tạo quản trị với mã thiết lập sai bị từ chối");
    r = await api("auth.bootstrap", { setupCode: bootstrapCode, name: "Giáo viên Quản trị", email: "giaovien@demo.vn", password: "giaovien123" });
    ok(r.ok, "Tạo tài khoản quản trị đầu tiên bằng mã thiết lập");
  }
  r = await api("auth.bootstrap", { setupCode: bootstrapCode, name: "X", email: "x@x.vn", password: "12345678" });
  ok(!r.ok && r.status === 409, "Không thể tạo thêm quản trị bằng mã thiết lập khi đã có giáo viên");

  ok((await api("attempts.list")).status === 401, "Chưa đăng nhập: bị từ chối (401)");
  r = await api("auth.login", { email: "giaovien@demo.vn", password: "sai" });
  ok(!r.ok && r.status === 401, "Sai mật khẩu bị từ chối");
  r = await api("auth.login", { email: "giaovien@demo.vn", password: "giaovien123" });
  ok(r.ok && r.data.user.role === "teacher", "Giáo viên đăng nhập");
  const T = r.data.token;
  ok((await api("auth.me", {}, T + "x")).data.user === null, "Mã phiên bị sửa không được chấp nhận");

  // học sinh
  r = await api("admin.users.list", {}, T);
  if (!r.data.users.some((u) => u.email === "hocsinh@demo.vn")) {
    r = await api("admin.users.save", { name: "Học sinh Demo", email: "hocsinh@demo.vn", password: "hocsinh123", role: "student" }, T);
    ok(r.ok, "Giáo viên cấp tài khoản học sinh");
  }
  r = await api("auth.login", { email: "hocsinh@demo.vn", password: "hocsinh123" });
  const S = r.data.token;
  ok(r.ok && r.data.user.role === "student", "Học sinh đăng nhập");
  ok((await api("admin.exams.list", {}, S)).status === 403, "Học sinh gọi lệnh quản trị bị chặn (403)");
  ok((await api("ai.generate", { topic: "oxyz" }, S)).status === 403, "Học sinh không gọi được AI");

  r = await api("exams.list", {}, S);
  ok(r.data.exams.length >= 10, `Kho đề có ${r.data.exams.length} đề`);
  const ex = r.data.exams.find((e) => e.code === "LT27-01");
  r = await api("attempts.create", { examId: ex.id }, S);
  ok(r.ok, "Tạo lượt làm bài");
  const aid = r.data.attempt.id;
  r = await api("attempts.get", { id: aid }, S);
  const qs = r.data.attempt.questions;
  ok(!qs.some((q) => "answer" in q || "tfAnswers" in q || "saAnswer" in q || "solution" in q), "Đang làm bài: không lộ đáp án/lời giải");
  ok(qs.filter((q) => q.type === "mcq").length === 12 && qs.filter((q) => q.type === "tf").length === 4 && qs.filter((q) => q.type === "sa").length === 6, "Cấu trúc 12 TN + 4 Đ/S + 6 TLN");
  const responses = qs.map((q) => (q.type === "mcq" ? { mcq: 1 } : q.type === "tf" ? { tf: [true, false, true, false] } : { sa: "2" }));
  r = await api("attempts.save", { id: aid, responses, flags: qs.map((_, i) => i === 2) }, S);
  ok(r.ok, "Tự động lưu bài");
  r = await api("attempts.create", { examId: ex.id }, S);
  ok(r.data.resumed && r.data.attempt.id === aid, "Tiếp tục bài chưa hoàn thành");
  r = await api("attempts.submit", { id: aid }, S);
  const att = r.data.attempt;
  let expect = 0;
  att.questions.forEach((q, i) => {
    const x = responses[i];
    if (q.type === "mcq") expect += x.mcq === q.answer ? 0.25 : 0;
    else if (q.type === "tf") expect += [0, 0.1, 0.25, 0.5, 1][q.tfAnswers.filter((v, k) => x.tf[k] === v).length];
    else expect += Math.abs(2 - q.saAnswer) < 1e-9 ? 0.5 : 0;
  });
  ok(Math.abs(expect - att.result.score) < 1e-9, `Nộp bài, chấm ${att.result.score10} điểm khớp tính độc lập`);
  ok(att.questions.every((q) => q.solution && q.solution.length > 20), "Sau khi nộp có lời giải mọi câu");
  ok((await api("attempts.save", { id: aid, responses }, S)).status === 409, "Không sửa bài đã nộp");
  r = await api("exams.variant", { id: ex.id }, S);
  ok(r.ok, `Tạo đề tương đương ${r.data?.exam?.code}`);
  r = await api("topics.list", {}, S);
  const t0 = r.data.topics[0];
  r = await api("attempts.create", { topicId: t0.id, levels: ["VD", "VDC"], count: 5 }, S);
  ok(r.ok, "Luyện chuyên đề mức vận dụng/vận dụng cao");
  r = await api("me.stats", {}, S);
  ok(r.data.stats.examsCount === 1, "Thống kê học sinh");
  r = await api("auth.changePassword", { oldPassword: "hocsinh123", newPassword: "moi123456" }, S);
  ok(r.ok, "Học sinh đổi mật khẩu");
  ok((await api("auth.login", { email: "hocsinh@demo.vn", password: "moi123456" })).ok, "Đăng nhập bằng mật khẩu mới");

  // giáo viên + AI (giả lập)
  r = await api("admin.questions.save", { question: { type: "mcq", level: "NB", topic: "dao-ham", stem: "Tính $\\frac{1}{2", options: ["$1$", "$1$", "$2$", "$3$"], answer: 0, solution: "x" } }, T);
  ok(!r.ok && r.status === 422, "Câu hỏi lỗi bị từ chối");
  r = await api("ai.generate", { topic: "dao-ham", level: "NB", type: "mcq", count: 2 }, T);
  ok(r.ok && r.data.questions.length === 2 && r.data.questions.every((q) => !q.errors.length), "AI sinh câu (chuẩn hoá + kiểm tra cấu trúc)");
  const gen = r.data.questions;
  r = await api("ai.check", { questions: gen }, T);
  ok(r.ok && r.data.checks.every((c) => c.status === "match"), "AI giải độc lập đối chiếu đáp án");
  gen.forEach((q, i) => (q.aiCheck = r.data.checks[i]));
  r = await api("ai.extract", { mime: "application/pdf", data: "JVBERi0xLjQK", note: "trang 1-2" }, T);
  ok(r.ok && r.data.questions.length === 4, "Nhận dạng đề từ PDF");
  const ext = r.data.questions;
  r = await api("ai.similar", { questions: ext }, T);
  ok(r.ok && r.data.questions.length === ext.length, "Sinh câu tương tự cho từng câu gốc" + (r.ok ? "" : ": " + r.error));
  const sim = r.data.questions;
  r = await api("admin.saveSet", { title: "Bộ đề tương tự từ PDF", code: "PDF-TT-01", origin: "pdf", duration: 45, questions: [...sim, ...gen] }, T);
  ok(r.ok && r.data.exam.published === false, "Lưu bộ đề mới (chưa công khai)");
  const set = r.data;
  r = await api("admin.exams.publish", { id: set.exam.id, published: true }, T);
  ok(!r.ok && r.status === 422, "Chưa duyệt câu thì không công khai được bộ đề");
  r = await api("attempts.create", { examId: set.exam.id }, S);
  ok(!r.ok, "Học sinh không làm được bộ đề chưa duyệt");
  r = await api("admin.questions.approve", { ids: set.questionIds }, T);
  ok(r.ok && r.data.done.length === set.questionIds.length, `Duyệt ${r.data.done.length} câu`);
  r = await api("admin.exams.publish", { id: set.exam.id, published: true }, T);
  ok(r.ok, "Công khai bộ đề sau khi duyệt");
  r = await api("attempts.create", { examId: set.exam.id }, S);
  ok(r.ok, "Học sinh làm bộ đề mới");
  r = await api("admin.classes.save", { name: "12A9" }, T);
  const cls = r.data.class;
  ok((await api("classes.join", { code: cls.code }, S)).ok, "Học sinh vào lớp bằng mã");
  ok((await api("admin.assignments.save", { classId: cls.id, examId: set.exam.id }, T)).ok, "Giao bộ đề cho lớp");
  r = await api("admin.reports", {}, T);
  ok(r.ok && r.data.report.summary.count >= 1, "Báo cáo giáo viên");
  r = await api("admin.settings.save", { geminiKey: "AIzaSyTEST1234567890", geminiModel: "gemini-3.5-flash" }, T);
  r = await api("admin.settings.get", {}, T);
  ok(r.ok && r.data.geminiKey.includes("••") && !r.data.geminiKey.includes("TEST1234"), "Khoá AI chỉ ghi, không trả về nguyên văn");
  // ---- luyện tự do + email, sinh đề tiếp, nhập học sinh
  r = await api("exams.list");
  const guestExams = r.data.exams.filter((e) => e.guest);
  ok(guestExams.length === 30, `Khách (không đăng nhập) thấy ${guestExams.length} đề luyện tự do`);
  r = await api("guest.start", { examId: guestExams[4].id, name: "Lê An", className: "12A3", teacherEmail: "khongco@x.vn" });
  ok(!r.ok && r.status === 404, "Không gửi thư tới email không phải giáo viên trong hệ thống");
  r = await api("guest.start", { examId: guestExams[4].id, name: "Lê An", className: "12A3", teacherEmail: "giaovien@demo.vn" });
  ok(r.ok, "Bắt đầu luyện không cần đăng nhập");
  const g = r.data.attempt;
  r = await api("guest.get", { id: g.id, key: "sai" });
  ok(!r.ok, "Sai khoá bài luyện bị từ chối");
  r = await api("guest.get", { id: g.id, key: g.key });
  ok(r.ok && !r.data.attempt.questions.some((q) => "answer" in q), "Khách làm bài: không lộ đáp án");
  const gr = r.data.attempt.questions.map((q) => (q.type === "mcq" ? { mcq: 0 } : q.type === "tf" ? { tf: [true, true, true, true] } : { sa: "1" }));
  ok((await api("guest.save", { id: g.id, key: g.key, responses: gr })).ok, "Khách tự lưu bài");
  r = await api("guest.submit", { id: g.id, key: g.key, site: "https://vd.github.io/luyen-toan/" });
  ok(r.ok && r.data.attempt.result && r.data.attempt.guest.mailedAt, `Khách nộp bài, tự động gửi email điểm ${r.data.attempt.result?.score10} cho giáo viên`);
  r = await api("admin.reports", {}, T);
  ok(r.data.report.rows.some((x) => x.student.includes("Lê An")), "Kết quả luyện tự do có trong báo cáo giáo viên");
  r = await api("admin.exams.generateNext", { count: 2 }, T);
  ok(r.ok && r.data.exams.map((e) => e.title).join(",") === "Đề số 31,Đề số 32", "Sinh thêm Đề số 31, 32 (tăng dần)");
  r = await api("admin.users.import", { defaultPassword: "abc123", rows: [{ name: "Nguyễn Văn Bình", className: "12A5" }, { name: "Trần Thị Cúc", className: "12A5", username: "tranthicuc", password: "cuc12345" }] }, T);
  ok(r.ok && r.data.results.filter((x) => x.status === "Đã tạo").length === 2, "Nhập danh sách học sinh từ tệp mẫu (tự tạo lớp, tự sinh tên đăng nhập)");
  const binh = r.data.results[0];
  ok((await api("auth.login", { email: binh.username, password: "abc123" })).ok, `Học sinh đăng nhập bằng tên đăng nhập ${binh.username}`);
  return fails;
}
