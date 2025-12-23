import type { GameState } from "./types";

//全部初始化
export const state: GameState = {
    phase: "lobby",
    round: 1,
    tanks: [],
    bullets: [],
    explosions: [],
    obstacles: [],
    leaderboard: []
};
