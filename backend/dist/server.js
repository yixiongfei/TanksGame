"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ws_1 = require("./net/ws");
(0, ws_1.startWS)();
console.log("WebSocket server running on ws://localhost:8080");
