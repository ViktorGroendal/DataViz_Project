import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Match } from "../../types/Match";
import type { MatchDetail, MatchIncident } from "../../types/MatchDetail";
import { MAX_COMPARE, type BenchedPerformance } from "../../data/bench";
import type { FilterData, MatchFacts } from "../../data/matchFilters";
import { MatchDetailAccessor } from "../../data/MatchDetailAccessor";
import { goalsInOrder } from "../../data/gameState";
import { PopupWindow } from "./shared/PopupWindow";
import { COMPARE_ITEMS } from "./comparison/compareItems";
import { distribution, type Distribution } from "./comparison/seasonContext";
import { matchClock } from "./comparison/matchClock";
import { ScoreRows, type ScoreRow } from "./comparison/ScoreRows";
import { eligibleTeams } from "./comparison/topTeam";
import type { TeamCode } from "../../types/Team";
import { SeasonStrips, type StripGroup } from "./comparison/SeasonStrips";
import { MomentumCompare } from "./comparison/MomentumCompare";
import { BulletRows } from "./comparison/BulletRows";
import {
    KEEPER_GROUPS,
    OUTFIELD_GROUPS,
    POSITION_PLURAL,
    bandEdges,
    seasonAverage,
    seasonValues,
    statValue,
    type StatDef,
} from "./comparison/performanceStats";
import "./ComparisonWindow.css";

//Comparison of benched performances (or matches), opened from the bench.
//
//The focus is the compared items against EACH OTHER; the rest of the season
//is only context and is always grey (Lecture04 s47). Views, top to bottom:
//
//Performances
//- Against his position: bullet charts on shared scales, with his
//  position's percentile bands and his own season average
//  (comparison/BulletRows). Keepers only against keepers.
//
//Matches
//- How the score developed (one mirrored step chart per match, home / away
//  colours, optionally one club on top: comparison/ScoreRows), momentum
//  (stacked horizon graphs), match stats against all 380 matches.
//
//Fixed rules: no radial charts, no per-90 scaling, missing is shown as
//missing (never 0), keepers only against keepers, and there is no combined
//"impressiveness" score. Items are told apart by letter + shape + colour
//(./comparison/compareItems.tsx). Hovering an item anywhere highlights it in
//every view and dims the others (linking).

type MatchKey = "totalGoals" | "goalDifference" | "totalXg" | "totalShots" | "yellowCards" | "redCards" | "positionGap" | "pointsGap";

const MATCH_GROUPS: [string, [MatchKey, string, number][]][] = [
    [
        "Goals and chances",
        [
            ["totalGoals", "Total goals", 0],
            ["goalDifference", "Goal difference", 0],
            ["totalShots", "Total shots", 0],
        ],
    ],
    [
        "Cards",
        [
            ["yellowCards", "Yellow cards", 0],
            ["redCards", "Red cards", 0],
        ],
    ],
];

//---------------------------------------------------------------- season context (memoised per data set)

//The season's 380 matches per match stat, built once per data set.
const seasonCache = new WeakMap<FilterData, Map<string, Distribution | null>>();

function matchSeasonOf(data: FilterData): Map<string, Distribution | null> {
    let built = seasonCache.get(data);
    if (!built) {
        built = new Map(MATCH_GROUPS.flatMap(([, stats]) => stats.map(([key]) => [key, distribution(data.matches.map(f => f[key]))] as const)));
        seasonCache.set(data, built);
    }
    return built;
}

//---------------------------------------------------------------- shared bits

function runningScoreComplete(goals: MatchIncident[], match: Match): boolean {
    return goals.length === match.home.score + match.away.score && goals.every(g => g.homeScore !== null && g.awayScore !== null);
}

//---------------------------------------------------------------- window

interface Props {
    kind: "performances" | "matches";
    performances: BenchedPerformance[];
    matchIndexes: number[];
    matches: Match[];
    data: FilterData;
    onOpenMatch: (matchIndex: number) => void;
    onClose: () => void;
}

export function ComparisonWindow({ kind, performances, matchIndexes, matches, data, onOpenMatch, onClose }: Props) {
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
}: ComparisonProps<BenchedPerformance>) {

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

    const matchLabel = (match: Match) => `${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`;
    //Outfield players and keepers have their own stats and peers.
    const sections = [
        { name: "Outfield players", groups: OUTFIELD_GROUPS, entries: resolved.filter(e => e.performance.player.position !== "G") },
        { name: "Goalkeepers", groups: KEEPER_GROUPS, entries: resolved.filter(e => e.performance.player.position === "G") },
    ].filter(section => section.entries.length > 0);
    const flat = (groups: [string, StatDef[]][]) => groups.flatMap(([, defs]) => defs);
    const peersOf = (entry: (typeof resolved)[number]) => POSITION_PLURAL[entry.performance.player.position] ?? "players";
    const valuesOf = (entry: (typeof resolved)[number], groups: [string, StatDef[]][]) => flat(groups).map(def => statValue(entry.performance, def.key));

    return (
        <div className="cmp-sections">
            <Later frames={1}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Against his position</h3>
                        {sections.map(section => (
                            <div key={section.name}>
                                {sections.length > 1 && <h4 className="cmp-subhead">{section.name}</h4>}
                                <BulletRows
                                    groups={section.groups}
                                    players={section.entries.map(entry => {
                                        const defs = flat(section.groups);
                                        const position = entry.performance.player.position;
                                        return {
                                            item: entry.item,
                                            name: entry.performance.player.name,
                                            position: entry.performance.player.position,
                                            title: `${entry.performance.player.name} · ${matchLabel(entry.match)}`,
                                            peers: peersOf(entry),
                                            values: valuesOf(entry, section.groups),
                                            bands: defs.map(def => bandEdges(seasonValues(data, position, def.key))),
                                            averages: defs.map(def => seasonAverage(data, entry.performance.player.playerId, entry.match.index, def.key)),
                                        };
                                    })}
                                    hovered={hovered}
                                    onHover={onHover}
                                />
                            </div>
                        ))}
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
    //The club on top of every score and momentum row (null = the home side).
    const [chosenTop, setChosenTop] = useState<TeamCode | null>(null);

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

    const clock = matchClock(resolved.flatMap(entry => entry.detail.incidents.filter(i => i.type === "goal")));
    const label = (match: Match) => `${match.home.shortName} ${match.home.score}–${match.away.score} ${match.away.shortName}`;

    const eligible = eligibleTeams(resolved.map(entry => entry.match));
    const topTeam = chosenTop !== null && eligible.some(club => club.teamCode === chosenTop) ? chosenTop : null;

    const scoreRows: ScoreRow[] = resolved.map(({ match, detail, item }) => {
        const goals = goalsInOrder(detail.incidents);
        return { item, match, goals, complete: runningScoreComplete(goals, match) };
    });

    const matchSeason = matchSeasonOf(data);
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
            <section>
                <h3 className="comparison__heading">How the score developed</h3>
                <ScoreRows
                    rows={scoreRows}
                    clock={clock}
                    topTeam={topTeam}
                    eligible={eligible}
                    onTopTeamChange={setChosenTop}
                    hovered={hovered}
                    onHover={onHover}
                    onOpen={onOpen}
                />
            </section>
            <Later frames={1}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Momentum</h3>
                        <MomentumCompare
                            series={resolved.map(({ item, match, detail }) => ({ item, title: label(match), match, momentum: detail.momentum }))}
                            topTeam={topTeam}
                            topName={eligible.find(club => club.teamCode === topTeam)?.shortName ?? null}
                            hovered={hovered}
                            onHover={onHover}
                        />
                    </section>
                )}
            </Later>
            <Later frames={2}>
                {() => (
                    <section>
                        <h3 className="comparison__heading">Match stats</h3>
                        <SeasonStrips
                            groups={stripGroups}
                            items={resolved.map(entry => entry.item)}
                            titles={resolved.map(entry => label(entry.match))}
                            peerNoun="matches"
                            hovered={hovered}
                            onHover={onHover}
                        />
                    </section>
                )}
            </Later>
        </div>
    );
}
