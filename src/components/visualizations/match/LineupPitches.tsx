import { useState, type ReactNode } from "react";
import { ChartLegend, LegendGroup, LegendItem } from "../shared/ChartLegend";
import { PLAYER_GESTURES, playerHandlers } from "../shared/benchGesture";
import type { MatchIncident, MatchPlayer, Side } from "../../../types/MatchDetail";
import { KEEPER_AXES, OUTFIELD_AXES } from "../../../data/matchGlyphs";
import { useElementSize } from "../shared/useElementSize";
import { HOVER_ACCENT, minuteText, shortName } from "./matchVisuals";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";
import { StarGlyph } from "./StarGlyph";
import { lineColour } from "../shared/matchColours";

//--color-surface-alt, the pitch (the darker of the glyph's two backgrounds).
const PITCH_SURFACE = "#f2f1ec";

//Both lineups on two pitches side by side, both attacking upwards, each
//with its own bench beside it.
//
//- Every player is a star glyph (StarGlyph.tsx) of his stats in this match
//  on a fixed season scale (data/matchGlyphs.ts), so performances can be
//  compared at a glance - within the match and with any other match - by
//  shape; the exact numbers are in the player window (details on demand).
//- Toggle FORMATION (the starting XI in its announced shape) vs AVERAGE
//  POSITION (where each player actually was on average). Switching
//  animates every player from one position to the other (animated
//  feedback keeps the mental map, Reading04 p.19-20).
//- The pitch starts with the starting XI. The substitutes who came on sit
//  on the bench next to it, in the order they came on, each with the
//  player he replaced and both players' positions ("for Saka · F → D"), so
//  the tactical meaning of a change (a defender for an attacker to hold a
//  lead) reads straight off the bench.
//- Hovering a substitute previews him on the pitch at his average position,
//  with an arrow from the player he replaced. "Bring on" makes the change
//  permanent: the substitute takes the replaced player's place on the
//  pitch (his slot in Formation, his own average spot in Average position;
//  the mark slides there) and the replaced player moves to the bench, where
//  "Undo" brings him back. "All on" shows the side at the final whistle,
//  "Starting XI" resets it. Unused substitutes are left out.
//
//Hover a player to highlight their involvements everywhere in the match
//window (shots, events); click to open their profile.

export type LineupMode = "formation" | "average";

const STARTER_R = 16;
const BENCH_R = 11;
const BENCH_WIDTH = 224;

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
    //Glyph spoke lengths per player id, in % of the season reference (null
    //until the season is loaded).
    glyphs: Map<string, (number | null)[]> | null;
    highlightedPlayerId: string | null;
    onHoverPlayer: (playerId: string | null) => void;
    onSelectPlayer: (playerId: string) => void;
    onOpenPlayer: (playerId: string) => void;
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
    //Substitutes brought on for good (player ids), for both teams.
    const [swapped, setSwapped] = useState<Set<string>>(() => new Set());
    const teamWidth = (width - 32) / 2 - 1; //.lineups__pitches gap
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
                            swapped={swapped}
                            onSwappedChange={setSwapped}
                            glyphs={glyphs}
                        />
                    ))}
            </div>
            <GlyphLegend />
        </div>
    );
}

//Hover text: who it is and his rating, plus the click gestures. The glyph's
//values are in the player window.
function playerTitle(player: MatchPlayer): string {
    const head = `${player.name}${player.jersey !== null ? ` (#${player.jersey})` : ""}${
        player.rating !== null ? ` · rating ${player.rating.toFixed(1)}` : ""
    }`;
    return `${head}\n${PLAYER_GESTURES}`;
}

//An example shape for the legend (not a real player).
const LEGEND_VALUES = [85, 40, 65, 120, 30, 55];

//Reference glyphs with the axis names (outfield and keeper).
//How far the example glyph's axis labels reach to the left and right of its
//centre (StarGlyph puts them at 1.22 x the radius, anchored away from the
//centre), so the legend's SVG is wide enough and no label spills out of it.
function labelExtent(labels: string[], radius: number): { left: number; right: number } {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
        context.font = `10px ${getComputedStyle(document.body).fontFamily}`;
    }
    const widthOf = (label: string) => (context ? context.measureText(label).width : label.length * 6);
    let left = radius + 4;
    let right = radius + 4;
    labels.forEach((label, i) => {
        const x = Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / labels.length) * radius * 1.22;
        const width = widthOf(label);
        if (Math.abs(x) < 4) {
            left = Math.max(left, width / 2 - x);
            right = Math.max(right, width / 2 + x);
        } else if (x > 0) {
            right = Math.max(right, x + width);
        } else {
            left = Math.max(left, -x + width);
        }
    });
    return { left: Math.ceil(left) + 4, right: Math.ceil(right) + 4 };
}

function GlyphLegend() {
    const r = 22;
    const ink = "#52514e";
    const frame = "#8a8984";
    //Small swatches: one spoke against its dashed full-length frame.
    const spoke = (extra: ReactNode, length = 9) => (
        <svg width={22} height={16} aria-hidden="true">
            <line x1={3} y1={8} x2={19} y2={8} stroke={frame} strokeWidth={0.8} strokeDasharray="2 2" />
            <circle cx={3} cy={8} r={1.4} fill={ink} />
            <line x1={3} y1={8} x2={3 + length} y2={8} stroke={ink} strokeWidth={1.6} strokeLinecap="round" />
            {extra}
        </svg>
    );
    return (
        <ChartLegend align="center">
            {[
                { title: "Outfield", axes: OUTFIELD_AXES },
                { title: "Goalkeeper", axes: KEEPER_AXES },
            ].map(({ title, axes }) => (
                <LegendGroup key={title}>
                    <figure className="lineups__legend-glyph">
                        {(() => {
                            const labels = axes.map(axis => axis.label);
                            const { left, right } = labelExtent(labels, r);
                            return (
                                <svg width={left + right} height={78} aria-hidden="true">
                                    <g transform={`translate(${left},40)`}>
                                        <StarGlyph values={LEGEND_VALUES} radius={r} colour={ink} labels={labels} />
                                    </g>
                                </svg>
                            );
                        })()}
                        <figcaption>{title}</figcaption>
                    </figure>
                </LegendGroup>
            ))}
            <LegendGroup stacked>
                <LegendItem swatch={spoke(null)}>99th percentile</LegendItem>
                <LegendItem swatch={spoke(<line x1={19} y1={4.5} x2={19} y2={11.5} stroke={ink} strokeWidth={1.8} strokeLinecap="round" />, 16)}>
                    above it
                </LegendItem>
                <LegendItem
                    swatch={
                        <svg width={10} height={10} aria-hidden="true">
                            <path d="M3.2,3.2L6.8,6.8M6.8,3.2L3.2,6.8" stroke={ink} strokeWidth={1} />
                        </svg>
                    }
                >
                    not recorded
                </LegendItem>
            </LegendGroup>
        </ChartLegend>
    );
}

interface Change {
    sub: MatchIncident;
    on: MatchPlayer;
    off: MatchPlayer | null;
}

function TeamLineup({
    team,
    players,
    substitutions,
    pitchWidth,
    mode,
    swapped,
    onSwappedChange,
    glyphs,
    highlightedPlayerId,
    onHoverPlayer,
    onSelectPlayer,
    onOpenPlayer,
    onBenchPlayer,
}: Props & {
    team: Team;
    substitutions: MatchIncident[];
    pitchWidth: number;
    swapped: Set<string>;
    onSwappedChange: (swapped: Set<string>) => void;
}) {
    const scale = pitchScale(pitchWidth, false);
    const starters = players.filter(player => player.isStarting);
    const lines = Math.max(0, ...starters.map(player => (player.line ?? 0) + 1));
    const formation = starters[0]?.formation ?? "";
    const byId = new Map(players.map(player => [player.playerId, player]));
    const averageOf = (player: MatchPlayer) =>
        player.avgDepth !== null && player.avgAcross !== null ? { depth: player.avgDepth, across: player.avgAcross } : null;

    //Substitutions in the order they happened: who came on, who went off.
    const changes: Change[] = substitutions
        .filter(sub => sub.playerId && byId.has(sub.playerId))
        .map(sub => ({ sub, on: byId.get(sub.playerId!)!, off: sub.otherPlayerId ? byId.get(sub.otherPlayerId) ?? null : null }));
    const changeOn = new Map(changes.map(change => [change.on.playerId, change]));

    //Who is on the pitch now: the starting XI with the brought-on changes
    //applied in match order. slotOf = the starter whose place a player holds.
    const slotOf = new Map(starters.map(player => [player.playerId, player.playerId]));
    const applied = new Set<string>();
    for (const change of changes) {
        if (swapped.has(change.on.playerId) && change.off && slotOf.has(change.off.playerId)) {
            slotOf.set(change.on.playerId, slotOf.get(change.off.playerId)!);
            slotOf.delete(change.off.playerId);
            applied.add(change.on.playerId);
        }
    }
    const onPitch = [...slotOf.entries()].map(([playerId, slot]) => ({ player: byId.get(playerId)!, slot: byId.get(slot)! }));
    const offAt = new Map(changes.filter(change => change.off).map(change => [change.off!.playerId, change.sub]));

    //Bring a substitute on (and, first, anyone he replaced who came on
    //himself), or take him off again (and anyone who later replaced him).
    function toggle(change: Change) {
        const next = new Set(swapped);
        if (applied.has(change.on.playerId)) {
            const remove = (playerId: string) => {
                next.delete(playerId);
                changes.filter(c => c.off?.playerId === playerId).forEach(c => remove(c.on.playerId));
            };
            remove(change.on.playerId);
        } else {
            let current: Change | undefined = change;
            while (current) {
                next.add(current.on.playerId);
                current = current.off ? changeOn.get(current.off.playerId) : undefined;
            }
        }
        onSwappedChange(next);
    }
    const setAll = (on: boolean) => {
        const next = new Set(swapped);
        changes.forEach(change => (on ? next.add(change.on.playerId) : next.delete(change.on.playerId)));
        onSwappedChange(next);
    };

    //Hovering a substitute who isn't on yet: the player he'd replace gets a
    //dashed ring; in Average position he is also previewed at his spot.
    const hoveredChanges = changes.filter(change => change.on.playerId === highlightedPlayerId && !applied.has(change.on.playerId));
    const preview = mode === "average" ? hoveredChanges : [];

    const positionOf = (player: MatchPlayer, slot: MatchPlayer) => {
        const spot = formationSpot(slot, lines);
        const average = averageOf(player) ?? averageOf(slot);
        return mode === "formation" ? spot ?? average : average ?? spot;
    };
    const currentPosition = (playerId: string) => {
        const entry = onPitch.find(e => e.player.playerId === playerId);
        return entry ? positionOf(entry.player, entry.slot) : null;
    };

    //Thin lines need 3:1 against the pitch in every vision type.
    const ink = lineColour(team.colour, PITCH_SURFACE);
    const glyph = (player: MatchPlayer, r: number, dashed = false) => (
        <StarGlyph values={glyphs?.get(player.playerId) ?? []} radius={r} colour={ink} dashed={dashed} />
    );

    const interaction = (playerId: string) => ({
        onMouseEnter: () => onHoverPlayer(playerId),
        onMouseLeave: () => onHoverPlayer(null),
        ...playerHandlers(
            () => onSelectPlayer(playerId),
            () => onOpenPlayer(playerId),
            () => onBenchPlayer?.(playerId)
        ),
    });

    return (
        <div className="lineups__team">
            <div className="lineups__head">
                <img src={`${import.meta.env.BASE_URL}svg-logos/clubs/${team.teamName}.svg`} alt="" />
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
                    {/* Preview of a substitute: arrow from the player he'd replace. */}
                    {preview.map(({ on, off }) => {
                        const to = averageOf(on);
                        const from = off ? currentPosition(off.playerId) : null;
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
                    {/* Keyed by the slot, so a change slides the mark from the
                        old player's spot to the new one's. */}
                    {onPitch.map(({ player, slot }) => {
                        const position = positionOf(player, slot);
                        if (!position) {
                            return null;
                        }
                        const cameOn = !player.isStarting;
                        const isHighlighted = player.playerId === highlightedPlayerId;
                        const replacedByHighlighted = hoveredChanges.some(change => change.off?.playerId === player.playerId);
                        const faded = highlightedPlayerId !== null && !isHighlighted && !replacedByHighlighted;
                        const off = offAt.get(player.playerId);
                        const on = cameOn ? changeOn.get(player.playerId)?.sub : undefined;
                        return (
                            <g
                                key={slot.playerId}
                                className="lineups__player"
                                style={{
                                    transform: `translate(${scale.x(position.across)}px, ${scale.y(position.depth)}px)`,
                                    opacity: faded ? 0.3 : 1,
                                }}
                                {...interaction(player.playerId)}
                            >
                                <title>{playerTitle(player)}</title>
                                {(isHighlighted || replacedByHighlighted) && (
                                    <circle
                                        r={STARTER_R + 4}
                                        fill="none"
                                        stroke={HOVER_ACCENT}
                                        strokeWidth={2.5}
                                        strokeDasharray={replacedByHighlighted ? "3 2" : undefined}
                                    />
                                )}
                                {glyph(player, STARTER_R, cameOn)}
                                <text className="lineups__label" y={STARTER_R + 10} textAnchor="middle">
                                    {shortName(player.name)}
                                </text>
                                {(off || on) && (
                                    <text className="lineups__label lineups__off" y={STARTER_R + 19} textAnchor="middle">
                                        {on ? `↑${minuteText(on)}` : ""}
                                        {on && off ? " " : ""}
                                        {off ? `↓${minuteText(off)}` : ""}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                    {preview.map(({ on }) => {
                        const to = averageOf(on);
                        if (!to) {
                            return null;
                        }
                        return (
                            <g
                                key={on.playerId}
                                className="lineups__player"
                                style={{ transform: `translate(${scale.x(to.across)}px, ${scale.y(to.depth)}px)` }}
                                pointerEvents="none"
                            >
                                {glyph(on, STARTER_R, true)}
                                <text className="lineups__label" y={STARTER_R + 10} textAnchor="middle">
                                    {shortName(on.name)}
                                </text>
                            </g>
                        );
                    })}
                </svg>

                <div className="lineups__bench" style={{ width: BENCH_WIDTH }}>
                    <div className="lineups__bench-head">
                        <span className="lineups__bench-title">Bench</span>
                        {changes.length > 0 && (
                            <span className="lineups__bench-all">
                                <button type="button" onClick={() => setAll(true)} disabled={changes.every(c => applied.has(c.on.playerId))}>
                                    All on
                                </button>
                                <button type="button" onClick={() => setAll(false)} disabled={applied.size === 0}>
                                    Starting XI
                                </button>
                            </span>
                        )}
                    </div>
                    {changes.length === 0 && <div className="lineups__muted">No substitutions</div>}
                    {changes.map(change => {
                        const { sub, on, off } = change;
                        const isOn = applied.has(on.playerId);
                        //On the bench now: the substitute, or - once he is on - the player he replaced.
                        const benched = isOn && off ? off : on;
                        const other = isOn ? on : off;
                        const from = off ? POSITION[off.position] ?? off.position : null;
                        const to = POSITION[on.position] ?? on.position;
                        return (
                            <div
                                key={on.playerId}
                                className={`lineups__bench-item${benched.playerId === highlightedPlayerId ? " is-highlighted" : ""}`}
                                onMouseEnter={() => onHoverPlayer(benched.playerId)}
                                onMouseLeave={() => onHoverPlayer(null)}
                            >
                                <button
                                    type="button"
                                    className="lineups__bench-open"
                                    title={PLAYER_GESTURES}
                                    {...playerHandlers(
                                        () => onSelectPlayer(benched.playerId),
                                        () => onOpenPlayer(benched.playerId),
                                        () => onBenchPlayer?.(benched.playerId)
                                    )}
                                    onFocus={() => onHoverPlayer(benched.playerId)}
                                    onBlur={() => onHoverPlayer(null)}
                                >
                                    <svg width={BENCH_R * 2 + 4} height={BENCH_R * 2 + 4} aria-hidden="true">
                                        <g transform={`translate(${BENCH_R + 2},${BENCH_R + 2})`}>{glyph(benched, BENCH_R, !benched.isStarting)}</g>
                                    </svg>
                                    <span className="lineups__bench-text">
                                        <span>
                                            <b>{minuteText(sub)}</b> {shortName(benched.name)}
                                            {isOn && <span className="lineups__muted"> (off)</span>}
                                        </span>
                                        {other && (
                                            <span className="lineups__muted">
                                                <b className="lineups__change">
                                                    {from} → {to}
                                                </b>{" "}
                                                {isOn ? "by" : "for"} {shortName(other.name)}
                                            </span>
                                        )}
                                    </span>
                                </button>
                                {off && (
                                    <button
                                        type="button"
                                        className="lineups__swap"
                                        aria-pressed={isOn}
                                        title={isOn ? `Put ${shortName(off.name)} back on` : `Bring ${shortName(on.name)} on for ${shortName(off.name)}`}
                                        onClick={() => toggle(change)}
                                    >
                                        {isOn ? "Undo" : "Bring on"}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
