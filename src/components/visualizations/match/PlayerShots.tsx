import { useState } from "react";
import type { MatchShot } from "../../../types/MatchDetail";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";
import { ShotMap } from "./ShotMap";
import { ShotCircle } from "./shotMarks";
import { BODY_PART, minuteText, SHOT_LABEL, SITUATION } from "./matchVisuals";

//One player's shots in this match as the same two linked views as the
//match window (where each shot crossed the goal line, and where it was
//taken from; hovering a shot rings it in both), with his OTHER shots of
//the season as small grey dots behind the pitch view: context, de-
//emphasised (Lecture04 s47), so "did he shoot from his usual spots?" reads
//at a glance (dot map, Reading03 p.36). A keeper gets the shots he faced.

interface Props {
    shots: MatchShot[];
    //The context dots (his other shots of the season); empty for keepers.
    context: MatchShot[];
    width: number;
}

export function PlayerShots({ shots, context, width }: Props) {
    const [hovered, setHovered] = useState<MatchShot | null>(null);
    const columnWidth = Math.max(160, Math.min(300, (width - 16) / 2));
    const scale = pitchScale(columnWidth, true);
    const ordered = [...shots].sort((a, b) => b.xg - a.xg);

    return (
        <div className="player-shots">
            <div style={{ width: columnWidth }}>
                <div className="player-shots__caption">where it crossed the goal line</div>
                <ShotMap shots={shots} width={columnWidth} highlightedPlayerId={null} hoveredShot={hovered} onHoverShot={setHovered} />
            </div>
            <div style={{ width: columnWidth }}>
                <div className="player-shots__caption">where it was taken from</div>
                <svg width={scale.width} height={scale.height} className="player-shots__pitch">
                    <PitchMarkings scale={scale} />
                    {context.map((shot, i) => (
                        <circle key={`c${i}`} cx={scale.x(shot.across)} cy={scale.y(shot.depth)} r={2} fill="#8a8984" fillOpacity={0.75} />
                    ))}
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
