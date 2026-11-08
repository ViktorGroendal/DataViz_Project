import { useState } from "react";
import { benchHandlers } from "../shared/benchGesture";
import type { MatchIncident, MatchPlayer, Side } from "../../../types/MatchDetail";
import { KEEPER_AXES, OUTFIELD_AXES } from "../../../data/performancePercentiles";
import { useElementSize } from "../shared/useElementSize";
import { HOVER_ACCENT, minuteText, shortName } from "./matchVisuals";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";
import { StarGlyph } from "./StarGlyph";

//Both lineups on two pitches side by side, both attacking upwards, each
//with its own bench beside it.
//
//- Every player is a star glyph (StarGlyph.tsx) of his match stats as
//  season percentiles, so performances can be compared at a glance by
//  shape; the exact numbers are in the player window (details on demand).
//- Toggle FORMATION (the starting XI in its announced shape) vs AVERAGE
//  POSITION (where each starter actually was on average). Switching
//  animates every player from one position to the other (animated
//  feedback keeps the mental map, Reading04 p.19-20).
//- The pitch shows the starting XI only. The substitutes who came on sit
//  on the bench next to it, in the order they came on, each with the
//  player he replaced and both players' positions ("for Saka · F → D"), so
//  the tactical meaning of a change (a defender for an attacker to hold a
//  lead) reads straight off the bench. Hovering a substitute (or "Show
//  substitutes") adds him to the pitch at his average position, with an
//  arrow from the player he replaced - the effect of the change as an
//  interaction, not as permanent clutter. Unused substitutes are left out.
//
//Hover a player to highlight their involvements everywhere in the match
//window (shots, events); click to open their profile.

export type LineupMode = "formation" | "average";

const STARTER_R = 15;
const BENCH_R = 11;
const BENCH_WIDTH = 190;

interface Team {
    side: Side;
    shortName: string;
    teamName: string;
    colour: string;
}

interface Props {
    players: MatchPlayer[];
    incidents: MatchIncident[];
    home: Team;
    away: Team;
    mode: LineupMode;
    onModeChange: (mode: LineupMode) => void;
    //Percentile glyph values per player id (null until the season is loaded).
    glyphs: Map<string, (number | null)[]> | null;
    highlightedPlayerId: string | null;
    onHoverPlayer: (playerId: string | null) => void;
    onSelectPlayer: (playerId: string) => void;
    //Cmd/Ctrl-click: put the player's performance on the bench.
    onBenchPlayer?: (playerId: string) => void;
}

//Formation slot -> pitch coordinates (depth/across, 0-100).
function formationSpot(player: MatchPlayer, lines: number): { depth: number; across: number } | null {
    if (player.line === null || player.slot === null || !player.lineSize) {
        return null;
    }
    if (player.line === 0) {
        return { depth: 6, across: 50 };
    }
    const outfieldLines = Math.max(1, lines - 1);
    const depth = outfieldLines === 1 ? 45 : 24 + ((player.line - 1) * 56) / (outfieldLines - 1);
    const across = 12 + ((player.slot + 0.5) / player.lineSize) * 76;
    return { depth, across };
}

const POSITION = { G: "GK", D: "D", M: "M", F: "F" } as Record<string, string>;

export function LineupPitches(props: Props) {
    const { players, incidents, home, away, mode, onModeChange, glyphs } = props;
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const [showSubs, setShowSubs] = useState(false);
    const teamWidth = (width - 24) / 2;
    const pitchWidth = Math.max(170, Math.min(300, teamWidth - BENCH_WIDTH - 12));

    return (
        <div className="lineups">
            <div className="lineups__controls">
                <div className="lineups__toggle" role="group" aria-label="Lineup view">
                    {(
                        [
                            ["formation", "Formation"],
                            ["average", "Average position"],
                        ] as const
                    ).map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={mode === value}
                            className={mode === value ? "is-active" : undefined}
                            onClick={() => onModeChange(value)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {mode === "average" && (
                    <label className="lineups__check">
                        <input type="checkbox" checked={showSubs} onChange={event => setShowSubs(event.target.checked)} />
                        Show substitutes on the pitch
                    </label>
                )}
                <GlyphLegend />
            </div>
            <div ref={ref} className="lineups__pitches">
                {width > 0 &&
                    [home, away].map(team => (
                        <TeamLineup
                            key={team.side}
                            {...props}
                            team={team}
                            players={players.filter(player => player.teamSide === team.side)}
                            substitutions={incidents.filter(
                                incident => incident.type === "substitution" && incident.teamSide === team.side
                            )}
                            pitchWidth={pitchWidth}
                            showSubs={mode === "average" && showSubs}
                            glyphs={glyphs}
                        />
                    ))}
            </div>
        </div>
    );
}

//Reference glyphs with the axis names (outfield and keeper).
function GlyphLegend() {
    const r = 22;
    return (
        <div className="lineups__legend">
            {[
                { title: "Outfield", axes: OUTFIELD_AXES },
                { title: "Goalkeeper", axes: KEEPER_AXES },
            ].map(({ title, axes }) => (
                <figure key={title} className="lineups__legend-glyph">
                    <svg width={190} height={78} aria-hidden="true">
                        <g transform="translate(95,40)">
                            <StarGlyph values={axes.map(() => 70)} radius={r} colour="#8a8984" labels={axes.map(axis => axis.label)} />
                        </g>
                    </svg>
                    <figcaption>{title}</figcaption>
                </figure>
            ))}
            <p className="lineups__legend-note">
                Spoke = percentile among the season’s outfield (or keeper) performances: centre 0, rim 100 · × = not recorded
            </p>
        </div>
    );
}

function TeamLineup({
    team,
    players,
    substitutions,
    pitchWidth,
    mode,
    showSubs,
    glyphs,
    highlightedPlayerId,
    onHoverPlayer,
    onSelectPlayer,
    onBenchPlayer,
}: Props & {
    team: Team;
    substitutions: MatchIncident[];
    pitchWidth: number;
    showSubs: boolean;
}) {
    const scale = pitchScale(pitchWidth, false);
    const starters = players.filter(player => player.isStarting);
    const lines = Math.max(0, ...starters.map(player => (player.line ?? 0) + 1));
    const formation = starters[0]?.formation ?? "";
    const byId = new Map(players.map(player => [player.playerId, player]));
    const averageOf = (player: MatchPlayer) =>
        player.avgDepth !== null && player.avgAcross !== null ? { depth: player.avgDepth, across: player.avgAcross } : null;

    //Substitutions in the order they happened: who came on, who went off.
    const changes = substitutions
        .filter(sub => sub.playerId && byId.has(sub.playerId))
        .map(sub => ({ sub, on: byId.get(sub.playerId!)!, off: sub.otherPlayerId ? byId.get(sub.otherPlayerId) ?? null : null }));
    const offAt = new Map(changes.filter(change => change.off).map(change => [change.off!.playerId, change.sub]));

    const shownSubs = changes.filter(change => showSubs || (mode === "average" && change.on.playerId === highlightedPlayerId));
    const positionOf = (player: MatchPlayer) => {
        const spot = formationSpot(player, lines);
        const average = averageOf(player);
        return mode === "formation" ? spot ?? average : average ?? spot;
    };

    const glyph = (player: MatchPlayer, r: number, dashed = false) => (
        <StarGlyph values={glyphs?.get(player.playerId) ?? []} radius={r} colour={team.colour} dashed={dashed} />
    );

    const interaction = (playerId: string) => ({
        onMouseEnter: () => onHoverPlayer(playerId),
        onMouseLeave: () => onHoverPlayer(null),
        ...benchHandlers(
            () => onSelectPlayer(playerId),
            () => onBenchPlayer?.(playerId)
        ),
    });

    return (
        <div className="lineups__team">
            <div className="lineups__head">
                <img src={`/svg-logos/clubs/${team.teamName}.svg`} alt="" />
                <span className="lineups__name">{team.shortName}</span>
                <span className="lineups__formation">{formation}</span>
            </div>
            <div className="lineups__row">
                <svg width={scale.width} height={scale.height} className="lineups__svg">
                    <PitchMarkings scale={scale} />
                    <defs>
                        <marker id={`sub-arrow-${team.side}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                            <path d="M0,0 L8,4 L0,8 Z" fill="#0b0b0b" />
                        </marker>
                    </defs>
                    {/* Substitutes on the pitch: arrow from the replaced player. */}
                    {shownSubs.map(({ on, off }) => {
                        const to = averageOf(on);
                        const from = off ? positionOf(off) : null;
                        if (!to || !from) {
                            return null;
                        }
                        return (
                            <line
                                key={`arrow-${on.playerId}`}
                                x1={scale.x(from.across)}
                                y1={scale.y(from.depth)}
                                x2={scale.x(to.across)}
                                y2={scale.y(to.depth)}
                                stroke="#0b0b0b"
                                strokeWidth={1.2}
                                strokeDasharray="4 3"
                                markerEnd={`url(#sub-arrow-${team.side})`}
                            />
                        );
                    })}
                    {starters.map(player => {
                        const position = positionOf(player);
                        if (!position) {
                            return null;
                        }
                        const isHighlighted = player.playerId === highlightedPlayerId;
                        const replacedByHighlighted = changes.some(
                            change => change.on.playerId === highlightedPlayerId && change.off?.playerId === player.playerId
                        );
                        const faded = highlightedPlayerId !== null && !isHighlighted && !replacedByHighlighted;
                        const off = offAt.get(player.playerId);
                        return (
                            <g
                                key={player.playerId}
                                className="lineups__player"
                                style={{
                                    transform: `translate(${scale.x(position.across)}px, ${scale.y(position.depth)}px)`,
                                    opacity: faded ? 0.3 : 1,
                                }}
                                {...interaction(player.playerId)}
                            >
                                <title>{`${player.name}${player.jersey !== null ? ` (#${player.jersey})` : ""}${
                                    player.rating !== null ? ` · rating ${player.rating.toFixed(1)}` : ""
                                }`}</title>
                                {(isHighlighted || replacedByHighlighted) && (
                                    <circle
                                        r={STARTER_R + 4}
                                        fill="none"
                                        stroke={HOVER_ACCENT}
                                        strokeWidth={2.5}
                                        strokeDasharray={replacedByHighlighted ? "3 2" : undefined}
                                    />
                                )}
                                {glyph(player, STARTER_R)}
                                <text className="lineups__label" y={STARTER_R + 10} textAnchor="middle">
                                    {shortName(player.name)}
                                    {off && <tspan className="lineups__off"> ↓{minuteText(off)}</tspan>}
                                </text>
                            </g>
                        );
                    })}
                    {shownSubs.map(({ on }) => {
                        const to = averageOf(on);
                        if (!to) {
                            return null;
                        }
                        return (
                            <g
                                key={on.playerId}
                                className="lineups__player"
                                style={{ transform: `translate(${scale.x(to.across)}px, ${scale.y(to.depth)}px)` }}
                                {...interaction(on.playerId)}
                            >
                                <title>{on.name}</title>
                                {glyph(on, BENCH_R + 1, true)}
                                <text className="lineups__label" y={BENCH_R + 10} textAnchor="middle">
                                    {shortName(on.name)}
                                </text>
                            </g>
                        );
                    })}
                </svg>

                <div className="lineups__bench" style={{ width: BENCH_WIDTH }}>
                    <div className="lineups__bench-title">Bench</div>
                    {changes.length === 0 && <div className="lineups__muted">No substitutions</div>}
                    {changes.map(({ sub, on, off }) => (
                        <button
                            key={on.playerId}
                            type="button"
                            className={`lineups__bench-item${on.playerId === highlightedPlayerId ? " is-highlighted" : ""}`}
                            {...interaction(on.playerId)}
                            onFocus={() => onHoverPlayer(on.playerId)}
                            onBlur={() => onHoverPlayer(null)}
                        >
                            <svg width={BENCH_R * 2 + 4} height={BENCH_R * 2 + 4} aria-hidden="true">
                                <g transform={`translate(${BENCH_R + 2},${BENCH_R + 2})`}>{glyph(on, BENCH_R, true)}</g>
                            </svg>
                            <span className="lineups__bench-text">
                                <span>
                                    <b>{minuteText(sub)}</b> {shortName(on.name)}
                                </span>
                                {off && (
                                    <span className="lineups__muted">
                                        for {shortName(off.name)} · {POSITION[off.position] ?? off.position} → {POSITION[on.position] ?? on.position}
                                    </span>
                                )}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
