import { useEffect, useRef } from "react";
import type { GameState } from "@/types";

export function GameCanvas({ state }: { state: GameState }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const ctx = canvasRef.current?.getContext("2d");
        if (!ctx) return;

        // 1. 绘制背景 (更新为 800x600)
        ctx.fillStyle = "#071029";
        ctx.fillRect(0, 0, 800, 600);

        // 2. 绘制障碍物
        (state.obstacles || []).forEach(o => {
            if (o.hp <= 0) return;

            // === 区分普通墙和反弹墙 ===
            if (o.reflect) {
                // 反弹墙：霓虹蓝/青色
                ctx.fillStyle = "#06b6d4";
                ctx.fillRect(o.x, o.y, o.w, o.h);

                // 发光效果
                ctx.shadowColor = "#22d3ee";
                ctx.shadowBlur = 10;
                ctx.strokeStyle = "#cffafe";
                ctx.lineWidth = 2;
                ctx.strokeRect(o.x, o.y, o.w, o.h);
                ctx.shadowBlur = 0; // 重置
            } else {
                // 普通墙：灰色金属
                ctx.fillStyle = "#4b5563";
                ctx.fillRect(o.x, o.y, o.w, o.h);
                ctx.strokeStyle = "#6b7280";
                ctx.lineWidth = 2;
                ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

                ctx.fillStyle = "#1f2937";
                ctx.fillRect(o.x + 2, o.y + 2, 2, 2);
                ctx.fillRect(o.x + o.w - 4, o.y + 2, 2, 2);
                ctx.fillRect(o.x + 2, o.y + o.h - 4, 2, 2);
                ctx.fillRect(o.x + o.w - 4, o.y + o.h - 4, 2, 2);
            }
        });

        // 3. 绘制坦克
        state.tanks.forEach(t => {
            if (t.hp <= 0) return;

            const size = 20;
            const x = t.x;
            const y = t.y;
            const center = size / 2;
            const color = t.color || "#16a34a";

            ctx.save();
            ctx.translate(x + center, y + center);

            let angle = 0;
            if (t.dir === "up") angle = 0;
            if (t.dir === "right") angle = Math.PI / 2;
            if (t.dir === "down") angle = Math.PI;
            if (t.dir === "left") angle = -Math.PI / 2;
            ctx.rotate(angle);

            ctx.fillStyle = "#1f2937";
            ctx.fillRect(-10, -10, 4, 20);
            ctx.fillRect(6, -10, 4, 20);

            ctx.fillStyle = color;
            ctx.fillRect(-7, -9, 14, 18);

            ctx.fillStyle = adjustColorBrightness(color, -20);
            ctx.fillRect(-5, -3, 10, 10);

            ctx.fillStyle = "#374151";
            ctx.fillRect(-2, -12, 4, 10);

            ctx.fillStyle = "#111";
            ctx.fillRect(-2, -14, 4, 2);

            ctx.restore();
        });

        // 4. 绘制子弹
        const ACC = 1.04;
        const MAX_TRAIL = 6;

        state.bullets.forEach(b => {
            if (!b.trail) b.trail = [];
            b.vx *= ACC;
            b.vy *= ACC;

            b.x += b.vx;
            b.y += b.vy;

            b.trail.unshift({ x: b.x, y: b.y });
            if (b.trail.length > MAX_TRAIL) b.trail.length = MAX_TRAIL;
        });

        // 尾迹
        state.bullets.forEach(b => {
            const len = b.trail.length;

            for (let i = 0; i < len; i++) {
                const t = b.trail[i];
                const alpha = (len - i) / len; // 越近越亮

                ctx.fillStyle = `rgba(250,204,21,${alpha * 0.3})`;
                ctx.beginPath();
                ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // 子弹本体单独画，保证最亮
        ctx.fillStyle = "#facc15";
        ctx.beginPath();

        state.bullets.forEach(b => {
            ctx.moveTo(b.x + 3, b.y);
            ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        });

        ctx.fill();


        // 5. 绘制爆炸
        (state.explosions || []).forEach(e => {
            const safeTTL = Math.max(0, e.ttl);
            const alpha = Math.max(0, safeTTL / 10);
            const radius = Math.max(1, (12 - safeTTL) * 3 + 5);

            try {
                const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, radius);
                grad.addColorStop(0, `rgba(255,200,60,${alpha})`);
                grad.addColorStop(0.6, `rgba(255,80,20,${alpha * 0.8})`);
                grad.addColorStop(1, `rgba(0,0,0,0)`);

                ctx.beginPath();
                ctx.fillStyle = grad as unknown as string;
                ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
                ctx.fill();
            } catch (err) {
                console.error(err);
            }
        });
    }, [state]);

    // 更新 Canvas 尺寸
    return <canvas className="canvas" ref={canvasRef} width={800} height={600} />;
}

function adjustColorBrightness(hex: string, percent: number) {
    if (!/^#[0-9A-F]{6}$/i.test(hex)) return hex;
    let r = parseInt(hex.substring(1, 3), 16);
    let g = parseInt(hex.substring(3, 5), 16);
    let b = parseInt(hex.substring(5, 7), 16);
    r = Math.min(255, Math.max(0, r + (r * percent) / 100));
    g = Math.min(255, Math.max(0, g + (g * percent) / 100));
    b = Math.min(255, Math.max(0, b + (b * percent) / 100));
    const rr = (Math.round(r).toString(16)).padStart(2, "0");
    const gg = (Math.round(g).toString(16)).padStart(2, "0");
    const bb = (Math.round(b).toString(16)).padStart(2, "0");
    return `#${rr}${gg}${bb}`;
}