import { useEffect, useMemo, useState } from "react";
import type { Match } from "../../../types/Match";
import type { MatchDetail, MatchIncident, MatchPlayer, MatchShot, MomentumPoint, PlayerSeason, PlayerStatKey } from "../../../types/MatchDetail";
import { MatchDetailAccessor } from "../../../data/MatchDetailAccessor";
import { MatchAccessor } from "../../../data/MatchAccessor";
import { axesOf } from "../../../data/matchGlyphs";
import { PopupWindow, type Crumb } from "../shared/PopupWindow";
import { lineColour } from "../shared/matchColours";
import { useElementSize } from "../shared/useElementSize";
import { XgSizeKey } from "../shared/XgSizeKey";
import { ChartLegend, LegendGroup, LegendItem } from "../shared/ChartLegend";
import { inkOn, minuteText, SHOT_LABEL, SHOT_RESULTS, summariseShots } from "./matchVisuals";
import { onPitchSpan, shotX } from "./matchEvents";
import { ShotLegendGlyph } from "./shotMarks";
import { StarGlyph } from "./StarGlyph";
import { PlayerTimeline } from "./PlayerTimeline";
import { PlayerShots } from "./PlayerShots";
import { PlayerSeasonStrips, type SeasonRow } from "./PlayerSeasonStrips";
import { PlayerTeamShare, type ShareRow } from "./PlayerTeamShare";

//The "details" level of the drill-down: Overview -> match -> PLAYER.
//Opens INSIDE the match window, so the match stays as context behind it.
//It answers "what did this player do in this match, and was it a big match
//FOR HIM?", top to bottom:
//- Header: who, when, how long - and the same star glyph he has on the
//  lineup pitch, larger and labelled (the view you came from stays
//  recognisable, consistency Lecture04 s44/46).
//- His match, minute by minute (PlayerTimeline): his team's momentum, his
//  time on the pitch, his shots and his events on the match window's
//  minute axis.
//- His shots (PlayerShots): the match window's two linked shot views for
//  him, with his other shots of the season as grey context; a keeper gets
//  the shots he faced.
//- His share of the team (PlayerTeamShare): part-to-whole of the team's
//  totals in this match.
//- This match in his season (PlayerSeasonStrips): every other match of his
//  season as grey dots per stat, this match picked out.
//Raw match values throughout - no per-90 scaling - and a value the data
//doesn't have is shown as missing, never as 0.

const POSITION_NAME: Record<string, string> = { G: "Goalkeeper", D: "Defender", M: "Midfielder", F: "Forward" };

interface StatDef {
    key: PlayerStatKey;
    label: string;
    decimals?: number;
}

//"This match in his season": what to compare depends on the role.
const SEASON_OUTFIELD: StatDef[] = [
    { key: "xg", label: "xG", decimals: 2 },
    { key: "total_shots", label: "Shots" },
    { key: "xa", label: "xA", decimals: 2 },
    { key: "chances_created", label: "Chances created" },
    { key: "touches", label: "Touches" },
    { key: "touches_opposition_box", label: "Touches in opp. box" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "successful_dribbles", label: "Successful dribbles" },
    { key: "duels_won", label: "Duels won" },
    { key: "tackles_won", label: "Tackles won" },
    { key: "interceptions", label: "Interceptions" },
    { key: "recoveries", label: "Recoveries" },
    { key: "defensive_contributions", label: "Def. contributions" },
];

const SEASON_KEEPER: StatDef[] = [
    { key: "saves", label: "Saves" },
    { key: "goals_conceded", label: "Goals conceded" },
    { key: "xgot_faced", label: "xGOT faced", decimals: 2 },
    { key: "goals_prevented", label: "Goals prevented", decimals: 2 },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "accurate_long_balls", label: "Accurate long balls" },
    { key: "recoveries", label: "Recoveries" },
];

//"His share of the team": counts that add up over a team.
const SHARE_OUTFIELD: StatDef[] = [
    { key: "total_shots", label: "Shots" },
    { key: "xg", label: "xG", decimals: 2 },
    { key: "xa", label: "xA", decimals: 2 },
    { key: "chances_created", label: "Chances created" },
    { key: "touches", label: "Touches" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "duels_won", label: "Duels won" },
    { key: "defensive_contributions", label: "Def. contributions" },
];

const SHARE_KEEPER: StatDef[] = [
    { key: "touches", label: "Touches" },
    { key: "accurate_passes", label: "Accurate passes" },
    { key: "accurate_long_balls", label: "Accurate long balls" },
    { key: "recoveries", label: "Recoveries" },
];

function format(value: number | undefined, decimals = 0): string {
    return value === undefined ? "–" : value.toFixed(decimals);
}

const statOf = (player: MatchPlayer, key: PlayerStatKey): number | null => {
    const value = player.stats?.[key];
    return value === undefined || value === null || !Number.isFinite(value) ? null : value;
};

//Every appearance (minutes > 0) of every player in the season, built once.
interface Appearance {
    matchIndex: number;
    label: string;
    player: MatchPlayer;
    shots: MatchShot[];
}
let appearancesPromise: Promise<Map<string, Appearance[]>> | null = null;

function loadAppearances(): Promise<Map<string, Appearance[]>> {
    appearancesPromise ??= Promise.all([new MatchDetailAccessor().getAllMatchDetails(), new MatchAccessor().getMatches()]).then(
        ([details, matches]: [Map<number, MatchDetail>, Match[]]) => {
            const byIndex = new Map(matches.map(m => [m.index, m]));
            const out = new Map<string, Appearance[]>();
            for (const [matchIndex, detail] of details) {
                const m = byIndex.get(matchIndex);
                for (const player of detail.players) {
                    if (!player.stats || !(player.stats.minutes_played ?? 0)) {
                        continue;
                    }
                    const home = player.teamSide === "home";
                    const label = m ? `GW${m.gameweek} vs ${home ? m.away.shortName : m.home.shortName} (${home ? "H" : "A"})` : `Match ${matchIndex}`;
                    const list = out.get(player.playerId) ?? [];
                    list.push({ matchIndex, label, player, shots: detail.shots.filter(shot => shot.playerId === player.playerId) });
                    out.set(player.playerId, list);
                }
            }
            return out;
        }
    );
    return appearancesPromise;
}

interface Props {
    player: MatchPlayer;
    match: Match;
    teamName: string;
    colour: string;
    incidents: MatchIncident[];
    shots: MatchShot[];
    //Everyone in this match (for the team totals).
    players: MatchPlayer[];
    momentum: MomentumPoint[];
    //His star glyph values (as on the lineup pitch), or null while loading.
    glyph: (number | null)[] | null;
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
    players,
    momentum,
    glyph,
    parentCrumbs,
    onClose,
    benched = false,
    onToggleBench,
}: Props) {
    const [season, setSeason] = useState<{ id: string; data: PlayerSeason | null } | null>(null);
    const [appearances, setAppearances] = useState<Map<string, Appearance[]> | null>(null);
    const [shotsRef, { width: shotsWidth }] = useElementSize<HTMLDivElement>();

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

    useEffect(() => {
        let cancelled = false;
        loadAppearances().then(map => {
            if (!cancelled) {
                setAppearances(map);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const profile = season?.id === player.playerId ? season.data : null;
    const fullName = profile ? `${profile.firstName} ${profile.secondName}` : player.name;
    const isKeeper = player.position === "G";
    const stats = player.stats ?? {};
    const minutes = stats.minutes_played ?? 0;
    const played = player.stats !== null && minutes > 0;
    const ink = lineColour(colour, "#fcfcfb");

    const involvements = incidents.filter(
        incident => incident.playerId === player.playerId || incident.otherPlayerId === player.playerId
    );
    const opponent = player.teamSide === "home" ? match.away : match.home;
    const span = onPitchSpan(player, incidents);

    //Outfield: his shots. Keeper: the opponent's shots while he was on.
    const shownShots = isKeeper
        ? span.from === null
            ? []
            : shots.filter(shot => {
                  const shooter = players.find(p => p.playerId === shot.playerId);
                  const x = shotX(shot);
                  return shooter && shooter.teamSide !== player.teamSide && x >= span.from! && x <= span.to;
              })
        : shots.filter(shot => shot.playerId === player.playerId);
    const shotSummary = summariseShots(shownShots);

    const mine = appearances?.get(player.playerId) ?? null;
    const others = useMemo(() => (mine ?? []).filter(a => a.matchIndex !== match.index), [mine, match.index]);
    const context = isKeeper ? [] : others.flatMap(a => a.shots);

    const seasonRows: SeasonRow[] = (isKeeper ? SEASON_KEEPER : SEASON_OUTFIELD).map(def => ({
        label: def.label,
        decimals: def.decimals ?? 0,
        current: statOf(player, def.key),
        others: others.flatMap(a => {
            const value = statOf(a.player, def.key);
            return value === null ? [] : [{ value, label: a.label }];
        }),
    }));

    const team = players.filter(p => p.teamSide === player.teamSide && p.stats !== null);
    const shareRows: ShareRow[] = (isKeeper ? SHARE_KEEPER : SHARE_OUTFIELD).flatMap(def => {
        const his = statOf(player, def.key);
        if (his === null) {
            return [];
        }
        const total = team.reduce((sum, p) => sum + (statOf(p, def.key) ?? 0), 0);
        return [{ label: def.label, decimals: def.decimals ?? 0, his, team: total }];
    });

    const appearance = span.cameOn
        ? `Came on ${minuteText(span.cameOn)}`
        : player.isStarting
        ? span.wentOff
            ? `Started, ${span.wentOff.type === "card" ? "sent off" : "off"} ${minuteText(span.wentOff)}`
            : "Started"
        : "Did not play";
    const axes = axesOf(player);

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
                            <img src={`${import.meta.env.BASE_URL}svg-logos/clubs/${teamName}.svg`} alt="" />
                            {teamName} · {profile?.positionName || POSITION_NAME[player.position] || player.position}
                            {profile ? ` · ${profile.appearances} apps (${profile.starts} starts) this season` : ""}
                        </div>
                        <div className="player-window__meta">
                            vs {opponent.teamName}, GW {match.gameweek} · {appearance} · {Math.round(minutes)} min
                        </div>
                        {involvements.length > 0 && (
                            <ul className="player-window__events">
                                {involvements.map((incident, i) => (
                                    <li key={i}>
                                        <span className="player-window__minute">{minuteText(incident)}</span>
                                        {describeInvolvement(incident, player.playerId)}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    {played && glyph && (
                        <figure className="player-window__glyph" title="His star glyph from the lineup pitch">
                            <svg width={300} height={128} viewBox="-150 -64 300 128" role="img" aria-label="Star glyph">
                                <StarGlyph values={glyph} radius={40} colour={ink} labels={axes.map(a => a.label)} />
                            </svg>
                            <figcaption>
                                {axes.map((axis, i) => (
                                    <span key={axis.key}>
                                        {axis.label} {format(statOf(player, axis.key) ?? undefined, axis.key === "xg" || axis.key === "xa" || axis.key === "xgot_faced" || axis.key === "goals_prevented" ? 2 : 0)}
                                        {i < axes.length - 1 ? " · " : ""}
                                    </span>
                                ))}
                            </figcaption>
                        </figure>
                    )}
                    {player.rating !== null && (
                        <div className="player-window__rating" title="Match rating (data source)">
                            <span>{player.rating.toFixed(1)}</span>
                            <small>rating</small>
                        </div>
                    )}
                </header>

                {!played ? (
                    <p className="player-window__muted">He didn&rsquo;t play in this match (unused substitute).</p>
                ) : (
                    <>
                        <section>
                            <h4 className="player-window__heading">
                                His match, minute by minute
                            </h4>
                            <PlayerTimeline player={player} incidents={incidents} shots={shownShots} facing={isKeeper} momentum={momentum} ink={ink} colour={colour} />
                        </section>

                        <div className="player-window__columns">
                            <section ref={shotsRef}>
                                <h4 className="player-window__heading">
                                    {isKeeper ? "Shots he faced" : "His shots"}{" "}
                                    <span className="player-window__muted">
                                        · {shownShots.length} shot{shownShots.length === 1 ? "" : "s"}, xG {shotSummary.xg.toFixed(2)}
                                    </span>
                                </h4>
                                {shownShots.length === 0 ? (
                                    <p className="player-window__muted">{isKeeper ? "No shots against him while he was on." : "No shots in this match."}</p>
                                ) : (
                                    <>
                                        {shotsWidth > 0 && <PlayerShots shots={shownShots} context={context} width={shotsWidth} />}
                                        <ChartLegend>
                                            <LegendGroup>
                                                {SHOT_RESULTS.filter(result => shotSummary[result] > 0).map(result => (
                                                    <LegendItem key={result} swatch={<ShotLegendGlyph result={result} />}>
                                                        {SHOT_LABEL[result]} {shotSummary[result]}
                                                    </LegendItem>
                                                ))}
                                                {!isKeeper && context.length > 0 && (
                                                    <LegendItem
                                                        swatch={
                                                            <svg width={8} height={8} aria-hidden="true">
                                                                <circle cx={4} cy={4} r={2} fill="#8a8984" />
                                                            </svg>
                                                        }
                                                    >
                                                        his other shots this season ({context.length})
                                                    </LegendItem>
                                                )}
                                            </LegendGroup>
                                            <XgSizeKey />
                                        </ChartLegend>
                                    </>
                                )}
                            </section>

                            <section>
                                <h4 className="player-window__heading">
                                    His share of the team
                                </h4>
                                {shareRows.length === 0 ? (
                                    <p className="player-window__muted">No stats recorded.</p>
                                ) : (
                                    <PlayerTeamShare rows={shareRows} ink={ink} team={player.teamSide === "home" ? match.home.shortName : match.away.shortName} />
                                )}
                            </section>
                        </div>

                        <section>
                            <h4 className="player-window__heading">
                                This match in his season
                            </h4>
                            {!mine ? (
                                <p className="player-window__muted">Loading his season…</p>
                            ) : (
                                <PlayerSeasonStrips rows={seasonRows} ink={ink} />
                            )}
                        </section>
                    </>
                )}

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
