import { useEffect, useMemo, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamCode } from "../../types/Team";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { LeagueTableAccessor } from "../../data/LeagueTableAccessor";
import { PointsLadder } from "../visualizations/PointsLadder";
import { PositionChart } from "../visualizations/LeaguePositionChart";
import { GameWeekSelector } from "../visualizations/shared/GameWeekSelector";
import { MatchWaffle } from "../visualizations/MatchWaffle";
import { FormGrid } from "../visualizations/FormGrid";
import { MatchAccessor } from "../../data/MatchAccessor";
import type { Match } from "../../types/Match";
import { MatchWindow } from "../visualizations/match/MatchWindow";
import { FilterPanel } from "../visualizations/FilterPanel";
import { BenchPanel } from "../visualizations/BenchPanel";
import { ComparisonWindow } from "../visualizations/ComparisonWindow";
import { EMPTY_BENCH, MAX_COMPARE, hasMatch, hasPerformance, loadBench, storeBench, toggleMatch, togglePerformance, type Bench, type BenchedPerformance } from "../../data/bench";
import { MatchDetailAccessor } from "../../data/MatchDetailAccessor";
import { buildFilterData, evaluateFilters, type FilterData, type FilterRow } from "../../data/matchFilters";

const MIN_GAMEWEEK = 1;
const MAX_GAMEWEEK = 38;

interface OverviewTabProps {
    teamPositions: TeamPositionsMap;
}

export function OverviewTab({ teamPositions }: OverviewTabProps) {
    //Brushing selection: which clubs the user has explicitly clicked on, via
    //the club selector. Starts empty - nobody is picked out until asked for,
    //so every club starts on equal (greyed) footing in the other views
    //rather than being removed from them.
    const [selectedTeams, setSelectedTeams] = useState<Set<string>>(
        new Set()
    );

    //Linked hover: whichever club the pointer is currently over, in ANY
    //view (the selector, the position chart, or the table). Lifted up here
    //so every view both writes to it and reads from it, which is what makes
    //a hover in one view highlight the same club everywhere else.
    const [hoveredTeam, setHoveredTeam] = useState<string | null>(null);

    //Linked match hover: the match (by its chronological index) under the
    //pointer in either the waffle or the form chart. The same match is one
    //cell in the waffle and two cells in the form chart (one per club row),
    //so both views read this to ring every copy of it at once.
    const [hoveredMatch, setHoveredMatch] = useState<number | null>(null);

    //The match whose pop-up window is open (click in the waffle or the form
    //chart). Hover keeps showing the quick tooltip; click drills down.
    const [openMatch, setOpenMatch] = useState<number | null>(null);
    //Player window to open inside the match window (from the bench).
    const [openPlayerId, setOpenPlayerId] = useState<string | null>(null);

    function openMatchWindow(matchIndex: number) {
        //The pointer leaves the charts for the window, so drop their hover state.
        setHoveredTeam(null);
        setHoveredMatch(null);
        setOpenPlayerId(null);
        setOpenMatch(matchIndex);
    }

    function openPerformanceWindow(matchIndex: number, playerId: string) {
        setHoveredTeam(null);
        setHoveredMatch(null);
        setOpenPlayerId(playerId);
        setOpenMatch(matchIndex);
    }

    //The bench: matches / performances put aside while exploring. Ids only,
    //kept in localStorage so it survives a reload.
    const [bench, setBench] = useState<Bench>(loadBench);
    useEffect(() => {
        storeBench(bench);
    }, [bench]);
    const benchedMatches = useMemo(() => new Set(bench.matches), [bench]);

    //Comparison of ticked bench items, in its own pop-up window (the bench
    //panel is too small to hold it).
    const [comparison, setComparison] = useState<
        { kind: "matches"; items: number[] } | { kind: "performances"; items: BenchedPerformance[] } | null
    >(null);
    const toggleBenchMatch = (matchIndex: number) => setBench(current => toggleMatch(current, matchIndex));
    const toggleBenchPerformance = (matchIndex: number, playerId: string) =>
        setBench(current => togglePerformance(current, matchIndex, playerId));

    const [gwRange, setGwRange] = useState<[number, number]>([
        MIN_GAMEWEEK,
        MAX_GAMEWEEK,
    ]);

    //The points ladder ranks clubs by the points won inside the selected
    //range (both handles); from GW1 that is the normal season table.
    const [startGw, endGw] = gwRange;
    const [table, setTable] = useState<LeagueTable | null>(null);

    useEffect(() => {
        let cancelled = false;

        new LeagueTableAccessor()
            .getLeagueTableInterval(startGw, endGw)
            .then(nextTable => {
                if (!cancelled) {
                    setTable(nextTable);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [startGw, endGw]);

    //Full season's match list for the waffle chart - static, so loaded once.
    const [matches, setMatches] = useState<Match[] | null>(null);

    useEffect(() => {
        let cancelled = false;
        new MatchAccessor().getMatches().then(result => {
            if (!cancelled) {
                setMatches(result);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    //Match / player-performance filters (FilterPanel under the form chart).
    //The rows are the shared state; the result is derived from them, and
    //FormGrid, MatchWaffle and MatchWindow all read the same result so the
    //linked views always agree on which matches pass.
    const [filters, setFilters] = useState<FilterRow[]>([]);
    const [filterData, setFilterData] = useState<FilterData | null>(null);

    useEffect(() => {
        if (!matches) {
            return;
        }
        let cancelled = false;
        new MatchDetailAccessor().getAllMatchDetails().then(details => {
            if (!cancelled) {
                setFilterData(buildFilterData(matches, details, teamPositions));
            }
        });
        return () => {
            cancelled = true;
        };
    }, [matches, teamPositions]);

    const filterResult = useMemo(
        () => (filterData ? evaluateFilters(filters, filterData) : null),
        [filters, filterData]
    );

    //The hovered match as an object, for the position chart (which has no
    //match list of its own).
    const hoveredMatchObject = useMemo(
        () => (hoveredMatch === null ? null : matches?.find(match => match.index === hoveredMatch) ?? null),
        [hoveredMatch, matches]
    );

    //Club colours keyed by team code, so the league table can tint a row to
    //match its line in the position chart without re-fetching anything.
    const teamColours = useMemo<Map<TeamCode, string>>(
        () =>
            new Map(
                Array.from(teamPositions.values()).map(team => [
                    team.teamCode,
                    team.primaryColour,
                ])
            ),
        [teamPositions]
    );

    return (
        <>
            <div className="overview-tab__grid">
                <div className="overview-tab__column" style={{flex: '1'}}>
                    <div className="overview-tab__panel" style={{flex: 18}}>
                        <PositionChart
                            teams={teamPositions}
                            selectedTeams={selectedTeams}
                            gwRange={gwRange}
                            hoveredTeam={hoveredTeam}
                            onHoverTeam={setHoveredTeam}
                            hoveredMatch={hoveredMatchObject}
                        />
                    </div>
                    <div className="overview-tab__panel" style={{flex: 14}}>
                        {matches ? (
                            <FormGrid
                                matches={matches}
                                table={table}
                                teamColours={teamColours}
                                selectedTeams={selectedTeams}
                                onSelectionChange={setSelectedTeams}
                                hoveredTeam={hoveredTeam}
                                onHoverTeam={setHoveredTeam}
                                hoveredMatch={hoveredMatch}
                                onHoverMatch={setHoveredMatch}
                                onOpenMatch={openMatchWindow}
                                positions={teamPositions}
                                gwRange={gwRange}
                                filter={filterResult}
                                benchedMatches={benchedMatches}
                                onToggleBench={toggleBenchMatch}
                            />
                        ) : (
                            <p>Loading matches…</p>
                        )}
                    </div>
                    <div className="overview-tab__panel overview-tab__panel--top" style={{flex: '0 0 auto'}}>
                        <FilterPanel
                            rows={filters}
                            onRowsChange={setFilters}
                            data={filterData}
                            result={filterResult}
                            totalMatches={matches?.length ?? 0}
                        />
                    </div>
                    <div className="overview-tab__control" style={{flex: '0 0 44px'}}>
                        <GameWeekSelector
                            min={MIN_GAMEWEEK}
                            max={MAX_GAMEWEEK}
                            range={gwRange}
                            onChange={setGwRange}
                        />
                    </div>
                </div>
                <div className="overview-tab__stack" style={{flex: 1}}>
                    <div className="overview-tab__row" style={{flex: 3}}>
                        <div className="overview-tab__panel" style={{flex: 1}}>
                            {table ? (
                                <PointsLadder
                                    table={table}
                                    teamColours={teamColours}
                                    selectedTeams={selectedTeams}
                                    onSelectionChange={setSelectedTeams}
                                    hoveredTeam={hoveredTeam}
                                    onHoverTeam={setHoveredTeam}
                                />
                            ) : (
                                <p>Loading standings…</p>
                            )}
                        </div>
                        <div className="overview-tab__panel overview-tab__panel--top" style={{flex: 1}}>
                            <BenchPanel
                                bench={bench}
                                matches={matches ?? []}
                                data={filterData}
                                hoveredMatch={hoveredMatch}
                                onHoverMatch={setHoveredMatch}
                                onOpenMatch={openMatchWindow}
                                onOpenPerformance={openPerformanceWindow}
                                onRemoveMatch={toggleBenchMatch}
                                onRemovePerformance={toggleBenchPerformance}
                                onClear={() => setBench(EMPTY_BENCH)}
                                onCompareMatches={items => setComparison({ kind: "matches", items })}
                                onComparePerformances={items => setComparison({ kind: "performances", items })}
                                maxCompare={MAX_COMPARE}
                            />
                        </div>
                    </div>
                    <div className="overview-tab__panel" style={{flex: 1}}>
                        {matches ? (
                            <MatchWaffle
                                matches={matches}
                                teamColours={teamColours}
                                selectedTeams={selectedTeams}
                                hoveredTeam={hoveredTeam}
                                hoveredMatch={hoveredMatch}
                                onHoverMatch={setHoveredMatch}
                                onOpenMatch={openMatchWindow}
                                positions={teamPositions}
                                gwRange={gwRange}
                                filter={filterResult}
                                benchedMatches={benchedMatches}
                                onToggleBench={toggleBenchMatch}
                            />
                        ) : (
                            <p>Loading matches…</p>
                        )}
                    </div>
                </div>
            </div>

            {comparison && matches && filterData && (
                <ComparisonWindow
                    kind={comparison.kind}
                    performances={comparison.kind === "performances" ? comparison.items : []}
                    matchIndexes={comparison.kind === "matches" ? comparison.items : []}
                    matches={matches}
                    data={filterData}
                    onOpenMatch={matchIndex => {
                        setComparison(null);
                        openMatchWindow(matchIndex);
                    }}
                    onOpenPerformance={(matchIndex, playerId) => {
                        setComparison(null);
                        openPerformanceWindow(matchIndex, playerId);
                    }}
                    onClose={() => setComparison(null)}
                />
            )}

            {openMatch !== null && matchById(matches, openMatch) && (
                <MatchWindow
                    key={`${openMatch}-${openPlayerId ?? ""}`}
                    match={matchById(matches, openMatch)!}
                    positions={teamPositions}
                    filter={filterResult}
                    onClose={() => setOpenMatch(null)}
                    initialPlayerId={openPlayerId}
                    benched={hasMatch(bench, openMatch)}
                    onToggleBench={() => toggleBenchMatch(openMatch)}
                    isPlayerBenched={playerId => hasPerformance(bench, openMatch, playerId)}
                    onTogglePlayerBench={playerId => toggleBenchPerformance(openMatch, playerId)}
                />
            )}
        </>
    );
}

function matchById(matches: Match[] | null, index: number): Match | undefined {
    return matches?.find(match => match.index === index);
}
