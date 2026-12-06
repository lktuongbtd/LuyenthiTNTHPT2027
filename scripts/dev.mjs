// Chạy đồng thời máy chủ API dev (cổng 8787) và web Next.js (cổng 3000)
import { spawn } from "child_process";

const api = spawn(process.execPath, ["node_modules/tsx/dist/cli.mjs", "server-dev/server.ts"], { stdio: "inherit", env: { ...process.env } });
const web = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev"], { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787" } });
const stop = () => {
  api.kill();
  web.kill();
  process.exit();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
api.on("exit", stop);
web.on("exit", stop);
