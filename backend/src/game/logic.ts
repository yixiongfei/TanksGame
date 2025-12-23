import { Tank } from "./types";

export function applyInput(tank: Tank, input: any) {
    if (input.up) tank.y -= 2;
    if (input.down) tank.y += 2;
    if (input.left) tank.x -= 2;
    if (input.right) tank.x += 2;
}
