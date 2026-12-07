import { useState, type ReactNode } from "react";
import type { MatchShot } from "../../../types/MatchDetail";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";
import { columnWidthOf } from "./playerShotsLayout";
import { ShotMap } from "./ShotMap";
import { ShotCircle } from "./shotMarks";
import { BODY_PART, minuteText, SHOT_LABEL, SITUATION } from "./matchVisuals";

//One player's shots in this match as the same two linked views as the
//match window (where each shot crossed the goal line, and where it was
//taken from; hovering a shot rings it in both), with the legend under the
//goal-mouth view. Only this match's shots. A keeper gets the shots he faced.

interface Props {
    shots: MatchShot[];
    width: number;
    //Shown under the goal-mouth view, beside the taller pitch view.
    legend?: ReactNode;
}

export function PlayerShots({ shots, width, legend }: Props) {
    const [hovered, setHovered] = useState<MatchShot | null>(null);
    const columnWidth = columnWidthOf(width);
    const scale = pitchScale(columnWidth, true);
    //Blocked shots are left out here (they never reached the goal).
    const ordered = shots.filter(shot => shot.result !== "blocked").sort((a, b) => b.xg - a.xg);

    return (
        <div className="player-shots">
            {/* Exactly as tall as the pitch view: the legend fills what the goal
                mouth leaves, so it ends where the pitch ends. */}
            <div className="player-shots__left" style={{ width: columnWidth, height: scale.height }}>
                <ShotMap shots={shots} width={columnWidth} highlightedPlayerId={null} hoveredShot={hovered} onHoverShot={setHovered} />
                {legend && <div className="player-shots__legend">{legend}</div>}
            </div>
            <div style={{ width: columnWidth }}>
                <svg width={scale.width} height={scale.height} className="player-shots__pitch">
                    <PitchMarkings scale={scale} />
                    {ordered.map((shot, i) => (
                        <g key={i} onMouseEnter={() => setHovered(shot)} onMouseLeave={() => setHovered(null)}>
                            <title>
                                {`${minuteText(shot)} ${SHOT_LABEL[shot.result]} · ${BODY_PART[shot.bodyPart] ?? shot.bodyPart} · ${
                                    SITUATION[shot.situation] ?? shot.situation
                                } · xG ${shot.xg.toFixed(2)}`}
                            </title>
                            <ShotCircle shot={shot} x={scale.x(shot.across)} y={scale.y(shot.depth)} linked={hovered === shot} />
                        </g>
                    ))}
                </svg>
            </div>
        </div>
    );
}
