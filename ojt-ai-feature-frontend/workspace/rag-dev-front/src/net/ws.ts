import type { GameState } from "@/types";

let socket: WebSocket | null = null;
let isConnecting = false;
let isOpen = false;

const WS_URL = `ws://${location.hostname}:3000`;

/** 未连接时的发送队列 */
const sendQueue: string[] = [];

/** 心跳定时器 */
let heartbeatTimer: number | null = null;

export function connectWS(onMessage: (state: GameState) => void) {
    if (socket || isConnecting) return;

    isConnecting = true;
    const ws = new WebSocket(WS_URL);
    socket = ws;

    ws.onopen = () => {
        // 如果这个 ws 已经不是当前 socket，直接丢弃
        if (socket !== ws) return;

        isConnecting = false;
        isOpen = true;
        console.log("WS connected");

        // flush 队列（用 ws）
        sendQueue.forEach(msg => ws.send(msg));
        sendQueue.length = 0;

        // 心跳 / tick
        heartbeatTimer = window.setInterval(() => {
            send({ type: "tick" });
        }, 50);
    };

    ws.onmessage = ev => {
        onMessage(JSON.parse(ev.data));
    };

    ws.onclose = () => {
        if (socket === ws) {
            cleanup();
        }
    };

    ws.onerror = () => {
        if (socket === ws) {
            cleanup();
        }
    };
}

export function send(data: unknown) {
    const msg = JSON.stringify(data);

    if (!socket || !isOpen) {
        sendQueue.push(msg);
        return;
    }

    socket.send(msg);
}

export function join(name: string) {
    send({ type: "join", name });
}

// === 开始游戏接口 ===
export function startGame() {
    send({ type: "start_game" });
}

// === 重新开始接口 ===
export function restartGame() {
    send({ type: "restart_game" });
}

let isClosing = false;

export function disconnectWS() {
    if (!socket || isClosing) return;

    const ws = socket;
    isClosing = true;
    socket = null;

    if (ws.readyState === WebSocket.OPEN) {
        ws.close();
    }

    cleanup();
    isClosing = false;
}


function cleanup() {
    if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    }

    socket = null;
    isOpen = false;
    isConnecting = false;
}