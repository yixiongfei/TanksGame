import { GameState } from "../types";

export const initialState: GameState = {
    phase: "lobby",
    round: 1,

    tanks: [],
    bullets: [],
    explosions: [],
    obstacles: [],

    leaderboard: [],

    canJoinMidGame: true,
};
