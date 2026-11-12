import { useState } from "react";
import type { MatchShot } from "../../../types/MatchDetail";
import { PLAYER_GESTURES, playerHandlers } from "../shared/benchGesture";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";
import { BODY_PART, SHOT_LABEL, SITUATION, minuteText } from "./matchVisuals";
import { ShotCircle } from "./shotMarks";
import { rectOf, type Region } from "./shotEncoding";

//Where one team's shots were TAKEN from: the attacking half, drawn to scale
//and attacking upwards like every pitch in the match window. Same marks as
//the goal-mouth view (area = xG, colour + fill = outcome), plus blocked
//shots, which only make sense here.
//
//Brushing & linking (Lecture04 s48): drag a rectangle to select an area of
//the pitch - every shot taken from outside it fades in every view (both
//teams' pitches and goal mouths, which share one scale), so "where did the
//shots from the box end up, for each side?" is one gesture. A click on empty
//grass clears the brush. Hovering a shot rings it
//in both views and shows its details.

interface Props {
    shots: MatchShot[];
    width: number;
    highlightedPlayerId: string | null;
    onHoverPlayer?: (playerId: string | null) => void;
    onSelectPlayer?: (playerId: string) => void;
    onOpenPlayer?: (playerId: string) => void;
    onBenchPlayer?: (playerId: string) => void;
    hoveredShot: MatchShot | null;
    onHoverShot: (shot: MatchShot | null) => void;
    isActive: (shot: MatchShot) => boolean;
    //The brushed area (shared by both teams' pitches); null = none.
    region: Region | null;
    onBrush: (region: Region | null) => void;
}


export function ShotPitch({
    shots,
    width,
    highlightedPlayerId,
    onHoverPlayer,
    onSelectPlayer,
    onOpenPlayer,
    onBenchPlayer,
    hoveredShot,
    onHoverShot,
    isActive,
    region,
    onBrush,
}: Props) {
    const scale = pitchScale(width, true);
    const [drag, setDrag] = useState<Region | null>(null);
    const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);

    const placed = shots
        .map(shot => ({ shot, x: scale.x(shot.across), y: scale.y(shot.depth) }))
        .sort((a, b) => b.shot.xg - a.shot.xg);

    const local = (event: React.PointerEvent<SVGElement>) => {
        const box = (event.currentTarget.ownerSVGElement ?? (event.currentTarget as SVGSVGElement)).getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    function finishDrag() {
        if (!drag) {
            return;
        }
        const small = Math.abs(drag.x1 - drag.x0) < 4 && Math.abs(drag.y1 - drag.y0) < 4;
        onBrush(small ? null : drag);
        setDrag(null);
    }

    const hoveredHere = hoveredShot && shots.includes(hoveredShot) ? hoveredShot : null;

    return (
        <div className="shot-pitch">
            <svg width={scale.width} height={scale.height} className="shot-pitch__svg">
                <PitchMarkings scale={scale} />
                {/* Brush surface, under the shots */}
                <rect
                    x={0}
                    y={0}
                    width={scale.width}
                    height={scale.height}
                    fill="transparent"
                    className="shot-pitch__brush-area"
                    onPointerDown={event => {
                        const at = local(event);
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setDrag({ x0: at.x, y0: at.y, x1: at.x, y1: at.y });
                    }}
                    onPointerMove={event => {
                        if (drag) {
                            const at = local(event);
                            setDrag({ ...drag, x1: at.x, y1: at.y });
                        }
                    }}
                    onPointerUp={finishDrag}
                    onPointerCancel={() => setDrag(null)}
                />
                {placed.map(({ shot, x, y }, i) => {
                    const faded = !isActive(shot) || (highlightedPlayerId !== null && shot.playerId !== highlightedPlayerId);
                    return (
                        <g
                            key={i}
                            className="shot-pitch__shot"
                            opacity={faded ? 0.15 : 1}
                            style={{ pointerEvents: drag ? "none" : undefined }}
                            onMouseEnter={event => {
                                onHoverShot(shot);
                                onHoverPlayer?.(shot.playerId);
                                setPointer({ x: event.clientX, y: event.clientY });
                            }}
                            onMouseMove={event => setPointer({ x: event.clientX, y: event.clientY })}
                            onMouseLeave={() => {
                                onHoverShot(null);
                                onHoverPlayer?.(null);
                                setPointer(null);
                            }}
                            {...playerHandlers(
                                () => onSelectPlayer?.(shot.playerId),
                                () => onOpenPlayer?.(shot.playerId),
                                () => onBenchPlayer?.(shot.playerId)
                            )}
                        >
                            <ShotCircle
                                shot={shot}
                                x={x}
                                y={y}
                                linked={hoveredShot === shot}
                                highlighted={highlightedPlayerId !== null && shot.playerId === highlightedPlayerId}
                            />
                        </g>
                    );
                })}
                {(drag ?? region) && (
                    <rect
                        className="shot-pitch__brush"
                        {...rectOf((drag ?? region) as Region)}
                    />
                )}
            </svg>
            {hoveredHere && pointer && (
                <div
                    className="match-tooltip"
                    style={{
                        left: pointer.x > window.innerWidth - 260 ? undefined : pointer.x + 14,
                        right: pointer.x > window.innerWidth - 260 ? window.innerWidth - pointer.x + 14 : undefined,
                        top: pointer.y + 14,
                    }}
                >
                    <div className="match-tooltip__title">
                        {minuteText(hoveredHere)} {hoveredHere.playerName}
                    </div>
                    <div>
                        {SHOT_LABEL[hoveredHere.result]} · {BODY_PART[hoveredHere.bodyPart] ?? hoveredHere.bodyPart} ·{" "}
                        {SITUATION[hoveredHere.situation] ?? hoveredHere.situation}
                    </div>
                    <div className="match-tooltip__line">
                        xG {hoveredHere.xg.toFixed(2)}
                        {hoveredHere.xgot !== null ? ` · xGOT ${hoveredHere.xgot.toFixed(2)}` : ""}
                    </div>
                    {onOpenPlayer && <div className="match-hint">{PLAYER_GESTURES}</div>}
                </div>
            )}
        </div>
    );
}
