"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyInput = applyInput;
function applyInput(tank, input) {
    if (input.up)
        tank.y -= 2;
    if (input.down)
        tank.y += 2;
    if (input.left)
        tank.x -= 2;
    if (input.right)
        tank.x += 2;
}
