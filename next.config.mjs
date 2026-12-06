/** @type {import('next').NextConfig} */
// Xuất web tĩnh (thư mục out/) để đăng lên GitHub Pages.
// NEXT_PUBLIC_BASE_PATH: đường dẫn con, ví dụ "/luyen-toan" khi web ở https://<tên>.github.io/luyen-toan/
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const nextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
