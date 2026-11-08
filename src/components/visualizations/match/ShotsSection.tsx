import { useState } from "react";
import type { MatchShot, Side } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { summariseShots } from "./matchVisuals";
import { ShotMap } from "./ShotMap";
import { ShotPitch } from "./ShotPitch";
import { pitchScale } from "./pitchScale";
import { SHOT_LEGEND, SHOT_TYPES, rectOf, xgRadius, type Region } from "./shotEncoding";
import { ShotLegendGlyph } from "./shotMarks";

//Both teams' shots side by side (same views, same scales - juxtaposed for
//direct comparison), each as two linked views:
//- where the shot crossed the goal line, seen from the shooter (goal mouth);
//- where it was taken from (attacking half).
//One shared state links all four views: the hovered shot is ringed
//everywhere, a brush on either pitch and the shot-type chips fade every
//shot outside the selection in every view (highlighting by dimming,
//Lecture04 s47). Shot type (foot, head, free kick, penalty) is picked out
//this way instead of with a fourth visual channel on the marks.

interface Team {
    side: Side;
    shortName: string;
    teamName: string;
}

interface Props {
    shots: MatchShot[];
    home: Team;
    away: Team;
    highlightedPlayerId: string | null;
    onHoverPlayer: (playerId: string | null) => void;
    onSelectPlayer: (playerId: string) => void;
    onBenchPlayer?: (playerId: string) => void;
}

export function ShotsSection({ shots, home, away, highlightedPlayerId, onHoverPlayer, onSelectPlayer, onBenchPlayer }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const [hoveredShot, setHoveredShot] = useState<MatchShot | null>(null);
    const [region, setRegion] = useState<Region | null>(null);
    const [type, setType] = useState<string | null>(null);
    const columnWidth = Math.max(200, Math.min(440, (width - 32) / 2));

    const typeTest = SHOT_TYPES.find(t => t.key === type)?.test;
    const scale = pitchScale(columnWidth, true);
    const inRegion = (shot: MatchShot) => {
        if (!region) {
            return true;
        }
        const { x, y, width: w, height: h } = rectOf(region);
        const [sx, sy] = [scale.x(shot.across), scale.y(shot.depth)];
        return sx >= x && sx <= x + w && sy >= y && sy <= y + h;
    };
    const isActive = (shot: MatchShot) => (!typeTest || typeTest(shot)) && inRegion(shot);

    return (
        <div className="shots">
            <div className="shots__controls">
                <div className="shots__legend">
                    {SHOT_LEGEND.map(({ result, label }) => (
                        <span key={result}>
                            <ShotLegendGlyph result={result} />
                            {label}
                        </span>
                    ))}
                    <span className="shots__sizes">
                        xG
                        {[0.05, 0.2, 0.5].map(xg => (
                            <svg key={xg} width={xgRadius(xg) * 2 + 2} height={28} aria-hidden="true">
                                <circle cx={xgRadius(xg) + 1} cy={14} r={xgRadius(xg)} fill="none" stroke="#52514e" />
                            </svg>
                        ))}
                        <span className="shots__muted">0.05 · 0.2 · 0.5</span>
                    </span>
                </div>
                <div className="shots__types" role="group" aria-label="Shot type">
                    {SHOT_TYPES.map(t => (
                        <button
                            key={t.key}
                            type="button"
                            aria-pressed={type === t.key}
                            className={type === t.key ? "is-active" : undefined}
                            onClick={() => setType(current => (current === t.key ? null : t.key))}
                        >
                            {t.label} <span className="shots__muted">{shots.filter(t.test).length}</span>
                        </button>
                    ))}
                    {(region || type) && (
                        <button
                            type="button"
                            className="shots__clear"
                            onClick={() => {
                                setRegion(null);
                                setType(null);
                            }}
                        >
                            Show all shots
                        </button>
                    )}
                </div>
            </div>
            <div ref={ref} className="shots-section">
                {width > 0 &&
                    [home, away].map(team => {
                        const teamShots = shots.filter(shot => shot.teamSide === team.side);
                        const summary = summariseShots(teamShots);
                        const onTarget = summary.goal + summary.on_target;
                        const common = {
                            shots: teamShots,
                            width: columnWidth,
                            highlightedPlayerId,
                            onHoverPlayer,
                            onSelectPlayer,
                            onBenchPlayer,
                            hoveredShot,
                            onHoverShot: setHoveredShot,
                            isActive,
                        };
                        return (
                            <div key={team.side} className="shots-section__team" style={{ width: columnWidth }}>
                                <div className="shots-section__head">
                                    <img src={`/svg-logos/clubs/${team.teamName}.svg`} alt="" />
                                    <span className="shots-section__name">{team.shortName}</span>
                                    <span className="shots-section__total">
                                        {summary.shots} shots · {onTarget} on target · {summary.blocked} blocked · xG {summary.xg.toFixed(2)}
                                    </span>
                                </div>
                                <ShotMap {...common} />
                                <ShotPitch {...common} region={region} onBrush={setRegion} />
                            </div>
                        );
                    })}
            </div>
        </div>
    );
}
