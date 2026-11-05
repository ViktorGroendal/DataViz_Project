import { useCallback, useEffect, useMemo, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamCode } from "../../types/Team";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { LeagueTableAccessor } from "../../data/LeagueTableAccessor";
import { PointsLadder } from "../visualizations/PointsLadder";
import { PositionChart } from "../visualizations/LeaguePositionChart";
import { GameWeekSelector } from "../visualizations/shared/GameWeekSelector";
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
import { MiniLeague } from "../visualizations/MiniLeague";
import { OverviewPanel } from "./OverviewPanel";
import { OverviewHeader, type HeaderClub } from "./OverviewHeader";
import { useHistory } from "./useHistory";
import "./OverviewTab.css";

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
    //pointer in the form chart, the mini-league or the bench. The same match
    //is two cells in the form chart (one per club row),
    //so every view reads this to ring every copy of it at once.
    const [hoveredMatch, setHoveredMatch] = useState<number | null>(null);

    //The match whose pop-up window is open (click in the mini-league or the form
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

    //Full season's match list - static, so loaded once.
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
    //FormGrid, PositionChart, MiniLeague and MatchWindow all read the same result so the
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

    //Clubs for the header chips and the mini-league, in ladder order.
    const clubs = useMemo<HeaderClub[]>(() => {
        const rows = table?.rows ?? [];
        return rows
            .map(row => ({
                teamCode: row.teamCode,
                shortName: row.shortName,
                teamName: row.teamName,
                colour: teamPositions.get(row.teamCode)?.primaryColour ?? "#52514e",
            }))
            .filter(club => teamPositions.has(club.teamCode));
    }, [table, teamPositions]);
    const topSix = clubs.slice(0, 6).map(club => club.teamCode);
    const clubLabels = useMemo(() => new Map(clubs.map(club => [club.teamCode, club.shortName])), [clubs]);

    //Undo / redo over what the user explores with: selection, range, filters.
    const historyKey = JSON.stringify({ selected: [...selectedTeams], range: gwRange, filters });
    const restore = useCallback((state: { selected: string[]; range: [number, number]; filters: FilterRow[] }) => {
        setSelectedTeams(new Set(state.selected));
        setGwRange(state.range);
        setFilters(state.filters);
    }, []);
    const history = useHistory(historyKey, restore);
    const windowOpen = openMatch !== null || comparison !== null;
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (windowOpen || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") {
                return;
            }
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
                return;
            }
            event.preventDefault();
            if (event.shiftKey) {
                history.redo();
            } else {
                history.undo();
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [history, windowOpen]);

    const passingCount = filterResult?.active ? filterResult.passing.size : null;

    return (
        <div className="ov">
            <OverviewHeader
                clubs={clubs}
                selectedTeams={selectedTeams}
                onSelectionChange={setSelectedTeams}
                hoveredTeam={hoveredTeam}
                onHoverTeam={setHoveredTeam}
                topSix={topSix}
                gwRange={gwRange}
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                onUndo={history.undo}
                onRedo={history.redo}
            />
            <div className="ov__grid">
                <div className="ov__column ov__column--left">
                    <OverviewPanel
                        style={{ flex: "30 1 0", minHeight: 200 }}
                        title="League position after each gameweek"
                        caption={passingCount === null ? "Step line: a position holds until the next gameweek. Selected clubs in colour and line pattern." : "○ = a match that passes the filter · ▼ = a gameweek with a passing match."}
                        help={
                            <>
                                One line per club: its league position after every gameweek (1 at the top). Selected clubs are drawn in their
                                colour and in their own line pattern (the chip in the header shows which); everyone else is grey. Outside the
                                gameweek range lines are greyed. Hover a line for the exact position; hovering a match anywhere shows both
                                clubs’ step into and out of that gameweek. With a filter on, a ring marks a selected club’s passing match and a
                                triangle under the plot marks every gameweek that has a passing match.
                            </>
                        }
                    >
                        <PositionChart
                            teams={teamPositions}
                            selectedTeams={selectedTeams}
                            gwRange={gwRange}
                            hoveredTeam={hoveredTeam}
                            onHoverTeam={setHoveredTeam}
                            hoveredMatch={hoveredMatchObject}
                            filter={filterResult}
                            matches={matches ?? []}
                            labels={clubLabels}
                        />
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "0 0 auto" }}
                        body="auto"
                        title="Gameweek range"
                        help={
                            <>
                                Sets which gameweeks the position chart, form chart, points ladder and mini-league focus on. Matches outside the
                                range are greyed, not removed. The filters ignore the range: a passing match outside it is still marked.
                            </>
                        }
                    >
                        <div className="ov__range">
                            <span className="ov__range-label">GW</span>
                            <GameWeekSelector min={MIN_GAMEWEEK} max={MAX_GAMEWEEK} range={gwRange} onChange={setGwRange} />
                            <span className="ov__range-value">
                                {gwRange[0]}–{gwRange[1]}
                            </span>
                        </div>
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "46 1 0", minHeight: 300 }}
                        title="Form: every result"
                        caption={
                            <>
                                <i className="ov-swatch ov-swatch--W" />W <i className="ov-swatch ov-swatch--D" />D{" "}
                                <i className="ov-swatch ov-swatch--L" />L ·{" "}
                                {passingCount === null
                                    ? "click a club to select it, a cell to open the match; ⌘/Ctrl-click a cell to bench it."
                                    : "full cell with outline = passes · small square = doesn’t · ◥ = on the bench · dashed = range."}
                            </>
                        }
                        help={
                            <>
                                One row per club (in ladder order), one cell per match, in the same gameweek columns as the position chart
                                above. Navy = win, grey = draw, orange = loss. With a filter on, a passing match is a full, outlined cell
                                with its letter and every other match shrinks to a small square. A folded corner marks a match on the
                                bench; a dashed cell is a gameweek without a match, a split cell a gameweek with two. The dashed frame is
                                the gameweek range.
                            </>
                        }
                    >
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
                            <p className="ov__loading">Loading matches…</p>
                        )}
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "0 0 auto" }}
                        body="auto"
                        title="Filters"
                        caption="Click a tag to add it; type numbers. Everything combines with AND."
                        help={
                            <>
                                Match filters are about the match (e.g. comeback, total goals); player filters are about one player’s
                                performance in it (e.g. rating ≥ 8.0), and one single player has to meet all of them. Passing matches are
                                picked out in the form chart, the position chart and the mini-league. A value the data doesn’t have never
                                passes. The derby tag comes from our own list, not from the data.
                            </>
                        }
                    >
                        <FilterPanel
                            rows={filters}
                            onRowsChange={setFilters}
                            data={filterData}
                            result={filterResult}
                            totalMatches={matches?.length ?? 0}
                        />
                    </OverviewPanel>
                </div>
                <div className="ov__column ov__column--right">
                    <OverviewPanel
                        style={{ flex: "38 1 0", minHeight: 300 }}
                        title={`Points ladder · GW ${startGw}–${endGw}`}
                        caption="Rank (left) joined to points (right); lines that meet = equal points."
                        help={
                            <>
                                The table for the gameweek range: points won inside the range only (from GW1 it is the normal table). Each
                                club’s rank on the left is joined to its points on the right, so equal points show up as lines meeting. Click
                                a club to select it.
                            </>
                        }
                    >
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
                            <p className="ov__loading">Loading standings…</p>
                        )}
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "0 1 auto" }}
                        body="auto"
                        title="Selection mini-league"
                        caption={passingCount === null ? "How the selected clubs did against each other in the range." : "Outlined = passes the filter."}
                        help={
                            <>
                                Only the matches the selected clubs played against each other inside the gameweek range. Bars: points won in
                                those matches, out of the points available. Grid: the row club’s result against the column club, one letter
                                per meeting in kick-off order. Hover a letter to find the match in the other views; click it to open it.
                            </>
                        }
                    >
                        {matches && (
                            <MiniLeague
                                matches={matches}
                                clubs={clubs}
                                selectedTeams={selectedTeams}
                                gwRange={gwRange}
                                filter={filterResult}
                                hoveredMatch={hoveredMatch}
                                onHoverMatch={setHoveredMatch}
                                hoveredTeam={hoveredTeam}
                                onHoverTeam={setHoveredTeam}
                                onOpenMatch={openMatchWindow}
                            />
                        )}
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "40 1 0", minHeight: 190 }}
                        title="The bench"
                        caption="Sorted by date. ⌘/Ctrl-click a match or a player to bench it."
                        help={
                            <>
                                Matches and player performances you put aside while exploring. Cmd/Ctrl-click a match cell, or a player in a
                                match window (or use “Put on bench” there); do it again to take it off. Click a row to open it, hover it to find
                                the match in the other views. Tick 2–{MAX_COMPARE} items of one kind and press Compare. Only ids are kept, in
                                this browser; every number is read from the data when it is drawn.
                            </>
                        }
                    >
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
                    </OverviewPanel>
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
        </div>
    );
}

function matchById(matches: Match[] | null, index: number): Match | undefined {
    return matches?.find(match => match.index === index);
}
