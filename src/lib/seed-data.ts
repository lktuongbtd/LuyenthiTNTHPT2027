// Dữ liệu mẫu: 10 đề luyện thi và 8 chuyên đề
import type { Topic, Level } from "./types";

// 30 đề luyện theo cấu trúc đề thi tốt nghiệp THPT môn Toán 2026 (giữ như 2025: 12 TN + 4 Đúng/Sai + 6 trả lời ngắn, 90 phút)
const OLD_SEEDS = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
export const SEED_EXAMS = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1;
  const nn = String(n).padStart(2, "0");
  return { code: `LT27-${nn}`, title: `Đề số ${nn}`, seed: OLD_SEEDS[i] ?? 1000 + n * 101, number: n };
});

export const EXAM_DESCRIPTION =
  "Đề luyện theo cấu trúc đề thi tốt nghiệp THPT môn Toán năm 2026 (giữ như năm 2025): 12 câu trắc nghiệm nhiều phương án, 4 câu đúng/sai, 6 câu trả lời ngắn; 90 phút; thang điểm 10. Cấu trúc năm 2027 chưa có văn bản chính thức — giáo viên có thể điều chỉnh.";

const ALL: Level[] = ["NB", "TH", "VD", "VDC"];

export const SEED_TOPICS: Omit<Topic, "id">[] = [
  {
    key: "dao-ham",
    name: "Ứng dụng đạo hàm để khảo sát hàm số",
    order: 1,
    summary: "Tính đơn điệu, cực trị, giá trị lớn nhất – nhỏ nhất, tiệm cận và đọc đồ thị, bảng biến thiên; bài toán tối ưu thực tế.",
    keyPoints: [
      "Nếu $f'(x)>0$ trên $K$ thì $f$ đồng biến trên $K$; nếu $f'(x)<0$ trên $K$ thì $f$ nghịch biến trên $K$.",
      "$f'$ đổi dấu từ $+$ sang $-$ khi qua $x_0$ thì $x_0$ là điểm cực đại; từ $-$ sang $+$ thì $x_0$ là điểm cực tiểu.",
      "Tìm GTLN – GTNN trên đoạn $[a;b]$: tính $f$ tại hai đầu mút và tại các điểm tới hạn thuộc $(a;b)$, rồi so sánh.",
      "Đồ thị $y=\\dfrac{ax+b}{cx+d}$ $(c\\ne0,\\ ad-bc\\ne0)$ có tiệm cận đứng $x=-\\dfrac dc$ và tiệm cận ngang $y=\\dfrac ac$.",
      "Phân biệt **điểm cực trị** (giá trị $x$) với **giá trị cực trị** (giá trị $y$).",
    ],
    formulas: [
      "$(x^n)'=nx^{n-1}$, $\\left(\\dfrac{ax+b}{cx+d}\\right)'=\\dfrac{ad-bc}{(cx+d)^2}$",
      "Hàm bậc ba $y=ax^3+bx^2+cx+d$ $(a>0)$ đồng biến trên $\\mathbb R$ $\\Leftrightarrow \\Delta'_{y'}=b^2-3ac\\le 0$",
    ],
    examples: [
      {
        problem: "Tìm giá trị lớn nhất của $f(x)=x^3-3x+1$ trên đoạn $[0;\\,2]$.",
        solution: "$f'(x)=3x^2-3=0\\Leftrightarrow x=\\pm1$; chỉ $x=1\\in(0;2)$.\n\n$f(0)=1$, $f(1)=-1$, $f(2)=3$. Vậy $\\max\\limits_{[0;2]}f(x)=3$ tại $x=2$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "tich-phan",
    name: "Nguyên hàm – Tích phân và ứng dụng",
    order: 2,
    summary: "Nguyên hàm cơ bản, tích phân, tính chất; diện tích hình phẳng, thể tích khối tròn xoay, bài toán chuyển động.",
    keyPoints: [
      "$F$ là một nguyên hàm của $f$ trên $K$ nếu $F'(x)=f(x)$ với mọi $x\\in K$.",
      "Công thức Newton – Leibniz: $\\displaystyle\\int_a^b f(x)\\,dx=F(b)-F(a)$.",
      "Diện tích hình phẳng giới hạn bởi $y=f(x)$, $y=g(x)$, $x=a$, $x=b$: $S=\\displaystyle\\int_a^b|f(x)-g(x)|\\,dx$.",
      "Thể tích khối tròn xoay quanh $Ox$: $V=\\pi\\displaystyle\\int_a^b f^2(x)\\,dx$.",
      "Quãng đường đi được từ $t=a$ đến $t=b$ (khi $v(t)\\ge0$): $s=\\displaystyle\\int_a^b v(t)\\,dt$.",
    ],
    formulas: [
      "$\\displaystyle\\int x^n dx=\\dfrac{x^{n+1}}{n+1}+C\\ (n\\ne-1)$, $\\displaystyle\\int\\dfrac{dx}{x}=\\ln|x|+C$",
      "$\\displaystyle\\int e^x dx=e^x+C$, $\\displaystyle\\int\\cos x\\,dx=\\sin x+C$, $\\displaystyle\\int\\sin x\\,dx=-\\cos x+C$",
    ],
    examples: [
      {
        problem: "Tính diện tích hình phẳng giới hạn bởi $y=x^2$ và $y=2x$.",
        solution: "Hoành độ giao điểm: $x^2=2x\\Leftrightarrow x=0$ hoặc $x=2$.\n\n$$S=\\int_0^2(2x-x^2)\\,dx=\\left(x^2-\\dfrac{x^3}{3}\\right)\\Bigg|_0^2=\\dfrac43.$$",
      },
    ],
    levels: ALL,
  },
  {
    key: "oxyz",
    name: "Phương pháp toạ độ trong không gian Oxyz",
    order: 3,
    summary: "Toạ độ vectơ, tích vô hướng, tích có hướng; phương trình mặt phẳng, đường thẳng, mặt cầu; khoảng cách và ứng dụng thực tế.",
    keyPoints: [
      "$\\overrightarrow{AB}=(x_B-x_A;\\,y_B-y_A;\\,z_B-z_A)$, $AB=|\\overrightarrow{AB}|$.",
      "Mặt phẳng qua $M(x_0;y_0;z_0)$ có VTPT $\\vec n=(a;b;c)$: $a(x-x_0)+b(y-y_0)+c(z-z_0)=0$.",
      "Đường thẳng qua $M$ có VTCP $\\vec u=(a;b;c)$ $(abc\\ne0)$: $\\dfrac{x-x_0}{a}=\\dfrac{y-y_0}{b}=\\dfrac{z-z_0}{c}$.",
      "Mặt cầu tâm $I(a;b;c)$, bán kính $R$: $(x-a)^2+(y-b)^2+(z-c)^2=R^2$.",
    ],
    formulas: [
      "$d\\big(M,(P)\\big)=\\dfrac{|ax_0+by_0+cz_0+d|}{\\sqrt{a^2+b^2+c^2}}$",
      "$S_{ABC}=\\dfrac12\\left|\\left[\\overrightarrow{AB},\\overrightarrow{AC}\\right]\\right|$",
    ],
    examples: [
      {
        problem: "Tính khoảng cách từ $M(1;\\,2;\\,-1)$ đến $(P):\\ 2x-y+2z+5=0$.",
        solution: "$d=\\dfrac{|2\\cdot1-2+2\\cdot(-1)+5|}{\\sqrt{4+1+4}}=\\dfrac{3}{3}=1$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "thong-ke",
    name: "Thống kê – Mẫu số liệu ghép nhóm",
    order: 4,
    summary: "Khoảng biến thiên, khoảng tứ phân vị, số trung bình, mốt, phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm.",
    keyPoints: [
      "Khoảng biến thiên $R$ = đầu mút phải nhóm cuối − đầu mút trái nhóm đầu.",
      "Giá trị đại diện của nhóm $[a_i;a_{i+1})$ là $x_i=\\dfrac{a_i+a_{i+1}}{2}$.",
      "Khoảng tứ phân vị $\\Delta_Q=Q_3-Q_1$.",
      "Độ lệch chuẩn $s=\\sqrt{s^2}$ đo mức độ phân tán quanh số trung bình.",
    ],
    formulas: [
      "$\\bar x=\\dfrac{n_1x_1+\\dots+n_kx_k}{n}$",
      "$s^2=\\dfrac1n\\left(n_1x_1^2+\\dots+n_kx_k^2\\right)-\\bar x^2$",
      "$Q_1=u_m+\\dfrac{\\frac n4-C}{n_m}\\,(u_{m+1}-u_m)$ ($C$: tần số tích luỹ trước nhóm chứa $Q_1$)",
    ],
    examples: [
      {
        problem: "Mẫu ghép nhóm có các nhóm $[0;2),[2;4),[4;6)$ với tần số $3,5,2$. Tính $\\bar x$.",
        solution: "Giá trị đại diện $1;3;5$, $n=10$. $\\bar x=\\dfrac{3\\cdot1+5\\cdot3+2\\cdot5}{10}=2{,}8$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "xac-suat",
    name: "Xác suất có điều kiện – Công thức Bayes",
    order: 5,
    summary: "Xác suất cổ điển, xác suất có điều kiện, công thức nhân, công thức xác suất toàn phần và công thức Bayes.",
    keyPoints: [
      "$P(A\\mid B)=\\dfrac{P(A\\cap B)}{P(B)}$ với $P(B)>0$.",
      "Công thức nhân: $P(A\\cap B)=P(B)\\cdot P(A\\mid B)$.",
      "Xác suất toàn phần: $P(A)=P(B)P(A\\mid B)+P(\\bar B)P(A\\mid\\bar B)$.",
      "Bayes: $P(B\\mid A)=\\dfrac{P(B)P(A\\mid B)}{P(A)}$.",
    ],
    formulas: ["$C_n^k=\\dfrac{n!}{k!(n-k)!}$", "$P(\\bar A)=1-P(A)$"],
    examples: [
      {
        problem: "Cho $P(A)=0{,}5$, $P(A\\cap B)=0{,}2$. Tính $P(B\\mid A)$.",
        solution: "$P(B\\mid A)=\\dfrac{0{,}2}{0{,}5}=0{,}4$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "mu-log",
    name: "Hàm số mũ và hàm số logarit",
    order: 6,
    summary: "Luỹ thừa, logarit, hàm số mũ – logarit, phương trình và bất phương trình mũ – logarit, bài toán lãi kép.",
    keyPoints: [
      "$\\log_a b=c\\Leftrightarrow a^c=b$ $(0<a\\ne1,\\ b>0)$.",
      "Với $a>1$: $a^u>a^v\\Leftrightarrow u>v$. Với $0<a<1$: $a^u>a^v\\Leftrightarrow u<v$ (đổi chiều).",
      "Lãi kép: sau $n$ kỳ, $T_n=A(1+r)^n$.",
    ],
    formulas: ["$\\log_{a^k}b=\\dfrac1k\\log_a b$, $\\log_a b^m=m\\log_a b$", "$(a^x)'=a^x\\ln a$, $(\\log_a x)'=\\dfrac{1}{x\\ln a}$"],
    examples: [
      {
        problem: "Giải bất phương trình $2^{x-1}\\ge 8$.",
        solution: "$2^{x-1}\\ge2^3\\Leftrightarrow x-1\\ge3\\Leftrightarrow x\\ge4$. Tập nghiệm $[4;+\\infty)$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "hhkg",
    name: "Hình học không gian: góc, khoảng cách, thể tích",
    order: 7,
    summary: "Quan hệ vuông góc, góc giữa đường thẳng và mặt phẳng, khoảng cách từ điểm đến mặt phẳng, thể tích khối chóp – lăng trụ.",
    keyPoints: [
      "Góc giữa đường thẳng $d$ và mặt phẳng $(P)$ là góc giữa $d$ và hình chiếu của nó trên $(P)$.",
      "Hình chóp có $SA\\perp(ABCD)$, đáy là hình vuông: $BC\\perp(SAB)$, kẻ $AH\\perp SB$ thì $AH\\perp(SBC)$.",
      "Trong tam giác vuông: $\\dfrac{1}{h^2}=\\dfrac1{b^2}+\\dfrac1{c^2}$.",
    ],
    formulas: ["$V_{\\text{chóp}}=\\dfrac13 S_{\\text{đáy}}\\cdot h$", "$V_{\\text{lăng trụ}}=S_{\\text{đáy}}\\cdot h$"],
    examples: [
      {
        problem: "Hình chóp $S.ABCD$ đáy vuông cạnh $a$, $SA\\perp(ABCD)$, $SA=a$. Tính $d(A,(SBC))$.",
        solution: "Kẻ $AH\\perp SB$ thì $AH\\perp(SBC)$. $\\dfrac1{AH^2}=\\dfrac1{a^2}+\\dfrac1{a^2}\\Rightarrow AH=\\dfrac{a\\sqrt2}{2}$.",
      },
    ],
    levels: ALL,
  },
  {
    key: "lg-day-so",
    name: "Lượng giác – Dãy số – Cấp số",
    order: 8,
    summary: "Phương trình lượng giác cơ bản; cấp số cộng, cấp số nhân và bài toán thực tế.",
    keyPoints: [
      "$\\sin x=\\sin\\alpha\\Leftrightarrow x=\\alpha+k2\\pi$ hoặc $x=\\pi-\\alpha+k2\\pi$.",
      "$\\cos x=\\cos\\alpha\\Leftrightarrow x=\\pm\\alpha+k2\\pi$; $\\tan x=\\tan\\alpha\\Leftrightarrow x=\\alpha+k\\pi$.",
      "Cấp số cộng: $u_n=u_1+(n-1)d$; cấp số nhân: $u_n=u_1q^{n-1}$.",
    ],
    formulas: ["$S_n=\\dfrac{n(u_1+u_n)}{2}=\\dfrac{n\\left[2u_1+(n-1)d\\right]}{2}$", "$S_n=u_1\\dfrac{1-q^n}{1-q}\\ (q\\ne1)$"],
    examples: [
      {
        problem: "Cấp số cộng có $u_1=3$, $d=2$. Tính $S_{10}$.",
        solution: "$S_{10}=\\dfrac{10\\,(2\\cdot3+9\\cdot2)}{2}=120$.",
      },
    ],
    levels: ALL,
  },
];
