import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
    plugins: [react()],
    server: {
        host: "0.0.0.0", // 关键。监听所有网卡
        port: 5173,      // 默认端口。可改
        strictPort: true
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "src"),
            "@net": path.resolve(__dirname, "src/net"),
            "@types": path.resolve(__dirname, "src/types"),
            "@hooks": path.resolve(__dirname, "src/hooks"),
            "@components": path.resolve(__dirname, "src/components"),
            "@state": path.resolve(__dirname, "src/state"),
            "@styles": path.resolve(__dirname, "src/styles")
        }
    }
});
