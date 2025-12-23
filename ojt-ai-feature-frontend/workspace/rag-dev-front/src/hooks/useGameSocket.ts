import { useEffect, useState } from "react";
import { GameState } from "../types";
import { connectWS } from "../net/ws";
import { initialState } from "../state/gameState";

export function useGameSocket() {
    const [state, setState] = useState<GameState>(initialState);

    useEffect(() => {
        connectWS(setState);
    }, []);

    return state;
}
