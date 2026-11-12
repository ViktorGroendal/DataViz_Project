import * as d3 from "d3";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Match } from "../../types/Match";
import type { MatchDetail, MatchIncident, PlayerStatKey } from "../../types/MatchDetail";
import { MAX_COMPARE, type BenchedPerformance } from "../../data/bench";
import type { FilterData, MatchFacts, PerformanceFacts } from "../../data/matchFilters";
import { MatchDetailAccessor } from "../../data/MatchDetailAccessor";
import { goalMeaning, goalsInOrder, winningGoalOf } from "../../data/gameState";
import { PopupWindow } from "./shared/PopupWindow";
import { ordinal } from "./shared/matchStanding";
import { COMPARE_ITEMS, dimClass, type CompareItem } from "./comparison/compareItems";
import { ItemBadge } from "./comparison/ItemMark";
import { distribution, goalGrid, type Distribution } from "./comparison/seasonContext";
import { matchClock, minuteText, type ClockEvent } from "./comparison/matchClock";
import { GameStateOverlay, GameStateTimelines, type TimelineMark, type TimelineRow } from "./comparison/GameStateTimelines";
import { SeasonStrips, type StripGroup } from "./comparison/SeasonStrips";
import { MomentumCompare } from "./comparison/MomentumCompare";
import { GoalMouthCompare } from "./comparison/GoalMouthCompare";
import { GOAL_HEIGHT_M } from "./shared/goalDimensions";
import "./ComparisonWindow.css";

//Comparison of benched performances (or matches), opened from the bench.
//
//The focus is the compared items against EACH OTHER; the rest of the season
//is only context and is always grey (Lecture04 s47). Views, top to bottom:
//
//Performances
//- What happened: the game-state timelines of all performances on ONE plot
//  (superposed for direct comparison) with his goals / assists and his
//  minutes, and the match context in a table under it (opponent and
//  positions after GW g−1, result, comeback, derby). From 4 items the
//  timelines become compact event rows.
//- Stats against the season: season strips in the stats' own units, set
//  against all outfield performances (keepers only against keepers).
//
//Matches
//- How the score developed (score-state timelines on one plot + a table
//  of match facts), momentum (superposed for two, small multiples from
//  three), match stats against all 380 matches, and where the on-target
//  shots went - also for performances, the player's own shots.
//
//Fixed rules: no radial charts, no per-90 scaling, missing is shown as
//missing (never 0), keepers only against keepers, and there is no combined
//"impressiveness" score. Items are told apart by letter + shape + colour
//(./comparison/compareItems.tsx). Hovering an item anywhere highlights it in
//every view and dims the others (linking).

const formatDate = d3.timeFormat("%-d %b %Y");

type StatKey = PlayerStatKey | "rating";

const OUTFIELD_GROUPS: [string, [StatKey, string, number][]][] = [
    [
        "Summary",
        [
            ["rating", "Rating", 1],
            ["minutes_played", "Minutes played", 0],
        ],
    ],
    [
        "Attacking",
        [
            ["goals", "Goals", 0],
            ["assists", "Assists", 0],
            ["total_shots", "Shots", 0],
            ["shots_on_target", "Shots on target", 0],
            ["xg", "xG", 2],
            ["xa", "xA", 2],
            ["chances_created", "Chances created", 0],
            ["touches_opposition_box", "Touches in opp. box", 0],
        ],
    ],
    [
        "On the ball",
        [
            ["touches", "Touches", 0],
            ["accurate_passes", "Accurate passes", 0],
            ["accurate_passes_percent", "Pass accuracy %", 0],
            ["successful_dribbles", "Successful dribbles", 0],
        ],
    ],
    [
        "Defending",
        [
            ["tackles_won", "Tackles won", 0],
            ["interceptions", "Interceptions", 0],
            ["recoveries", "Recoveries", 0],
            ["duels_won", "Duels won", 0],
            ["aerial_duels_won", "Aerial duels won", 0],
            ["defensive_contributions", "Defensive contributions", 0],
        ],
    ],
];

const KEEPER_GROUPS: [string, [StatKey, string, number][]][] = [
    [
        "Summary",
        [
            ["rating", "Rating", 1],
            ["minutes_played", "Minutes played", 0],
        ],
    ],
    [
        "Shot-stopping",
        [
            ["saves", "Saves", 0],
            ["goals_conceded", "Goals conceded", 0],
            ["xgot_faced", "xGOT faced", 2],
            ["goals_prevented", "Goals prevented", 2],
        ],
    ],
    [
        "On the ball",
        [
            ["accurate_passes", "Accurate passes", 0],
            ["accurate_long_balls", "Accurate long balls", 0],
            ["touches", "Touches", 0],
            ["recoveries", "Recoveries", 0],
        ],
    ],
];

type MatchKey = "totalGoals" | "goalDifference" | "totalXg" | "totalShots" | "yellowCards" | "redCards" | "positionGap" | "pointsGap";

const MATCH_GROUPS: [string, [MatchKey, string, number][]][] = [
    [
        "Goals and chances",
        [
            ["totalGoals", "Total goals", 0],
            ["goalDifference", "Goal difference", 0],
            ["totalXg", "Total xG", 2],
            ["totalShots", "Total shots", 0],
        ],
    ],
    [
        "Cards",
        [
            ["yellowCards", "Yellow cards", 0],
            ["redCards", "Red cards (incl. 2nd yellow)", 0],
        ],
    ],
    [
        "Table before the match (after GW g−1)",
        [
            ["positionGap", "Position gap", 0],
            ["pointsGap", "Points gap", 0],
        ],
    ],
];

function statValue(performance: PerformanceFacts, key: StatKey): number | null {
    if (key === "rating") {
        return performance.player.rating;
    }
    return performance.player.stats?.[key] ?? null;
}

//---------------------------------------------------------------- season context (memoised per data set)

//Season distributions, built lazily per peer group and cached per data set:
//a match comparison never pays for the 10,000+ player performances, and a
//comparison without keepers never builds the keeper group.
type PeerGroup = "outfield" | "keeper" | "match";
const seasonCache = new WeakMap<FilterData, Map<PeerGroup, Map<string, Distribution | null>>>();

function seasonOf(data: FilterData, group: PeerGroup): Map<string, Distribution | null> {
    let groups = seasonCache.get(data);
    if (!groups) {
        groups = new Map();
        seasonCache.set(data, groups);
    }
    const cached = groups.get(group);
    if (cached) {
        return cached;
    }
    let built: Map<string, Distribution | null>;
    if (group === "match") {
        built = new Map(MATCH_GROUPS.flatMap(([, stats]) => stats.map(([key]) => [key, distribution(data.matches.map(f => f[key]))] as const)));
    } else {
        const list = [...data.performances.values()].flat().filter(p => (p.player.position === "G") === (group === "keeper"));
        const statGroups = group === "keeper" ? KEEPER_GROUPS : OUTFIELD_GROUPS;
        built = new Map(statGroups.flatMap(([, stats]) => stats.map(([key]) => [key, distribution(list.map(p => statValue(p, key)))] as const)));
    }
    groups.set(group, built);
    return built;
}

//---------------------------------------------------------------- shared bits

//League position after gameweek g−1 (the snapshot the filters and the position chart use).
const positionText = (code: string, position: number | null, gameweek: number) =>
    position === null ? `${code} · no table before GW1` : `${code} ${ordinal(position)} after GW${gameweek - 1}`;

function runningScoreComplete(goals: MatchIncident[], match: Match): boolean {
    return goals.length === match.home.score + match.away.score && goals.every(g => g.homeScore !== null && g.awayScore !== null);
}

function ContextTable({
    items,
    names,
    rows,
    hovered,
}: {
    items: CompareItem[];
    names: string[];
    rows: [string, ReactNode[]][];
    hovered: string | null;
}) {
    return (
        <table className="comparison__table">
            <thead>
                <tr>
                    <th />
                    {items.map((item, i) => (
                        <th key={item.letter} className={dimClass(hovered, item.letter)}>
                            <ItemBadge item={item} /> {names[i]}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map(([label, cells]) => (
                    <tr key={label}>
                        <th scope="row">{label}</th>
                        {cells.map((cell, i) => (
                            <td key={i} className={dimClass(hovered, items[i].letter)}>
                                {cell}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function ItemHeader({
    entries,
    hovered,
    onHover,
}: {
    entries: { item: CompareItem; title: string; subtitle: string; onOpen: () => void }[];
    hovered: string | null;
    onHover: (letter: string | null) => void;
}) {
    return (
        <ul className="cmp-items">
            {entries.map(entry => (
                <li key={entry.item.letter} className={dimClass(hovered, entry.item.letter)}>
                    <button
                        type="button"
                        className="comparison__open"
                        onClick={entry.onOpen}
                        onMouseEnter={() => onHover(entry.item.letter)}
                        onMouseLeave={() => onHover(null)}
                        onFocus={() => onHover(entry.item.letter)}
                        onBlur={() => onHover(null)}
                    >
                        <span>
                            <ItemBadge item={entry.item} /> <b>{entry.title}</b>
                        </span>
                        <span className="comparison__muted">{entry.subtitle} ↗</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

//---------------------------------------------------------------- window

interface Props {
    kind: "performances" | "matches";
    performances: BenchedPerformance[];
    matchIndexes: number[];
    matches: Match[];
    data: FilterData;
    onOpenMatch: (matchIndex: number) => void;
    onOpenPerformance: (matchIndex: number, playerId: string) => void;
    onClose: () => void;
}

export function ComparisonWindow({ kind, performances, matchIndexes, matches, data, onOpenMatch, onOpenPerformance, onClose }: Props) {
    const [details, setDetails] = useState<Map<number, MatchDetail> | null>(null);
    const [hovered, setHovered] = useState<string | null>(null);
    useEffect(() => {
        let cancelled = false;
        new MatchDetailAccessor().getAllMatchDetails().then(all => {
            if (!cancelled) {
                setDetails(all);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const matchByIndex = useMemo(() => new Map(matches.map(match => [match.index, match])), [matches]);
    const factsByIndex = useMemo(() => new Map(data.matches.map(facts => [facts.match.index, facts])), [data]);
    const count = Math.min(MAX_COMPARE, kind === "performances" ? performances.length : matchIndexes.length);
    const title = `Compare ${count} ${kind === "performances" ? "performances" : "matches"}`;

    return (
        <PopupWindow crumbs={[{ label: "Overview", onSelect: onClose }, { label: title }]} label={title} onClose={onClose}>
            <div className="comparison">
                {!details ? (
                    <p className="comparison__muted">Loading match data…</p>
                ) : kind === "performances" ? (
                    <PerformanceComparison
                        items={performances}
                        matchByIndex={matchByIndex}
                        factsByIndex={factsByIndex}
                        data={data}
                        details={details}
                        hovered={hovered}
                        onHover={setHovered}
                        onOpen={onOpenPerformance}
                    />
                ) : (
                    <MatchComparison
                        items={matchIndexes}
                        matchByIndex={matchByIndex}
                        factsByIndex={factsByIndex}
                        data={data}
                        details={details}
                        hovered={hovered}
                        onHover={setHovered}
                        onOpen={onOpenMatch}
                    />
                )}
            </div>
        </PopupWindow>
    );
}

//---------------------------------------------------------------- performances

//The sections of a comparison appear one frame after another (top first),
//so the window opens at once instead of after the whole page is built. Each
//section waits in its own wrapper, so revealing one never re-renders the
//sections above it, and its content (e.g. the season distributions) is only
//computed once it is due.
function Later({ frames, children }: { frames: number; children: () => ReactNode }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        let frame = 0;
        let left = frames;
        const tick = () => {
            left -= 1;
            if (left <= 0) {
                setReady(true);
            } else {
                frame = requestAnimationFrame(tick);
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [frames]);
    return ready ? children() : null;
}

interface ComparisonProps<T> {
    items: T[];
    matchByIndex: Map<number, Match>;
    factsByIndex: Map<number, MatchFacts>;
    data: FilterData;
    details: Map<number, MatchDetail>;
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

function PerformanceComparison({
    items,
    matchByIndex,
    factsByIndex,
    data,
    details,
    hovered,
    onHover,
    onOpen,
}: ComparisonProps<BenchedPerformance> & { onOpen: (matchIndex: number, playerId: string) => void }) {
    //Season distributions over every performance: heavy, so once per data set, not per hover.
    const grid = useMemo(() => goalGrid(details, GOAL_HEIGHT_M), [details]);

    const resolved = items
        .map(item => {
            const performance = data.performances.get(item.matchIndex)?.find(p => p.player.playerId === item.playerId);
            const match = matchByIndex.get(item.matchIndex);
            const facts = factsByIndex.get(item.matchIndex);
            return performance && match && facts ? { performance, match, facts, incidents: details.get(item.matchIndex)?.incidents ?? [] } : null;
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
        .slice(0, MAX_COMPARE)
        .map((entry, i) => ({ ...entry, item: COMPARE_ITEMS[i] }));

    if (resolved.length < 2) {
        return <p className="comparison__muted">Tick at least two performances on the bench to compare them.</p>;
    }

    const compact = resolved.length >= 4;

    //Shared clock over every compared match's goals, substitutions and red cards.
    const clock = matchClock(resolved.flatMap(entry => entry.incidents.filter(i => i.type !== "card" || i.detail !== "yellow")));

    const rows: TimelineRow[] = resolved.map(({ performance, match, facts, incidents, item }) => {
        const player = performance.player;
        const side = player.teamSide;
        const sign = side === "home" ? 1 : -1;
        const isHome = side === "home";
        const own = isHome ? match.home : match.away;
        const opponent = isHome ? match.away : match.home;
        const goals = goalsInOrder(incidents);
        const complete = runningScoreComplete(goals, match);
        const winning = winningGoalOf(incidents, match.home.score, match.away.score);
        const diffOf = (goal: MatchIncident) => sign * ((goal.homeScore ?? 0) - (goal.awayScore ?? 0));
        const score = (goal: MatchIncident) =>
            isHome ? `${goal.homeScore}–${goal.awayScore}` : `${goal.awayScore}–${goal.homeScore}`;

        const marks: TimelineMark[] = goals.map(goal => {
            const forUs = goal.teamSide === side;
            const scored = forUs && goal.playerId === player.playerId && goal.detail !== "ownGoal";
            const assisted = forUs && goal.otherPlayerId === player.playerId;
            const meaning = goalMeaning(goal, winning);
            const scoreText = complete ? ` · ${score(goal)}` : "";
            if (scored || assisted) {
                const what = scored ? `goal${goal.detail === "penalty" ? " (pen)" : ""}` : `assist to ${goal.playerName}`;
                return {
                    event: goal,
                    diff: complete ? diffOf(goal) : 0,
                    style: scored ? "filled" : "open",
                    label: `${minuteText(goal)} ${what}${scoreText}${complete && meaning ? ` · ${meaning}` : ""}`,
                };
            }
            return {
                event: goal,
                diff: complete ? diffOf(goal) : 0,
                style: "context",
                label: `${minuteText(goal)} ${goal.playerName}${goal.detail === "ownGoal" ? " (own goal)" : ""}${scoreText}`,
            };
        });

        const cameOn = incidents.find(i => i.type === "substitution" && i.playerId === player.playerId);
        const wentOff = incidents.find(i => i.type === "substitution" && i.otherPlayerId === player.playerId);
        const sentOff = incidents.find(
            i => i.type === "card" && i.playerId === player.playerId && (i.detail === "red" || i.detail === "yellowRed")
        );
        const from: ClockEvent | null = cameOn ?? (!player.isStarting && player.startMin !== null ? { minute: player.startMin, addedTime: null } : null);
        const to: ClockEvent | null = sentOff ?? wentOff ?? null;

        const namedAssists = marks.filter(mark => mark.style === "open").length;
        const assists = player.stats?.assists;
        const unnamed = assists === undefined ? 0 : Math.max(0, assists - namedAssists);
        const minutes = player.stats?.minutes_played;
        const result = own.score > opponent.score ? "Won" : own.score === opponent.score ? "Drew" : "Lost";
        const winnerCode = match.home.score > match.away.score ? match.home.teamCode : match.away.teamCode;

        return {
            item,
            title: player.name,
            subtitle: `${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`,
            note: `GW${match.gameweek} · ${formatDate(match.kickoff)}${unnamed > 0 ? ` · +${unnamed} assist${unnamed === 1 ? "" : "s"}, time not recorded` : ""}`,
            caveat: unnamed > 0 ? `+${unnamed} assist${unnamed === 1 ? "" : "s"}, time not recorded` : undefined,
            steps: complete ? goals.map(goal => ({ event: goal, diff: diffOf(goal) })) : null,
            marks,
            onPitch: {
                from: player.isStarting ? null : from,
                to,
                fromLabel: !player.isStarting && from ? `on ${minuteText(from)}` : undefined,
                toLabel: to ? `${to === sentOff ? "sent off" : "off"} ${minuteText(to)}` : undefined,
            },
            facts: [
                ["Result", `${result} ${own.score}–${opponent.score} ${isHome ? "at home" : "away"}`],
                ["Opponent", positionText(opponent.shortName, isHome ? facts.awayPositionBefore : facts.homePositionBefore, match.gameweek)],
                ["His team", positionText(own.shortName, isHome ? facts.homePositionBefore : facts.awayPositionBefore, match.gameweek)],
                [
                    "Comeback",
                    facts.comeback === null
                        ? "not recorded"
                        : !facts.comeback
                        ? "No"
                        : winnerCode === performance.teamCode
                        ? "Yes, his team came from behind"
                        : "Yes, opponent came from behind",
                ],
                ["Minutes", `${minutes === undefined ? "not recorded" : `${Math.round(minutes)}′`} · ${player.isStarting ? "started" : "came on"}`],
                ["Derby (our list)", facts.derby ? `${facts.derby} derby` : "No"],
            ],
        };
    });

    const strips = (lanes: typeof resolved, groups: typeof OUTFIELD_GROUPS, dists: Map<string, Distribution | null>): StripGroup[] =>
        groups.map(([name, stats]) => ({
            name,
            rows: stats.map(([key, label, decimals]) => ({
                key,
                label,
                decimals,
                values: lanes.map(entry => statValue(entry.performance, key)),
                season: dists.get(key) ?? null,
            })),
        }));
    const outfield = resolved.filter(entry => entry.performance.player.position !== "G");
    const keepers = resolved.filter(entry => entry.performance.player.position === "G");

    return (
        <div className="cmp-sections">
            <ItemHeader
                entries={resolved.map(({ item, performance, match }) => ({
                    item,
                    title: performance.player.name,
                    subtitle: `${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName} · GW${match.gameweek}`,
                    onOpen: () => onOpen(match.index, performance.player.playerId),
                }))}
                hovered={hovered}
                onHover={onHover}
            />
            <section>
                <h3 className="comparison__heading">What happened</h3>
                {compact ? (
                    <GameStateTimelines
                        rows={rows}
                        clock={clock}
                        yCaption="Goal difference from his team’s side"
                        compact
                        markKey={{ filled: "his goal", open: "his assist", context: "other goal", pitch: "his time on the pitch" }}
                        hovered={hovered}
                        onHover={onHover}
                    />
                ) : (
                    <GameStateOverlay
                        rows={rows}
                        clock={clock}
                        yCaption="Goal difference from his team’s side"
                        hovered={hovered}
                        onHover={onHover}
                        markKey={{ filled: "his goal", open: "his assist", context: "other goal", pitch: "his time on the pitch" }}
                    />
                )}
                <ContextTable
                    items={resolved.map(entry => entry.item)}
                    names={rows.map(row => row.title)}
                    hovered={hovered}
                    rows={rows[0].facts.map(([label], f) => [label, rows.map(row => row.facts[f][1])] as [string, ReactNode[]])}
                />
            </section>
            <Later frames={1}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Stats against the season</h3>
                        {outfield.length > 0 && (
                            <>
                                {keepers.length > 0 && <h4 className="cmp-subhead">Outfield players</h4>}
                                <SeasonStrips
                                    groups={strips(outfield, OUTFIELD_GROUPS, seasonOf(data, "outfield"))}
                                    items={outfield.map(entry => entry.item)}
                                    peerNoun="outfield performances"
                                    hovered={hovered}
                                    onHover={onHover}
                                />
                            </>
                        )}
                        {keepers.length > 0 && (
                            <>
                                <h4 className="cmp-subhead">Goalkeepers</h4>
                                <SeasonStrips
                                    groups={strips(keepers, KEEPER_GROUPS, seasonOf(data, "keeper"))}
                                    items={keepers.map(entry => entry.item)}
                                    peerNoun="keeper performances"
                                    hovered={hovered}
                                    onHover={onHover}
                                />
                            </>
                        )}
                    </section>
                )}
            </Later>
            <Later frames={2}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Where his shots on target went</h3>
                        <GoalMouthCompare
                            panels={resolved.map(({ item, performance, match }) => ({
                                item,
                                title: `${performance.player.name} · ${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`,
                                goals: [
                                    {
                                        label: "His shots",
                                        shots: (details.get(match.index)?.shots ?? []).filter(shot => shot.playerId === performance.player.playerId),
                                    },
                                ],
                            }))}
                            grid={grid}
                            hovered={hovered}
                            onHover={onHover}
                        />
                    </section>
                )}
            </Later>
        </div>
    );
}

//---------------------------------------------------------------- matches

function MatchComparison({
    items,
    matchByIndex,
    factsByIndex,
    data,
    details,
    hovered,
    onHover,
    onOpen,
}: ComparisonProps<number> & { onOpen: (matchIndex: number) => void }) {
    //Season distributions over every performance: heavy, so once per data set, not per hover.
    const grid = useMemo(() => goalGrid(details, GOAL_HEIGHT_M), [details]);

    const resolved = items
        .map(index => {
            const match = matchByIndex.get(index);
            const facts = factsByIndex.get(index);
            const detail = details.get(index);
            return match && facts && detail ? { match, facts, detail } : null;
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
        .slice(0, MAX_COMPARE)
        .map((entry, i) => ({ ...entry, item: COMPARE_ITEMS[i] }));

    if (resolved.length < 2) {
        return <p className="comparison__muted">Tick at least two matches on the bench to compare them.</p>;
    }

    const compact = resolved.length >= 4;
    const clock = matchClock(resolved.flatMap(entry => entry.detail.incidents.filter(i => i.type === "goal")));
    const label = (match: Match) => `${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`;

    const rows: TimelineRow[] = resolved.map(({ match, facts, detail, item }) => {
        const goals = goalsInOrder(detail.incidents);
        const complete = runningScoreComplete(goals, match);
        const before = match.gameweek - 1;
        return {
            item,
            title: label(match),
            subtitle: `GW${match.gameweek} · ${formatDate(match.kickoff)}`,
            steps: complete ? goals.map(goal => ({ event: goal, diff: (goal.homeScore ?? 0) - (goal.awayScore ?? 0) })) : null,
            marks: goals.map(goal => ({
                event: goal,
                diff: complete ? (goal.homeScore ?? 0) - (goal.awayScore ?? 0) : 0,
                style: goal.teamSide === "home" ? "filled" : "open",
                label: `${minuteText(goal)}${complete ? ` ${goal.homeScore}–${goal.awayScore}` : ""} ${goal.playerName}${
                    goal.detail === "ownGoal" ? " (og)" : goal.detail === "penalty" ? " (pen)" : ""
                }`,
            })),
            facts: [
                [
                    "Positions",
                    facts.homePositionBefore === null || facts.awayPositionBefore === null
                        ? "no table before GW1"
                        : `${match.home.shortName} ${ordinal(facts.homePositionBefore)} · ${match.away.shortName} ${ordinal(facts.awayPositionBefore)} (after GW${before})`,
                ],
                [
                    "Points",
                    facts.homePointsBefore === null || facts.awayPointsBefore === null
                        ? "no table before GW1"
                        : `${facts.homePointsBefore} – ${facts.awayPointsBefore}, gap ${facts.pointsGap} (after GW${before})`,
                ],
                ["Shots", `${match.home.shots} – ${match.away.shots}`],
                ["xG", `${match.home.xg.toFixed(2)} – ${match.away.xg.toFixed(2)}`],
                ["Possession", `${match.home.possession}% – ${match.away.possession}%`],
                [
                    "Comeback",
                    facts.comeback === null
                        ? "not recorded"
                        : facts.comeback
                        ? `Yes, ${match.home.score > match.away.score ? match.home.shortName : match.away.shortName} came from behind`
                        : "No",
                ],
                ["Derby (our list)", facts.derby ? `${facts.derby} derby` : "No"],
            ],
        };
    });

    const matchSeason = seasonOf(data, "match");
    const stripGroups: StripGroup[] = MATCH_GROUPS.map(([name, stats]) => ({
        name,
        rows: stats.map(([key, statLabel, decimals]) => ({
            key,
            label: statLabel,
            decimals,
            values: resolved.map(({ facts }) => facts[key]),
            season: matchSeason.get(key) ?? null,
        })),
    }));

    return (
        <div className="cmp-sections">
            <ItemHeader
                entries={resolved.map(({ item, match }) => ({
                    item,
                    title: label(match),
                    subtitle: `GW${match.gameweek} · ${formatDate(match.kickoff)}`,
                    onOpen: () => onOpen(match.index),
                }))}
                hovered={hovered}
                onHover={onHover}
            />
            <section>
                <h3 className="comparison__heading">How the score developed</h3>
                {compact ? (
                    <GameStateTimelines
                        rows={rows}
                        clock={clock}
                        yCaption="Goal difference from the home side"
                        compact
                        markKey={{ filled: "home goal", open: "away goal" }}
                        hovered={hovered}
                        onHover={onHover}
                    />
                ) : (
                    <GameStateOverlay
                        rows={rows}
                        clock={clock}
                        yCaption="Goal difference from the home side"
                        hovered={hovered}
                        onHover={onHover}
                        markKey={{ filled: "home goal", open: "away goal" }}
                    />
                )}
                <ContextTable
                    items={resolved.map(entry => entry.item)}
                    names={rows.map(row => row.title)}
                    hovered={hovered}
                    rows={rows[0].facts.map(([factLabel], f) => [factLabel, rows.map(row => row.facts[f][1])] as [string, ReactNode[]])}
                />
            </section>
            <Later frames={1}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Momentum</h3>
                        <MomentumCompare
                            series={resolved.map(({ item, match, detail }) => ({ item, title: label(match), momentum: detail.momentum }))}
                                    hovered={hovered}
                            onHover={onHover}
                        />
                    </section>
                )}
            </Later>
            <Later frames={2}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Match stats against the season</h3>
                        <SeasonStrips groups={stripGroups} items={resolved.map(entry => entry.item)} peerNoun="matches" hovered={hovered} onHover={onHover} />
                    </section>
                )}
            </Later>
            <Later frames={3}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Where the shots on target went</h3>
                        <GoalMouthCompare
                            panels={resolved.map(({ item, match, detail }) => ({
                                item,
                                title: label(match),
                                goals: [
                                    { label: `${match.home.shortName} shots (home)`, shots: detail.shots.filter(s => s.teamSide === "home") },
                                    { label: `${match.away.shortName} shots (away)`, shots: detail.shots.filter(s => s.teamSide === "away") },
                                ],
                            }))}
                            grid={grid}
                            hovered={hovered}
                            onHover={onHover}
                        />
                    </section>
                )}
            </Later>
        </div>
    );
}
