import { benchHandlers } from "../shared/benchGesture";
import type { MatchIncident, MatchPlayer, Side } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { HOVER_ACCENT, inkOn, minuteText, shortName } from "./matchVisuals";
import { PitchMarkings } from "./Pitch";
import { pitchScale } from "./pitchScale";

//Both lineups on two pitches side by side, both attacking upwards.
//
//Toggle: FORMATION (the starting XI in its announced shape, from the lineup
//order: goalkeeper, then each line right -> left) vs AVERAGE POSITION (where
//each player actually was on average, substitutes included). Switching
//animates every player from one position to the other (Tominski & Schumann
//4.3.2: animated feedback keeps the mental map), so the movement itself
//shows how the real shape differed from the nominal one.
//
//Hover a player to highlight their involvements everywhere in the match
//window (shots, goals, cards, substitutions); click to open their profile.

export type LineupMode = "formation" | "average";

const STARTER_R = 11;
const SUB_R = 8.5;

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

export function LineupPitches({
    players,
    incidents,
    home,
    away,
    mode,
    onModeChange,
    highlightedPlayerId,
    onHoverPlayer,
    onSelectPlayer,
    onBenchPlayer,
}: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const pitchWidth = Math.max(160, Math.min(300, (width - 32) / 2));

    return (
        <div className="lineups">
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
            <div ref={ref} className="lineups__pitches">
                {width > 0 &&
                    [home, away].map(team => (
                        <TeamLineup
                            key={team.side}
                            team={team}
                            players={players.filter(player => player.teamSide === team.side)}
                            substitutions={incidents.filter(
                                incident => incident.type === "substitution" && incident.teamSide === team.side
                            )}
                            width={pitchWidth}
                            mode={mode}
                            highlightedPlayerId={highlightedPlayerId}
                            onHoverPlayer={onHoverPlayer}
                            onSelectPlayer={onSelectPlayer}
                            onBenchPlayer={onBenchPlayer}
                        />
                    ))}
            </div>
        </div>
    );
}

function TeamLineup({
    team,
    players,
    substitutions,
    width,
    mode,
    highlightedPlayerId,
    onHoverPlayer,
    onSelectPlayer,
    onBenchPlayer,
}: {
    team: Team;
    players: MatchPlayer[];
    substitutions: MatchIncident[];
    width: number;
    mode: LineupMode;
    highlightedPlayerId: string | null;
    onHoverPlayer: (playerId: string | null) => void;
    onSelectPlayer: (playerId: string) => void;
    onBenchPlayer?: (playerId: string) => void;
}) {
    const scale = pitchScale(width, false);
    const starters = players.filter(player => player.isStarting);
    const lines = Math.max(0, ...starters.map(player => (player.line ?? 0) + 1));
    const formation = starters[0]?.formation ?? "";
    const played = (player: MatchPlayer) => player.avgDepth !== null && player.avgAcross !== null;
    const cameOn = players.filter(player => !player.isStarting && played(player));
    const unused = players.filter(player => !player.isStarting && !played(player) && !player.stats?.minutes_played);
    const ink = inkOn(team.colour);

    //Starters on top of substitutes; the highlighted player on top of all.
    const onPitch = [...cameOn, ...starters].sort(
        (a, b) => Number(a.playerId === highlightedPlayerId) - Number(b.playerId === highlightedPlayerId)
    );

    return (
        <div className="lineups__team" style={{ width }}>
            <div className="lineups__head">
                <img src={`/svg-logos/clubs/${team.teamName}.svg`} alt="" />
                <span className="lineups__name">{team.shortName}</span>
                <span className="lineups__formation">{formation}</span>
            </div>
            <svg width={scale.width} height={scale.height} className="lineups__svg">
                <PitchMarkings scale={scale} />
                {onPitch.map(player => {
                    const spot = formationSpot(player, lines);
                    const average = played(player) ? { depth: player.avgDepth!, across: player.avgAcross! } : spot;
                    const position = mode === "formation" ? spot ?? average : average ?? spot;
                    if (!position) {
                        return null;
                    }
                    //Substitutes have no formation slot: they fade out in
                    //formation mode (listed under the pitch instead).
                    const visible = mode === "average" || player.isStarting;
                    const isHighlighted = player.playerId === highlightedPlayerId;
                    const faded = highlightedPlayerId !== null && !isHighlighted;
                    const r = player.isStarting ? STARTER_R : SUB_R;
                    return (
                        <g
                            key={player.playerId}
                            className="lineups__player"
                            style={{
                                transform: `translate(${scale.x(position.across)}px, ${scale.y(position.depth)}px)`,
                                opacity: visible ? (faded ? 0.3 : 1) : 0,
                                pointerEvents: visible ? "auto" : "none",
                            }}
                            onMouseEnter={() => onHoverPlayer(player.playerId)}
                            onMouseLeave={() => onHoverPlayer(null)}
                            {...benchHandlers(
                                () => onSelectPlayer(player.playerId),
                                () => onBenchPlayer?.(player.playerId)
                            )}
                        >
                            <title>{`${player.name}${player.jersey !== null ? ` (#${player.jersey})` : ""}`}</title>
                            {isHighlighted && <circle r={r + 4} fill="none" stroke={HOVER_ACCENT} strokeWidth={3} />}
                            <circle
                                r={r}
                                fill={team.colour}
                                className={player.isStarting ? "lineups__dot" : "lineups__dot lineups__dot--sub"}
                            />
                            <text className="lineups__number" dy="0.35em" textAnchor="middle" fill={ink}>
                                {player.jersey ?? ""}
                            </text>
                            <text className="lineups__label" y={r + 10} textAnchor="middle">
                                {shortName(player.name)}
                            </text>
                        </g>
                    );
                })}
            </svg>

            <div className="lineups__bench">
                {substitutions.length > 0 && (
                    <div>
                        <span className="lineups__bench-title">Substitutions</span>
                        {substitutions.map((sub, i) => (
                            <button
                                key={i}
                                type="button"
                                className={`lineups__bench-item${sub.playerId === highlightedPlayerId ? " is-highlighted" : ""}`}
                                onMouseEnter={() => onHoverPlayer(sub.playerId)}
                                onMouseLeave={() => onHoverPlayer(null)}
                                {...benchHandlers(
                                    () => sub.playerId && onSelectPlayer(sub.playerId),
                                    () => sub.playerId && onBenchPlayer?.(sub.playerId)
                                )}
                            >
                                {minuteText(sub)} {sub.playerName}
                                {sub.otherPlayerName ? <span className="lineups__muted"> for {sub.otherPlayerName}</span> : null}
                            </button>
                        ))}
                    </div>
                )}
                {unused.length > 0 && (
                    <div className="lineups__muted">
                        <span className="lineups__bench-title">Unused</span> {unused.map(player => shortName(player.name)).join(", ")}
                    </div>
                )}
            </div>
        </div>
    );
}
