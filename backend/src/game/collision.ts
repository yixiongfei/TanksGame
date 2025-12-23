import { v4 as uuid } from "uuid";
import type { GameState, Tank } from "./types";

// 记录两辆坦克之间的撞击冷却时间
const crashCooldowns = new Map<string, number>();

/**
 * 获取或初始化玩家统计数据
 */
function getOrInitStats(id: string, name: string | undefined, state: GameState) {
    if (!state.leaderboard) state.leaderboard = [];

    let stats = state.leaderboard.find(s => s.id === id);
    if (!stats) {
        stats = {
            id,
            name: name || "Unknown",
            kills: 0,
            deaths: 0
        };
        state.leaderboard.push(stats);
    }

    if (name && name !== "Player" && name !== "Unknown") {
        stats.name = name;
    }

    return stats;
}

function recordDeath(victim: Tank, state: GameState) {
    const stats = getOrInitStats(victim.id, victim.name, state);
    stats.deaths += 1;
}

function recordKill(shooterId: string, state: GameState) {
    // 如果是环境伤害（比如反弹墙导致自己被打死），shooterId 可能为空或特殊值，此时不记录击杀
    if (!shooterId || shooterId === "environment") return;

    const shooterTank = state.tanks.find(t => t.id === shooterId);
    const name = shooterTank?.name;
    const stats = getOrInitStats(shooterId, name, state);
    stats.kills += 1;
}

/**
 * 处理坦克之间的主动撞击
 */
export function handleTankCrash(t1: Tank, t2: Tank, state: GameState) {
    const now = Date.now();
    const key = t1.id < t2.id ? `${t1.id}:${t2.id}` : `${t2.id}:${t1.id}`;
    const lastTime = crashCooldowns.get(key) || 0;

    if (now - lastTime < 1000) return;

    crashCooldowns.set(key, now);
    console.log(`Crash: ${t1.name} bumped into ${t2.name}`);

    t1.hp -= 1;
    t2.hp -= 1;

    if (t1.hp <= 0) {
        state.explosions.push({ id: uuid(), x: t1.x + 10, y: t1.y + 10, ttl: 12 });
        recordDeath(t1, state);
    }
    if (t2.hp <= 0) {
        state.explosions.push({ id: uuid(), x: t2.x + 10, y: t2.y + 10, ttl: 12 });
        recordDeath(t2, state);
    }
}

/**
 * 主循环碰撞检测
 */
export function processCollisions(state: GameState) {
    const bulletsToRemove = new Set<string>();

    for (const b of state.bullets) {
        let hit = false;

        // 1. 子弹打障碍物
        for (const o of state.obstacles || []) {
            if (o.hp <= 0) continue;

            if (b.x >= o.x && b.x <= o.x + o.w && b.y >= o.y && b.y <= o.y + o.h) {
                // === 反弹逻辑 ===
                if (o.reflect) {
                    b.bounced = true; // 标记子弹已反弹

                    // 回退一步，防止卡墙
                    b.x -= b.vx;
                    b.y -= b.vy;

                    // 判断撞击面并反转速度
                    const prevX = b.x;
                    const prevY = b.y;
                    const inYRange = prevY >= o.y && prevY <= o.y + o.h;
                    const inXRange = prevX >= o.x && prevX <= o.x + o.w;

                    if (inYRange) b.vx = -b.vx;
                    else if (inXRange) b.vy = -b.vy;
                    else {
                        b.vx = -b.vx;
                        b.vy = -b.vy;
                    }

                    // 只有反弹墙不销毁子弹，继续飞行
                    // 这里不设置 hit=true
                    break;
                } else {
                    // 普通墙
                    o.hp -= 1;
                    hit = true;
                    if (o.hp <= 0) {
                        state.explosions.push({ id: uuid(), x: o.x + o.w / 2, y: o.y + o.h / 2, ttl: 8 });
                    }
                    break;
                }
            }
        }
        if (hit) {
            bulletsToRemove.add(b.id);
            continue;
        }

        // 2. 子弹打坦克
        for (const t of state.tanks) {
            // === 核心逻辑：如果是反弹过的子弹，可以打自己；否则不能打自己 ===
            if (b.ownerId === t.id && !b.bounced) continue;

            // 防止鞭尸
            if (t.hp <= 0) continue;

            if (b.x >= t.x && b.x <= t.x + 20 && b.y >= t.y && b.y <= t.y + 20) {
                t.hp -= 1;
                hit = true;

                if (t.hp <= 0) {
                    state.explosions.push({ id: uuid(), x: t.x + 10, y: t.y + 10, ttl: 12 });

                    // 如果是自己打死自己（反弹死），通常不算击杀，只算死亡
                    // 如果是别人打死，记录击杀
                    if (b.ownerId !== t.id) {
                        recordKill(b.ownerId, state);
                    }
                    recordDeath(t, state);
                }
                break;
            }
        }
        if (hit) {
            bulletsToRemove.add(b.id);
        }
    }

    if (bulletsToRemove.size > 0) {
        state.bullets = state.bullets.filter(b => !bulletsToRemove.has(b.id));
    }

    if (state.obstacles) {
        state.obstacles = state.obstacles.filter(o => o.hp > 0);
    }
}