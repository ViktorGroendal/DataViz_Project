import { pitchScale } from "./pitchScale";

//Layout of the player window's two shot views (PlayerShots.tsx): each takes
//half the section, between 160 and 300 px.
export const columnWidthOf = (width: number) => Math.max(160, Math.min(300, (width - 16) / 2));

//Height of the two views (the pitch view sets it), so a section beside them
//can line up with their bottom.
export function playerShotsHeight(width: number): number {
    return pitchScale(columnWidthOf(width), true).height;
}
