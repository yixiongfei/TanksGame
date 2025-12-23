import http from "http";
import { startWS } from "./net/ws";

const server = http.createServer((_, res) => {
    res.writeHead(200);
    res.end("Tank server running");
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

server.listen(PORT, HOST, () => {
    console.log(`HTTP+WS listening on ${HOST}:${PORT}`);
});
startWS(server);

// =====================
// graceful shutdown
// =====================
function shutdown(signal?: string) {
    console.log("shutdown", signal);

    server.close(() => {
        console.log("http server closed");
        process.exit(0);
    });

    // 兜底，防止 ws 或 ts-node-dev 卡死
    setTimeout(() => {
        console.error("force exit");
        process.exit(1);
    }, 2000);
}

process.on("SIGINT", shutdown);    // Ctrl + C
process.on("SIGTERM", shutdown);   // kill
process.on("SIGUSR2", shutdown);   // ts-node-dev restart

process.on("uncaughtException", err => {
    console.error(err);
    process.exit(1);
});

process.on("unhandledRejection", err => {
    console.error(err);
    process.exit(1);
});
