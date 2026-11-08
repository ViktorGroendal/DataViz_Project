import { useEffect, useState } from "react";
import type { Match } from "../../../types/Match";
import type { MatchIncident, MatchPlayer, MatchShot, PlayerSeason, PlayerStatKey } from "../../../types/MatchDetail";
import { MatchDetailAccessor } from "../../../data/MatchDetailAccessor";
import { PopupWindow, type Crumb } from "../shared/PopupWindow";
import { inkOn, minuteText, SHOT_LABEL, SHOT_RESULTS, summariseShots } from "./matchVisuals";
import { ShotMap } from "./ShotMap";
import { ShotLegendGlyph } from "./shotMarks";

//The "details" level of the drill-down: Overview -> match -> PLAYER.
//Opens INSIDE the match window, so the match stays as context behind it.
//
//It answers "what did this player do in this match?" - involvements
//(goals, assists, cards, substitution), his shots on the same pitch
//encoding as the match window, and his match stats. Numbers on their own
//don't say whether a match was good FOR HIM, so key stats are compared with
//the rest of his season, per 90 minutes, as bullet bars (Few's bullet
//graph): the bar is this match, the tick his season average - one shared
//baseline per stat, read by length/position (Cleveland & McGill).

const POSITION_NAME: Record<string, string> = { G: "Goalkeeper", D: "Defender", M: "Midfielder", F: "Forward" };

interface StatDef {
    key: PlayerStatKey;
    label: string;
    decimals?: number;
}

//What to compare depends on the role.
const COMPARE_OUTFIELD: StatDef[] = [
    { key: "xg", label: "xG", decimals: 2 },
    { key: "total_shots", label: "Shots" },
    { key: "xa", label: "xA (expected assists)", decimals: 2 },
    { key: "chances_created", label: "Chances created" },
    { key: "touches", label: "Touches" },
    { key: "touches_opposition_box", label: "Touches in opp. box" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "successful_dribbles", label: "Successful dribbles" },
    { key: "tackles_won", label: "Tackles won" },
    { key: "interceptions", label: "Interceptions" },
    { key: "recoveries", label: "Recoveries" },
    { key: "duels_won", label: "Duels won" },
];

const COMPARE_KEEPER: StatDef[] = [
    { key: "saves", label: "Saves" },
    { key: "xgot_faced", label: "xGOT faced", decimals: 2 },
    { key: "goals_prevented", label: "Goals prevented", decimals: 2 },
    { key: "goals_conceded", label: "Goals conceded" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "accurate_long_balls", label: "Accurate long balls" },
    { key: "touches", label: "Touches" },
    { key: "recoveries", label: "Recoveries" },
];

//Full match stats, grouped.
const GROUPS: { title: string; stats: StatDef[]; keeper?: boolean }[] = [
    {
        title: "Attacking",
        stats: [
            { key: "goals", label: "Goals" },
            { key: "assists", label: "Assists" },
            { key: "total_shots", label: "Shots" },
            { key: "shots_on_target", label: "On target" },
            { key: "xg", label: "xG", decimals: 2 },
            { key: "xa", label: "xA", decimals: 2 },
            { key: "chances_created", label: "Chances created" },
            { key: "touches_opposition_box", label: "Touches in opp. box" },
            { key: "successful_dribbles", label: "Successful dribbles" },
        ],
    },
    {
        title: "Passing & possession",
        stats: [
            { key: "touches", label: "Touches" },
            { key: "accurate_passes", label: "Accurate passes" },
            { key: "total_passes", label: "Passes attempted" },
            { key: "accurate_passes_percent", label: "Pass accuracy %" },
            { key: "final_third_passes", label: "Final-third passes" },
            { key: "accurate_crosses", label: "Accurate crosses" },
            { key: "accurate_long_balls", label: "Accurate long balls" },
            { key: "dispossessed", label: "Dispossessed" },
        ],
    },
    {
        title: "Defending",
        stats: [
            { key: "tackles_won", label: "Tackles won" },
            { key: "interceptions", label: "Interceptions" },
            { key: "recoveries", label: "Recoveries" },
            { key: "clearances", label: "Clearances" },
            { key: "blocks", label: "Blocks" },
            { key: "duels_won", label: "Duels won" },
            { key: "duels_lost", label: "Duels lost" },
            { key: "aerial_duels_won", label: "Aerials won" },
            { key: "fouls_committed", label: "Fouls committed" },
            { key: "was_fouled", label: "Was fouled" },
        ],
    },
    {
        title: "Goalkeeping",
        keeper: true,
        stats: [
            { key: "saves", label: "Saves" },
            { key: "goals_conceded", label: "Goals conceded" },
            { key: "xgot_faced", label: "xGOT faced", decimals: 2 },
            { key: "goals_prevented", label: "Goals prevented", decimals: 2 },
        ],
    },
];

const MIN_RELIABLE_MINUTES = 30;

function format(value: number | undefined, decimals = 0): string {
    return value === undefined ? "–" : value.toFixed(decimals);
}

interface Props {
    player: MatchPlayer;
    match: Match;
    teamName: string;
    colour: string;
    incidents: MatchIncident[];
    shots: MatchShot[];
    //Breadcrumb up to (and including) the match window.
    parentCrumbs: Crumb[];
    onClose: () => void;
    //The bench: is this performance on it, and toggle it.
    benched?: boolean;
    onToggleBench?: () => void;
}

export function PlayerWindow({
    player,
    match,
    teamName,
    colour,
    incidents,
    shots,
    parentCrumbs,
    onClose,
    benched = false,
    onToggleBench,
}: Props) {
    const [season, setSeason] = useState<{ id: string; data: PlayerSeason | null } | null>(null);

    useEffect(() => {
        let cancelled = false;
        new MatchDetailAccessor().getPlayerSeason(player.playerId).then(data => {
            if (!cancelled) {
                setSeason({ id: player.playerId, data });
            }
        });
        return () => {
            cancelled = true;
        };
    }, [player.playerId]);

    const profile = season?.id === player.playerId ? season.data : null;
    const fullName = profile ? `${profile.firstName} ${profile.secondName}` : player.name;
    const isKeeper = player.position === "G";
    const stats = player.stats ?? {};
    const minutes = stats.minutes_played ?? 0;

    const involvements = incidents.filter(
        incident => incident.playerId === player.playerId || incident.otherPlayerId === player.playerId
    );
    const playerShots = shots.filter(shot => shot.playerId === player.playerId);
    const shotSummary = summariseShots(playerShots);
    const opponent = player.teamSide === "home" ? match.away : match.home;

    const appearance = player.isStarting
        ? player.finishMin !== null && player.finishMin < 88
            ? `Started, off at ${Math.round(player.finishMin)}'`
            : "Started"
        : player.startMin !== null && minutes > 0
        ? `Came on at ${Math.round(player.startMin)}'`
        : "Did not play";

    return (
        <PopupWindow
            nested
            crumbs={[...parentCrumbs, { label: player.name }]}
            label={`Player: ${fullName}`}
            onClose={onClose}
            actions={
                onToggleBench && (
                    <button
                        type="button"
                        className="popup-window__bench-button"
                        aria-pressed={benched}
                        onClick={onToggleBench}
                        title="Keep this performance on the bench (or Cmd/Ctrl-click the player)"
                    >
                        {benched ? "On the bench ✓" : "Put on bench"}
                    </button>
                )
            }
        >
            <div className="player-window">
                <header className="player-window__header">
                    <span className="player-window__shirt" style={{ background: colour, color: inkOn(colour) }}>
                        {player.jersey ?? ""}
                    </span>
                    <div className="player-window__identity">
                        <div className="player-window__name">{fullName}</div>
                        <div className="player-window__meta">
                            <img src={`/svg-logos/clubs/${teamName}.svg`} alt="" />
                            {teamName} · {profile?.positionName || POSITION_NAME[player.position] || player.position}
                            {profile ? ` · ${profile.appearances} apps (${profile.starts} starts) this season` : ""}
                        </div>
                        <div className="player-window__meta">
                            vs {opponent.teamName}, GW {match.gameweek} · {appearance} · {Math.round(minutes)} min
                        </div>
                    </div>
                    {player.rating !== null && (
                        <div className="player-window__rating" title="Match rating (data source)">
                            <span>{player.rating.toFixed(1)}</span>
                            <small>rating</small>
                        </div>
                    )}
                </header>

                <div className="player-window__columns">
                    <div className="player-window__column">
                        <section>
                            <h4 className="player-window__heading">In this match</h4>
                            {involvements.length === 0 ? (
                                <p className="player-window__muted">No goals, assists, cards or substitutions.</p>
                            ) : (
                                <ul className="player-window__events">
                                    {involvements.map((incident, i) => (
                                        <li key={i}>
                                            <span className="player-window__minute">{minuteText(incident)}</span>
                                            {describeInvolvement(incident, player.playerId)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        {playerShots.length > 0 && (
                            <section>
                                <h4 className="player-window__heading">
                                    Shots <span className="player-window__muted">· xG {shotSummary.xg.toFixed(2)}</span>
                                </h4>
                                <div className="player-window__shot-legend">
                                    {SHOT_RESULTS.filter(result => shotSummary[result] > 0).map(result => (
                                        <span key={result}>
                                            <ShotLegendGlyph result={result} /> {SHOT_LABEL[result]} {shotSummary[result]}
                                        </span>
                                    ))}
                                </div>
                                <ShotMap shots={playerShots} width={300} highlightedPlayerId={null} />
                            </section>
                        )}

                        <section>
                            <h4 className="player-window__heading">Match stats</h4>
                            {player.stats === null ? (
                                <p className="player-window__muted">No stats (unused substitute).</p>
                            ) : (
                                <div className="player-window__groups">
                                    {GROUPS.filter(group => !group.keeper || isKeeper).map(group => (
                                        <div key={group.title}>
                                            <div className="player-window__group-title">{group.title}</div>
                                            <dl className="player-window__stats">
                                                {group.stats.map(stat => (
                                                    <div key={stat.key}>
                                                        <dt>{stat.label}</dt>
                                                        <dd>{format(stats[stat.key], stat.decimals)}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    <div className="player-window__column">
                        <section>
                            <h4 className="player-window__heading">
                                This match vs his season <span className="player-window__muted">· per 90 minutes</span>
                            </h4>
                            {player.stats === null || minutes === 0 ? (
                                <p className="player-window__muted">He didn't play in this match.</p>
                            ) : !profile ? (
                                <p className="player-window__muted">Loading season…</p>
                            ) : (
                                <SeasonComparison
                                    defs={isKeeper ? COMPARE_KEEPER : COMPARE_OUTFIELD}
                                    match={stats}
                                    minutes={minutes}
                                    season={profile}
                                    colour={colour}
                                />
                            )}
                        </section>
                    </div>
                </div>
            </div>
        </PopupWindow>
    );
}

function describeInvolvement(incident: MatchIncident, playerId: string) {
    if (incident.type === "goal") {
        if (incident.playerId === playerId) {
            const kind = incident.detail === "penalty" ? " (penalty)" : incident.detail === "ownGoal" ? " (own goal)" : "";
            const assist = incident.otherPlayerName ? `, assisted by ${incident.otherPlayerName}` : "";
            return `Goal${kind}${assist} · ${incident.homeScore}–${incident.awayScore}`;
        }
        return `Assist for ${incident.playerName} · ${incident.homeScore}–${incident.awayScore}`;
    }
    if (incident.type === "card") {
        return incident.detail === "yellow" ? "Yellow card" : incident.detail === "yellowRed" ? "Second yellow (sent off)" : "Red card";
    }
    return incident.playerId === playerId
        ? `Came on${incident.otherPlayerName ? ` for ${incident.otherPlayerName}` : ""}`
        : `Substituted${incident.playerName ? `, replaced by ${incident.playerName}` : ""}`;
}

//Bullet bars: this match per 90 (bar) vs the rest of his season per 90
//(tick). "Rest of season" excludes this match, so the comparison is fair.
function SeasonComparison({
    defs,
    match,
    minutes,
    season,
    colour,
}: {
    defs: StatDef[];
    match: Partial<Record<PlayerStatKey, number>>;
    minutes: number;
    season: PlayerSeason;
    colour: string;
}) {
    const restMinutes = (season.totals.minutes_played ?? 0) - minutes;
    const per90 = (value: number, mins: number) => (mins > 0 ? (value * 90) / mins : 0);

    if (restMinutes < 90) {
        return <p className="player-window__muted">Not enough other minutes this season to compare with.</p>;
    }

    return (
        <div className="bullet-list">
            {minutes < MIN_RELIABLE_MINUTES && (
                <p className="player-window__note">
                    Only {Math.round(minutes)} minutes in this match - per-90 values from so little time swing a lot.
                </p>
            )}
            {defs.map(def => {
                const matchValue = per90(match[def.key] ?? 0, minutes);
                const seasonValue = per90((season.totals[def.key] ?? 0) - (match[def.key] ?? 0), restMinutes);
                const low = Math.min(0, matchValue, seasonValue);
                const high = Math.max(matchValue, seasonValue, 0.0001) * 1.15;
                const pos = (value: number) => `${((value - low) / (high - low)) * 100}%`;
                const decimals = def.decimals ?? 1;
                return (
                    <div key={def.key} className="bullet">
                        <div className="bullet__label">{def.label}</div>
                        <div className="bullet__track">
                            {low < 0 && <span className="bullet__zero" style={{ left: pos(0) }} />}
                            <span
                                className="bullet__bar"
                                style={{
                                    left: pos(Math.min(0, matchValue)),
                                    width: `${(Math.abs(matchValue) / (high - low)) * 100}%`,
                                    background: colour,
                                }}
                            />
                            <span className="bullet__tick" style={{ left: pos(seasonValue) }} />
                        </div>
                        <div className="bullet__values">
                            <strong>{matchValue.toFixed(decimals)}</strong>
                            <span className="player-window__muted"> vs {seasonValue.toFixed(decimals)}</span>
                        </div>
                    </div>
                );
            })}
            <div className="bullet-list__key">
                <span>
                    <i className="bullet-list__key-bar" style={{ background: colour }} /> this match
                </span>
                <span>
                    <i className="bullet-list__key-tick" /> rest of his season
                </span>
            </div>
        </div>
    );
}
