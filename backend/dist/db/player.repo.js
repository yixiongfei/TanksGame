"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.upsertPlayer = upsertPlayer;
const mysql_1 = require("./mysql");
async function upsertPlayer(id) {
    await mysql_1.pool.execute("INSERT IGNORE INTO players (id, name) VALUES (?, 'player')", [id]);
}
