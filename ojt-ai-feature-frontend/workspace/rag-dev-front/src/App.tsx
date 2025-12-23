import { useState, useMemo } from "react";
import { GameCanvas } from "@components/GameCanvas";
import { Leaderboard } from "@components/Leaderboard";
import { useKeyboard } from "@hooks/useKeyboard";
import { useGameLoop } from "@hooks/useGameLoop";
import { useGameState } from "@hooks/useGameState";
import { join, startGame, restartGame } from "@net/ws";
import "./App.css";

export default function App() {
    const keys = useKeyboard();
    const state = useGameState();
    const [name, setName] = useState("");
    const [hasClickedJoin, setHasClickedJoin] = useState(false);

    useGameLoop(keys);

    const handleJoin = () => {
        if (!name) return;
        join(name);
        setHasClickedJoin(true);
    };

    const handleStart = () => {
        startGame();
    };

    const handleRestart = () => {
        restartGame();
    };

    // 判断玩家是否在当前的活跃坦克列表中
    const isInGame = useMemo(() => {
        return state.tanks.some(t => t.name === name);
    }, [state.tanks, name]);

    // 计算显示的状态文本
    let statusText = "";
    if (hasClickedJoin) {
        if (state.phase === "lobby") {
            statusText = isInGame ? "Ready (Waiting for start)" : "Joined Lobby";
        } else if (state.phase === "playing") {
            statusText = isInGame ? "Playing" : "Spectating (Waiting for next round)";
        } else if (state.phase === "ended") {
            statusText = "Round Over";
        }
    }

    return (
        <div style={{ display: "flex", gap: 18, alignItems: "flex-start" }}>
            <aside className="sidebar">
                <h3>Players ({state.tanks.length})</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "300px", overflowY: "auto" }}>
                    {state.tanks.map(t => (
                        <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ width: 14, height: 14, background: t.color || "#16a34a", borderRadius: 3 }} />
                            <div style={{ fontSize: 13 }}>
                                {t.name || t.id.slice(0, 6)}
                                {t.hp <= 0 && " (DEAD)"}
                            </div>
                        </div>
                    ))}
                </div>

                {!hasClickedJoin ? (
                    <div style={{ marginTop: 12, marginBottom: 20 }}>
                        <input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Your name"
                        />
                        <button onClick={handleJoin} style={{ marginLeft: 8 }}>Join</button>
                    </div>
                ) : (
                    <div style={{ marginTop: 20, padding: 10, background: "rgba(255,255,255,0.05)", borderRadius: 6, textAlign: "center", color: "#60a5fa" }}>
                        <div style={{fontWeight: "bold", marginBottom: 4}}>{statusText}</div>
                        {!isInGame && state.phase === "playing" && (
                            <div style={{fontSize: 12, opacity: 0.8}}>You will join automatically in next round</div>
                        )}
                    </div>
                )}

                {/* Start 按钮: 仅在 Lobby 且人数 >= 2 时显示 */}
                {state.phase === "lobby" && (
                    <button
                        onClick={handleStart}
                        disabled={state.tanks.length < 2}
                        style={{
                            width: "100%",
                            marginTop: 10,
                            background: state.tanks.length < 2 ? "#334155" : "#22c55e",
                            cursor: state.tanks.length < 2 ? "not-allowed" : "pointer"
                        }}
                    >
                        Start Game {state.tanks.length < 2 && "(Need 2+)"}
                    </button>
                )}

                {/* Restart 按钮: 仅在 Ended 状态显示 */}
                {state.phase === "ended" && (
                    <button
                        onClick={handleRestart}
                        style={{
                            width: "100%",
                            marginTop: 10,
                            background: "#f59e0b",
                            cursor: "pointer"
                        }}
                    >
                        Restart Game
                    </button>
                )}
            </aside>

            <div className="card">
                <h1 className="title">
                    Tank War
                    <span style={{ fontSize: 14, marginLeft: 10, opacity: 0.6, textTransform: "uppercase" }}>
                        [{state.phase}]
                    </span>
                </h1>

                <GameCanvas state={state} />

                <div className="tip">Use ←↑→↓ or WASD to move. Space to shoot.</div>
            </div>

            <div style={{ width: 200 }}>
                <Leaderboard data={state.leaderboard} />
            </div>
        </div>
    );
}