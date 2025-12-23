// src/types/index.ts

// =====================
// 基础方向
// =====================
export type Direction = "up" | "down" | "left" | "right";

// =====================
// 坦克
// =====================
export type Tank = {
    id: string;
    x: number;
    y: number;
    dir: Direction;
    hp: number;
    name?: string;
    color?: string;
};

// =====================
// 子弹
// =====================
export type Bullet = {
    id: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
    ownerId: string;
    trail: { x: number; y: number }[];
};

// =====================
// 爆炸效果
// =====================
export type Explosion = {
    id: string;
    x: number;
    y: number;
    ttl: number;
};

// =====================
// 障碍物
// =====================
export type Obstacle = {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    hp: number;
    destructible?: boolean;
    reflect?: boolean; // <--- 同步后端类型
};

// =====================
// 玩家积分统计
// =====================
export type PlayerStats = {
    id: string;
    name: string;
    kills: number;
    deaths: number;
};

// =====================
// 游戏阶段
// =====================
export type GamePhase =
    | "lobby"    // 等待玩家
    | "playing"  // 回合中
    | "ended";   // 回合结束

// =====================
// 全局游戏状态
// =====================
export type GameState = {
    phase: GamePhase;
    round: number;

    tanks: Tank[];
    bullets: Bullet[];
    explosions: Explosion[];
    obstacles: Obstacle[];

    leaderboard: PlayerStats[];

    // 回合制控制
    canJoinMidGame: boolean; // 是否允许死亡后再加入
};
