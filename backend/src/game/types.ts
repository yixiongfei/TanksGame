// =====================
// 基础方向
// =====================
export type Direction = "up" | "down" | "left" | "right";

// =====================
// 坦克（一条命）
// =====================
export type Tank = {
    id: string;        // 对应玩家 / WebSocket id
    x: number;
    y: number;
    dir: Direction;
    hp: number;        // 生命值，<=0 即死亡
    name: string;      // 显示名
    color: string;     // 前端区分用
    isBot?: boolean;   // 是否为 AI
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
    ownerId: string;   // 发射者 tank / player id
    bounced?: boolean; // <--- 必须确保这一行存在并保存
};

// =====================
// 爆炸特效
// =====================
export type Explosion = {
    id: string;
    x: number;
    y: number;
    ttl: number;       // 存活帧数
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
    hp: number;        // 可破坏
    reflect?: boolean; // <--- 必须确保这一行存在并保存
};

// =====================
// 积分榜（永久）
// =====================
export type PlayerStats = {
    id: string;        // 玩家 id
    name: string;
    kills: number;
    deaths: number;
};

// =====================
// 游戏阶段
// =====================
export type GamePhase = "lobby" | "playing" | "ended";

// =====================
// 全局游戏状态
// =====================
export type GameState = {
    phase: GamePhase;        // 当前阶段
    round: number;           // 回合数

    tanks: Tank[];           // 当前存活坦克
    bullets: Bullet[];       // 子弹
    explosions: Explosion[]; // 特效
    obstacles: Obstacle[];   // 障碍物

    leaderboard: PlayerStats[]; // 积分榜
};