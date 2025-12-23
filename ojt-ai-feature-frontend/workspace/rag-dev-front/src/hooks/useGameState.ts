import { useEffect, useState } from "react";
import { connectWS, disconnectWS } from "@net/ws";
import type { GameState } from "@/types";

const initialState: GameState = {
    phase: "lobby",
    round: 1,
    canJoinMidGame: true, // ← 新增
    tanks: [],
    bullets: [],
    explosions: [],
    obstacles: [],
    leaderboard: []
};


export function useGameState() {
    const [state, setState] = useState<GameState>(initialState);

    useEffect(() => {
        connectWS(setState);

        return () => {
            disconnectWS();
        };
    }, []);

    return state;
}
