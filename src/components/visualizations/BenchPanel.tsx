import * as d3 from "d3";
import { useMemo, useState } from "react";
import type { Match } from "../../types/Match";
import type { Bench, BenchedPerformance } from "../../data/bench";
import type { FilterData, MatchFacts, PerformanceFacts } from "../../data/matchFilters";
import "./BenchPanel.css";

//The bench: where the user puts matches and player performances aside
//while exploring ("mark something as interesting - permanent markings",
//Reading04 §4.1.1; storing / retrieving, Table 4.2). It holds them so the
//user doesn't have to remember them (reduce short-term memory load,
//Shneiderman & Plaisant's golden rules, §4.2.3).
//
//Matches and performances sit side by side, each list with its own
//compare button under it.
//
//Rows are sorted by kickoff, so the list keeps the order of time (never
//take an ordered axis out of its order). A click opens the match / player
//window; hovering a row links to the match in the form chart and the mini-league
//exactly like hovering a cell there.

const formatDate = d3.timeFormat("%-d %b");

interface Props {
    bench: Bench;
    matches: Match[];
    data: FilterData | null;
    hoveredMatch: number | null;
    onHoverMatch: (matchIndex: number | null) => void;
    onOpenMatch: (matchIndex: number) => void;
    onOpenPerformance: (matchIndex: number, playerId: string) => void;
    onRemoveMatch: (matchIndex: number) => void;
    onRemovePerformance: (matchIndex: number, playerId: string) => void;
    onClear: () => void;
    //Open the comparison window for the ticked items (2 or more).
    onCompareMatches: (matchIndexes: number[]) => void;
    onComparePerformances: (items: BenchedPerformance[]) => void;
    maxCompare: number;
}

function matchTags(facts: MatchFacts | undefined): string {
    if (!facts) {
        return "";
    }
    const tags: string[] = [];
    if (facts.comeback) {
        tags.push("comeback");
    }
    if (facts.derby) {
        tags.push(`${facts.derby} derby (our list)`);
    }
    if (facts.redCards > 0) {
        tags.push(`${facts.redCards} red card${facts.redCards === 1 ? "" : "s"}`);
    }
    tags.push(`${facts.totalGoals} goal${facts.totalGoals === 1 ? "" : "s"}`);
    return tags.join(" · ");
}

//The performance's main contribution, from the data only.
function contribution(performance: PerformanceFacts): string {
    const stats = performance.player.stats ?? {};
    if (performance.player.position === "G") {
        return stats.saves === undefined ? "saves not recorded" : `${stats.saves} save${stats.saves === 1 ? "" : "s"}`;
    }
    const goals = stats.goals;
    const assists = stats.assists;
    const parts: string[] = [];
    if (performance.winningGoal) {
        parts.push("scored the winning goal");
    }
    if (goals !== undefined && goals > (performance.winningGoal ? 1 : 0)) {
        parts.push(performance.winningGoal ? `${goals} goals in all` : `${goals} goal${goals === 1 ? "" : "s"}`);
    }
    if (assists !== undefined && assists > 0) {
        parts.push(`${assists} assist${assists === 1 ? "" : "s"}`);
    }
    if (parts.length === 0) {
        return goals === undefined && assists === undefined ? "goals/assists not recorded" : "no goal or assist";
    }
    return parts.join(" · ");
}

export function BenchPanel({
    bench,
    matches,
    data,
    hoveredMatch,
    onHoverMatch,
    onOpenMatch,
    onOpenPerformance,
    onRemoveMatch,
    onRemovePerformance,
    onClear,
    onCompareMatches,
    onComparePerformances,
    maxCompare,
}: Props) {
    //Which benched items are ticked for comparison (not stored - a choice
    //for the moment, the bench itself is what persists).
    const [tickedMatches, setTickedMatches] = useState<Set<number>>(new Set());
    const [tickedPerformances, setTickedPerformances] = useState<Set<string>>(new Set());
    const perfKey = (item: BenchedPerformance) => `${item.matchIndex}:${item.playerId}`;
    const flip = <T,>(set: Set<T>, value: T) => {
        const next = new Set(set);
        if (next.has(value)) {
            next.delete(value);
        } else {
            next.add(value);
        }
        return next;
    };
    const matchByIndex = useMemo(() => new Map(matches.map(match => [match.index, match])), [matches]);
    const factsByIndex = useMemo(
        () => new Map((data?.matches ?? []).map(facts => [facts.match.index, facts])),
        [data]
    );
    const byKickoff = (a: number, b: number) =>
        (matchByIndex.get(a)?.kickoff.getTime() ?? 0) - (matchByIndex.get(b)?.kickoff.getTime() ?? 0);

    const benchedMatches = bench.matches.filter(index => matchByIndex.has(index)).sort(byKickoff);
    const benchedPerformances = [...bench.performances]
        .filter(item => matchByIndex.has(item.matchIndex))
        .sort((a, b) => byKickoff(a.matchIndex, b.matchIndex));
    const isEmpty = benchedMatches.length === 0 && benchedPerformances.length === 0;
    const chosenMatches = benchedMatches.filter(index => tickedMatches.has(index));
    const chosenPerformances = benchedPerformances.filter(item => tickedPerformances.has(perfKey(item)));

    return (
        <section className="bench" onMouseLeave={() => onHoverMatch(null)}>
            <div className="bench__head">
                <span className="bench__muted">
                    {benchedMatches.length} match{benchedMatches.length === 1 ? "" : "es"} · {benchedPerformances.length}{" "}
                    performance{benchedPerformances.length === 1 ? "" : "s"}
                </span>
                <button type="button" className="bench__clear" disabled={isEmpty} onClick={onClear}>
                    Clear all
                </button>
            </div>

            {isEmpty ? (
                <p className="bench__muted bench__empty">
                    Nothing here yet. Cmd/Ctrl-click a match in the form chart, or a player in a match
                    window - or use “Put on bench” in a match or player window. Click again to take it off.
                </p>
            ) : (
                <div className="bench__lists">
                    <div className="bench__section">
                        <div className="bench__section-title">Matches ({benchedMatches.length})</div>
                        <div className="bench__items">
                        {benchedMatches.map(index => {
                            const match = matchByIndex.get(index)!;
                            return (
                                <div
                                    key={index}
                                    className={`bench__row${hoveredMatch === index ? " is-hovered" : ""}`}
                                    onMouseEnter={() => onHoverMatch(index)}
                                >
                                    <input
                                        type="checkbox"
                                        className="bench__tick"
                                        aria-label="Tick for comparison"
                                        checked={tickedMatches.has(index)}
                                        onChange={() => setTickedMatches(current => flip(current, index))}
                                    />
                                    <button type="button" className="bench__open" onClick={() => onOpenMatch(index)}>
                                        <span className="bench__line">
                                            <span className="bench__date">{formatDate(match.kickoff)}</span>
                                            <img src={`/svg-logos/clubs/${match.home.teamName}.svg`} alt="" />
                                            {match.home.shortName}
                                            <b className="bench__score">
                                                {match.home.score}–{match.away.score}
                                            </b>
                                            {match.away.shortName}
                                            <img src={`/svg-logos/clubs/${match.away.teamName}.svg`} alt="" />
                                            <span className="bench__muted">GW{match.gameweek}</span>
                                        </span>
                                        <span className="bench__sub">{data ? matchTags(factsByIndex.get(index)) : "…"}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="bench__remove"
                                        aria-label="Take off the bench"
                                        onClick={() => onRemoveMatch(index)}
                                    >
                                        ×
                                    </button>
                                </div>
                            );
                        })}
                        {benchedMatches.length === 0 && <div className="bench__muted">No matches yet.</div>}
                        </div>
                        <div className="bench__compare">
                            <button
                                type="button"
                                disabled={chosenMatches.length < 2 || chosenMatches.length > maxCompare}
                                onClick={() => onCompareMatches(chosenMatches)}
                            >
                                Compare {chosenMatches.length} match{chosenMatches.length === 1 ? "" : "es"}
                            </button>
                            <span className="bench__muted">tick 2–{maxCompare}</span>
                        </div>
                    </div>

                    <div className="bench__section">
                        <div className="bench__section-title">Performances ({benchedPerformances.length})</div>
                        <div className="bench__items">
                        {benchedPerformances.map(item => {
                            const match = matchByIndex.get(item.matchIndex)!;
                            const performance = data?.performances
                                .get(item.matchIndex)
                                ?.find(candidate => candidate.player.playerId === item.playerId);
                            const isHome = performance ? performance.teamCode === match.home.teamCode : true;
                            const own = isHome ? match.home : match.away;
                            const opponent = isHome ? match.away : match.home;
                            return (
                                <div
                                    key={`${item.matchIndex}-${item.playerId}`}
                                    className={`bench__row${hoveredMatch === item.matchIndex ? " is-hovered" : ""}`}
                                    onMouseEnter={() => onHoverMatch(item.matchIndex)}
                                >
                                    <input
                                        type="checkbox"
                                        className="bench__tick"
                                        aria-label="Tick for comparison"
                                        checked={tickedPerformances.has(perfKey(item))}
                                        onChange={() => setTickedPerformances(current => flip(current, perfKey(item)))}
                                    />
                                    <button
                                        type="button"
                                        className="bench__open"
                                        onClick={() => onOpenPerformance(item.matchIndex, item.playerId)}
                                    >
                                        <span className="bench__line">
                                            <b>{performance?.player.name ?? (data ? "player not in this match's data" : "…")}</b>
                                            {performance && (
                                                <>
                                                    <img src={`/svg-logos/clubs/${own.teamName}.svg`} alt="" />
                                                    {own.shortName} {isHome ? "v" : "at"} {opponent.shortName}
                                                    <span className="bench__muted">GW{match.gameweek}</span>
                                                </>
                                            )}
                                            <span className="bench__rating">
                                                {performance?.player.rating != null ? performance.player.rating.toFixed(1) : "–"}
                                            </span>
                                        </span>
                                        <span className="bench__sub bench__sub--flush">{performance ? contribution(performance) : ""}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="bench__remove"
                                        aria-label="Take off the bench"
                                        onClick={() => onRemovePerformance(item.matchIndex, item.playerId)}
                                    >
                                        ×
                                    </button>
                                </div>
                            );
                        })}
                        {benchedPerformances.length === 0 && <div className="bench__muted">No performances yet.</div>}
                        </div>
                        <div className="bench__compare">
                            <button
                                type="button"
                                disabled={chosenPerformances.length < 2 || chosenPerformances.length > maxCompare}
                                onClick={() => onComparePerformances(chosenPerformances)}
                            >
                                Compare {chosenPerformances.length} performance{chosenPerformances.length === 1 ? "" : "s"}
                            </button>
                            <span className="bench__muted">tick 2–{maxCompare}</span>
                        </div>
                    </div>
                </div>
            )}
            <div className="bench__muted bench__foot">Kept in this browser. Only ids are stored; every number is read from the data.</div>
        </section>
    );
}
