import type { PlayerStats } from "@/types";

function cleanName(name: string) {
    return name.replace(/\(.*?\)/g, "").trim();
}

function LeaderboardRow({ stat }: { stat: PlayerStats}) {
    const name = cleanName(stat.name);
    const shortName = name.length > 10 ? name.slice(0, 10) + "..." : name;

    return (
        <tr>
            <td style={{ textAlign: "left" }}>
                {shortName}
            </td>
            <td style={{ textAlign: "center", color: "#4ade80" }}>{stat.kills}</td>
            <td style={{ textAlign: "center", color: "#f87171" }}>{stat.deaths}</td>
        </tr>
    );
}

export function Leaderboard({ data }: { data: PlayerStats[] }) {
    const stats = data || [];

    // 筛选：名字不是 Player，且击杀数 >= 1
    const visibleStats = stats
        .filter(s => s.name !== "Player" && s.kills >= 1)
        .sort((a, b) => {
            if (b.kills !== a.kills) return b.kills - a.kills;
            return a.deaths - b.deaths;
        });

    return (
        <div className="leaderboard" style={{ marginTop: 0 }}>
            <h3>积分榜</h3>
            <table>
                <thead>
                <tr>
                    <th style={{ textAlign: "left" }}>玩家</th>
                    <th>击杀</th>
                    <th>死亡</th>
                </tr>
                </thead>
                <tbody>
                {visibleStats.length === 0 && (
                    <tr>
                        <td colSpan={3} style={{ textAlign: "center", opacity: 0.5, padding: "10px 0" }}>
                            暂无战绩
                        </td>
                    </tr>
                )}
                {visibleStats.map((stat) => (
                    <LeaderboardRow key={stat.id} stat={stat} />
                ))}
                </tbody>
            </table>
        </div>
    );
}