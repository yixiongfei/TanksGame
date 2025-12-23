import { WebSocketServer, WebSocket, RawData } from "ws";
import { v4 as uuid } from "uuid";
import http from "http";
import { processCollisions, handleTankCrash } from "../game/collision";
import { registerBot, updateBot } from "../ai/bot";
import type { GameState, Tank, Direction } from "../game/types";

// === 地图尺寸配置 ===
const MAP_WIDTH = 800;
const MAP_HEIGHT = 600;
const TANK_SIZE = 20;

function stringToColor(s: string) {
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
        hash = s.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    return `hsl(${h} 70% 50%)`;
}

function clamp(v: number, a: number, b: number) {
    return Math.max(a, Math.min(b, v));
}

function isRectOverlap(x1: number, y1: number, w1: number, h1: number, x2: number, y2: number, w2: number, h2: number) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

type CollisionResult = { type: "none" } | { type: "obstacle" } | { type: "tank"; target: Tank };

function detectCollision(id: string, newX: number, newY: number, state: GameState): CollisionResult {
    for (const o of state.obstacles || []) {
        if (o.hp <= 0) continue;
        if (isRectOverlap(newX, newY, TANK_SIZE, TANK_SIZE, o.x, o.y, o.w, o.h)) return { type: "obstacle" };
    }
    for (const t of state.tanks) {
        if (t.id === id) continue;
        if (t.hp <= 0) continue;
        if (isRectOverlap(newX, newY, TANK_SIZE, TANK_SIZE, t.x, t.y, TANK_SIZE, TANK_SIZE)) return { type: "tank", target: t };
    }
    return { type: "none" };
}

const state: GameState = {
    phase: "lobby",
    round: 1,
    tanks: [],
    bullets: [],
    explosions: [],
    obstacles: [
        // === 800x600 地图障碍物设计 ===

        // 中心十字堡垒
        { id: uuid(), x: 380, y: 250, w: 40, h: 100, hp: 300 },
        { id: uuid(), x: 300, y: 280, w: 200, h: 40, hp: 300 },

        // 左上角区域
        { id: uuid(), x: 100, y: 100, w: 20, h: 120, hp: 200 },
        { id: uuid(), x: 100, y: 100, w: 100, h: 20, hp: 200 },
        { id: uuid(), x: 180, y: 180, w: 40, h: 40, hp: 150 },

        // 右上角区域
        { id: uuid(), x: 680, y: 100, w: 20, h: 120, hp: 200 },
        { id: uuid(), x: 600, y: 100, w: 100, h: 20, hp: 200 },
        { id: uuid(), x: 580, y: 180, w: 40, h: 40, hp: 150 },

        // 左下角区域
        { id: uuid(), x: 100, y: 400, w: 20, h: 120, hp: 200 },
        { id: uuid(), x: 100, y: 500, w: 100, h: 20, hp: 200 },
        { id: uuid(), x: 180, y: 380, w: 40, h: 40, hp: 150 },

        // 右下角区域
        { id: uuid(), x: 680, y: 400, w: 20, h: 120, hp: 200 },
        { id: uuid(), x: 600, y: 500, w: 100, h: 20, hp: 200 },
        { id: uuid(), x: 580, y: 380, w: 40, h: 40, hp: 150 },

        // 边缘掩体
        { id: uuid(), x: 350, y: 50, w: 100, h: 20, hp: 150 }, // 上
        { id: uuid(), x: 350, y: 530, w: 100, h: 20, hp: 150 }, // 下
        { id: uuid(), x: 50, y: 250, w: 20, h: 100, hp: 150 }, // 左
        { id: uuid(), x: 730, y: 250, w: 20, h: 100, hp: 150 }, // 右

        // === 新增：反弹墙 (Reflect Walls) ===
        // 放在空旷区域或关键路口
        { id: uuid(), x: 250, y: 450, w: 100, h: 20, hp: 9999, reflect: true }, // 下方横条
        { id: uuid(), x: 450, y: 50, w: 100, h: 20, hp: 9999, reflect: true },  // 上方横条

        { id: uuid(), x: 100, y: 250, w: 20, h: 100, hp: 9999, reflect: true }, // 左侧竖条
        { id: uuid(), x: 680, y: 250, w: 20, h: 100, hp: 9999, reflect: true }, // 右侧竖条

    ],
    leaderboard: []
};

let isEnding = false;
const waitingQueue = new Map<string, string>();
const clients = new Map<WebSocket, string>();
const humanTanks = () => state.tanks.filter(t => !t.isBot);

function spawnTank(id: string, name: string, isBot = false): Tank {
    return {
        id,
        // 在新地图范围内随机
        x: Math.random() * (MAP_WIDTH - TANK_SIZE),
        y: Math.random() * (MAP_HEIGHT - TANK_SIZE),
        dir: "right",
        hp: 3,
        name,
        color: stringToColor(name),
        isBot
    };
}

function spawnTankSafe(id: string, name: string, state: GameState, isBot = false): Tank {
    let t = spawnTank(id, name, isBot);
    for (let i = 0; i < 30; i++) { // 地图大了，尝试次数稍多点
        if (detectCollision(id, t.x, t.y, state).type === "none") break;
        t.x = Math.random() * (MAP_WIDTH - TANK_SIZE);
        t.y = Math.random() * (MAP_HEIGHT - TANK_SIZE);
    }
    if (isBot) {
        registerBot(id);
    }
    return t;
}

function startRound() {
    state.phase = "playing";
    isEnding = false;
    state.bullets = [];
    state.explosions = [];
    state.obstacles.forEach(o => {
        if (!o.reflect) o.hp = 200;
    });

    waitingQueue.forEach((name, id) => {
        if (!state.tanks.find(t => t.id === id)) {
            state.tanks.push(spawnTank(id, name));
        }
    });
    waitingQueue.clear();

    state.tanks.forEach(t => {
        t.hp = 3;
        const isBot = !!t.isBot;
        const newPos = spawnTankSafe(t.id, t.name, state, isBot);
        t.x = newPos.x;
        t.y = newPos.y;
    });
}

function resetToLobby() {
    state.phase = "lobby";
    isEnding = false;
    state.tanks.forEach(t => { if (t.hp <= 0) t.hp = 3; });
    waitingQueue.forEach((name, id) => {
        if (!state.tanks.find(t => t.id === id)) {
            const tank = spawnTankSafe(id, name, state);
            state.tanks.push(tank);
        }
    });
    waitingQueue.clear();
}

const INVALID = ["DEAD", "ALIVE", "BOT"];

function sanitizeName(input: string) {
    const raw = input.trim();

    // 1. 如果用户直接输入保留词，强制改名
    if (INVALID.includes(raw.toUpperCase())) {
        return "Player";
    }

    // 2. 去掉括号内容
    let name = raw.replace(/\(.*?\)/g, "");

    // 3. 移除保留词（大小写不敏感）
    INVALID.forEach(k => {
        const reg = new RegExp(k, "gi");
        name = name.replace(reg, "");
    });

    name = name.trim();

    // 4. 长度限制
    if (name.length > 16) {
        name = name.slice(0, 16);
    }

    // 5. 兜底
    return name || "Player";
}


export function startWS(server: http.Server) {
    const wss = new WebSocketServer({ server });

    const botId = uuid();
    state.tanks.push(spawnTankSafe(botId, "老鲁", state, true));
    console.log("Bot-AI spawned.");

    wss.on("connection", (ws) => {
        const id = uuid();
        clients.set(ws, id);

        ws.send(JSON.stringify(state));

        ws.on("message", (data: RawData) => {
            const msg = JSON.parse(data.toString());
            let tank = state.tanks.find(t => t.id === id);

            if (msg.type === "join") {
                const name = sanitizeName(String(msg.name || "Player"));
                if (state.phase === "playing") {
                    if (!tank && !waitingQueue.has(id)) {
                        waitingQueue.set(id, name);
                    }
                } else {
                    if (!tank) {
                        state.tanks.push(spawnTankSafe(id, name, state, false));
                    } else {
                        tank.name = name;
                        tank.color = stringToColor(name);
                        tank.hp = 3;
                    }
                    waitingQueue.delete(id);
                }
                return;
            }

            if (msg.type === "start_game") {
                if (state.phase === "lobby" && state.tanks.length >= 2) startRound();
                return;
            }

            if (msg.type === "restart_game") {
                if (state.phase === "ended") {
                    resetToLobby();
                    startRound();
                }
                return;
            }

            if (!tank || tank.hp <= 0) return;
            if (tank.isBot) return;

            switch (msg.type) {
                case "move":
                    if (state.phase === "playing" && !state.tanks.find(t => t.id === id)) return;
                    const speed = 2;
                    const dir = msg.dir as Direction;
                    tank.dir = dir;
                    let nx = tank.x, ny = tank.y;
                    if (dir === "up") ny -= speed;
                    if (dir === "down") ny += speed;
                    if (dir === "left") nx -= speed;
                    if (dir === "right") nx += speed;

                    // 使用新地图尺寸限制
                    nx = clamp(nx, 0, MAP_WIDTH - TANK_SIZE);
                    ny = clamp(ny, 0, MAP_HEIGHT - TANK_SIZE);

                    const col = detectCollision(tank.id, nx, ny, state);
                    if (col.type === "none") {
                        tank.x = nx; tank.y = ny;
                    } else if (col.type === "tank") {
                        handleTankCrash(tank, col.target, state);
                    }
                    break;
                case "shoot":
                    const alive = state.tanks.filter(t => t.hp > 0).length;
                    if (state.tanks.length >= 2 && alive <= 1) return;
                    const spd = 15;
                    let vx = 0, vy = 0;
                    if (tank.dir === "up") vy = -spd;
                    if (tank.dir === "down") vy = spd;
                    if (tank.dir === "left") vx = -spd;
                    if (tank.dir === "right") vx = spd;
                    state.bullets.push({ id: uuid(), x: tank.x + 10, y: tank.y + 10, vx, vy, ownerId: tank.id });
                    break;
            }
        });

        ws.on("close", () => {
            clients.delete(ws);
            waitingQueue.delete(id);
            state.tanks = state.tanks.filter(t => t.id !== id);
        });
    });

    setInterval(() => {
        const payload = JSON.stringify(state);
        for (const c of wss.clients) {
            if (c.readyState === WebSocket.OPEN) c.send(payload);
        }

        if (humanTanks().length === 0 && state.phase !== "lobby") {
            state.phase = "lobby";
            state.bullets = [];
            state.explosions = [];
            isEnding = false;
            return;
        }

        if (state.phase === "playing") {
            state.tanks.forEach(tank => {
                if (tank.isBot && tank.hp > 0) {
                    const action = updateBot(tank, state);
                    if (action.move) {
                        const speed = 2;
                        tank.dir = action.move;
                        let nx = tank.x, ny = tank.y;
                        if (tank.dir === "up") ny -= speed;
                        if (tank.dir === "down") ny += speed;
                        if (tank.dir === "left") nx -= speed;
                        if (tank.dir === "right") nx += speed;

                        nx = clamp(nx, 0, MAP_WIDTH - TANK_SIZE);
                        ny = clamp(ny, 0, MAP_HEIGHT - TANK_SIZE);

                        const col = detectCollision(tank.id, nx, ny, state);
                        if (col.type === "none") {
                            tank.x = nx; tank.y = ny;
                        } else if (col.type === "tank") {
                            handleTankCrash(tank, col.target, state);
                        }
                    }
                    if (action.shoot) {
                        const spd = 15;
                        let vx = 0, vy = 0;
                        if (tank.dir === "up") vy = -spd;
                        if (tank.dir === "down") vy = spd;
                        if (tank.dir === "left") vx = -spd;
                        if (tank.dir === "right") vx = spd;
                        state.bullets.push({ id: uuid(), x: tank.x + 10, y: tank.y + 10, vx, vy, ownerId: tank.id });
                    }
                }
            });

            for (const b of state.bullets) { b.x += b.vx; b.y += b.vy; }

            // 使用新地图尺寸移除子弹
            state.bullets = state.bullets.filter(b => b.x >= -20 && b.x <= MAP_WIDTH + 20 && b.y >= -20 && b.y <= MAP_HEIGHT + 20);

            processCollisions(state);
            const aliveCount = state.tanks.filter(t => t.hp > 0).length;
            if (state.tanks.length >= 2 && aliveCount <= 1) {
                if (state.bullets.length === 0 && state.explosions.length === 0) {
                    if (!isEnding) {
                        isEnding = true;
                        setTimeout(() => {
                            if (state.phase === "playing") state.phase = "ended";
                            isEnding = false;
                        }, 1000);
                    }
                }
            }
        }
        for (const e of state.explosions) e.ttl--;
        state.explosions = state.explosions.filter(e => e.ttl > 0);
    }, 50);

    server.on("close", () => {
        wss.close();
    });
}