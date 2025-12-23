import { pool } from "./mysql";
import type { PlayerStats } from "../game/types";

export async function getPlayerStats(id: string): Promise<PlayerStats | null> {
    const [rows] = await pool.query<any[]>(
        "SELECT * FROM player_stats WHERE id = ?",
        [id]
    );
    return rows[0] ?? null;
}

export async function createPlayerIfNotExists(
    id: string,
    name: string
) {
    await pool.query(
        `
    INSERT INTO player_stats (id, name)
    VALUES (?, ?)
    ON DUPLICATE KEY UPDATE name = VALUES(name)
    `,
        [id, name]
    );
}

export async function addKill(id: string) {
    await pool.query(
        "UPDATE player_stats SET kills = kills + 1 WHERE id = ?",
        [id]
    );
}

export async function addDeath(id: string) {
    await pool.query(
        "UPDATE player_stats SET deaths = deaths + 1 WHERE id = ?",
        [id]
    );
}

export async function getLeaderboard(): Promise<PlayerStats[]> {
    const [rows] = await pool.query<any[]>(
        `
    SELECT id, name, kills, deaths
    FROM player_stats
    ORDER BY kills DESC, deaths ASC
    LIMIT 10
    `
    );
    return rows;
}
