import Link from "next/link";
export default function NotFound() {
  return (
    <div className="card mx-auto my-16 max-w-md p-8 text-center">
      <div className="text-5xl">🧭</div>
      <h1 className="mt-3 text-xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-1 text-sm text-slate-500">Đường dẫn không tồn tại hoặc đã bị thay đổi.</p>
      <Link href="/" className="btn-primary mt-5">
        Về trang chủ
      </Link>
    </div>
  );
}
