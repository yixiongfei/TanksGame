import { v4 as uuid } from "uuid";
import type { GameState, Tank, Bullet, Direction } from "../game/types";

// AI 配置参数
const CONFIG = {
    shootInterval: 25,   // 射击冷却 (帧)，比玩家稍慢一点点，模拟反应
    dangerDistance: 120, // 子弹躲避检测距离
    safeDistance: 150,   // 理想作战距离
    retreatHp: 1         // 血量低于此值时尝试撤退
};

type BotState = {
    id: string;
    moveTimer: number;
    shootTimer: number;
    lastDir: Direction;
    changeDirTimer: number;
    targetId: string | null; // 锁定的目标
};

// 存储所有 Bot 的内部状态
const bots = new Map<string, BotState>();

export function registerBot(id: string) {
    bots.set(id, {
        id,
        moveTimer: 0,
        shootTimer: 0,
        lastDir: "down",
        changeDirTimer: 0,
        targetId: null
    });
}

export function removeBot(id: string) {
    bots.delete(id);
}

function dist(x1: number, y1: number, x2: number, y2: number) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

// 简单的子弹威胁判断
function isBulletDangerous(bot: Tank, bullet: Bullet): boolean {
    const d = dist(bot.x, bot.y, bullet.x, bullet.y);
    if (d > CONFIG.dangerDistance) return false;

    // 检查子弹是否朝向 Bot
    // 简单的轴向判断：如果子弹在水平/垂直轴上靠近，且弹道覆盖了 Bot
    // 这里做个简单的近似：如果距离在缩短，就认为有危险
    const futureDist = dist(bot.x, bot.y, bullet.x + bullet.vx, bullet.y + bullet.vy);
    return futureDist < d;
}

/**
 * AI 主循环
 */
export function updateBot(botTank: Tank, state: GameState): { move?: Direction, shoot?: boolean } {
    const botState = bots.get(botTank.id);
    if (!botState) return {};

    botState.moveTimer++;
    if (botState.shootTimer > 0) botState.shootTimer--;
    botState.changeDirTimer++;

    const result: { move?: Direction, shoot?: boolean } = {};

    // 1. === 躲避逻辑 (最高优先级: 生存) ===
    // 遍历子弹，如果有危险子弹，立刻尝试垂直于弹道移动
    for (const b of state.bullets) {
        if (b.ownerId !== botTank.id && isBulletDangerous(botTank, b)) {
            // 子弹水平飞 -> 尝试上下躲
            if (Math.abs(b.vx) > 0) {
                // 还要判断上下是否有空间/障碍物（这里简化为随机或反向）
                // 稍微智能一点：往开阔的地方躲
                result.move = botTank.y > 200 ? "up" : "down";
            } else {
                // 子弹垂直飞 -> 尝试左右躲
                result.move = botTank.x > 300 ? "left" : "right";
            }
            botState.lastDir = result.move;
            return result; // 命要紧，先躲避，不攻击
        }
    }

    // 2. === 寻找与锁定目标 ===
    let target: Tank | null = null;

    // 优先攻击之前的目标，除非目标已死或太远
    if (botState.targetId) {
        const t = state.tanks.find(t => t.id === botState.targetId);
        if (t && t.hp > 0) {
            target = t;
        } else {
            botState.targetId = null; // 目标丢失
        }
    }

    // 如果没有目标，找最近的一个
    if (!target) {
        let minDist = Infinity;
        for (const t of state.tanks) {
            if (t.id !== botTank.id && t.hp > 0) {
                const d = dist(botTank.x, botTank.y, t.x, t.y);
                if (d < minDist) {
                    minDist = d;
                    target = t;
                }
            }
        }
        if (target) botState.targetId = target.id;
    }

    // 3. === 战斗逻辑 ===
    if (target) {
        const dx = target.x - botTank.x;
        const dy = target.y - botTank.y;
        const distance = Math.sqrt(dx*dx + dy*dy);

        // 策略：如果血量健康，尝试对齐射击；如果血量低，尝试风筝
        const aggressive = botTank.hp > CONFIG.retreatHp;

        // 对齐轴线阈值
        const alignThreshold = 25;

        // 尝试射击
        if (botState.shootTimer === 0) {
            // 如果在同一列
            if (Math.abs(dx) < alignThreshold) {
                result.move = dy > 0 ? "down" : "up"; // 面向敌人
                result.shoot = true;
                botState.shootTimer = CONFIG.shootInterval;
            }
            // 如果在同一行
            else if (Math.abs(dy) < alignThreshold) {
                result.move = dx > 0 ? "right" : "left"; // 面向敌人
                result.shoot = true;
                botState.shootTimer = CONFIG.shootInterval;
            }
        }

        // 如果没有射击（正在冷却，或者没对齐），则进行移动
        if (!result.shoot) {
            // 如果还没对齐，优先去对齐较短的轴，以便尽快形成射击机会
            if (Math.abs(dx) < Math.abs(dy)) {
                // 垂直距离大，水平距离小 -> 尝试水平移动来对齐垂直轴
                // 如果需要靠近
                if (distance > CONFIG.safeDistance && aggressive) {
                    // 既然水平很近了，不如直接调整水平对齐，或者垂直靠近
                    // 这里选择：如果还没完全对齐水平，就微调水平
                    if (Math.abs(dx) > 5) result.move = dx > 0 ? "right" : "left";
                    else result.move = dy > 0 ? "down" : "up"; // 已经对齐，垂直追击
                } else {
                    // 保持距离或水平游走
                    if (Math.abs(dx) > 5) result.move = dx > 0 ? "right" : "left";
                    else if (Math.random() < 0.05) result.move = Math.random() > 0.5 ? "left" : "right"; // 随机晃动
                }
            } else {
                // 水平距离大，垂直距离小 -> 尝试垂直移动来对齐水平轴
                if (Math.abs(dy) > 5) result.move = dy > 0 ? "down" : "up";
                else if (distance > CONFIG.safeDistance && aggressive) {
                    result.move = dx > 0 ? "right" : "left"; // 已经对齐，水平追击
                }
            }
        }
    }
    else {
        // 无目标，随机巡逻
        if (botState.changeDirTimer > 30) {
            const dirs: Direction[] = ["up", "down", "left", "right"];
            botState.lastDir = dirs[Math.floor(Math.random() * 4)];
            botState.changeDirTimer = 0;
        }
        result.move = botState.lastDir;
    }

    botState.lastDir = result.move || botState.lastDir;
    return result;
}