import { useEffect } from "react";
import { send } from "@net/ws";
import type { MutableRefObject } from "react";

export function useGameLoop(keys: MutableRefObject<Record<string, boolean>>) {
    useEffect(() => {
        let running = true;
        const shootCooldown = { current: 0 } as MutableRefObject<number>;

        function loop() {
            if (!running) return;

            const k = keys?.current || {};

            if (k["ArrowUp"] || k["w"] || k["W"]) {
                send({ type: "move", dir: "up" });
            }
            if (k["ArrowDown"] || k["s"] || k["S"]) {
                send({ type: "move", dir: "down" });
            }
            if (k["ArrowLeft"] || k["a"] || k["A"]) {
                send({ type: "move", dir: "left" });
            }
            if (k["ArrowRight"] || k["d"] || k["D"]) {
                send({ type: "move", dir: "right" });
            }

            // Space can appear as ' ' or 'Space' or 'Spacebar' depending on env
            const now = Date.now();
            if ((k[" "] || k["Space"] || k["Spacebar"]) && now - shootCooldown.current > 200) {
                send({ type: "shoot" });
                shootCooldown.current = now;
            }

            requestAnimationFrame(loop);
        }

        requestAnimationFrame(loop);

        return () => {
            running = false;
        };
    }, [keys]);
}
