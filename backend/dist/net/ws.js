"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startWS = startWS;
const ws_1 = require("ws");
const uuid_1 = require("uuid");
const state_1 = require("../game/state");
const logic_1 = require("../game/logic");
const player_repo_1 = require("../db/player.repo");
function startWS() {
    const wss = new ws_1.WebSocketServer({ port: 8080 });
    wss.on("connection", async (ws) => {
        const id = (0, uuid_1.v4)();
        state_1.state.tanks.push({
            id,
            x: 100,
            y: 100,
            dir: "up"
        });
        await (0, player_repo_1.upsertPlayer)(id);
        ws.on("message", msg => {
            const input = JSON.parse(msg.toString());
            const tank = state_1.state.tanks.find(t => t.id === id);
            if (tank)
                (0, logic_1.applyInput)(tank, input);
        });
        ws.on("close", () => {
            state_1.state.tanks = state_1.state.tanks.filter(t => t.id !== id);
        });
    });
    setInterval(() => {
        const payload = JSON.stringify(state_1.state);
        wss.clients.forEach(c => c.send(payload));
    }, 50);
}
