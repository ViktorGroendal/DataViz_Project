import { useCallback, useEffect, useMemo, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamCode } from "../../types/Team";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { LeagueTableAccessor } from "../../data/LeagueTableAccessor";
import { PointsLadder } from "../visualizations/PointsLadder";
import { PositionChart } from "../visualizations/LeaguePositionChart";
import { PopupWindow } from "../visualizations/shared/PopupWindow";
import { GameweekRange } from "./GameweekRange";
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
import { BREWER } from "../visualizations/shared/categoricalPalette";
import { loadPresets, storePresets, type Preset } from "../../data/filterPresets";
import "./OverviewTab.css";

const MIN_GAMEWEEK = 1;
//The mini-league panel has a fixed size: room for this many clubs.
const MINI_LEAGUE_CLUBS = 6;
const MINI_LEAGUE_HEIGHT = 186;
//Legend for the ladder's season zones (same colours as PointsLadder.tsx).
const LADDER_ZONES = [
    { label: "Champions League", colour: BREWER.championsLeague },
    { label: "Europa League", colour: BREWER.europaLeague },
    { label: "Conference League", colour: BREWER.conferenceLeague },
    { label: "Relegation", colour: BREWER.relegation },
];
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

    //Saved filter sets (shown in the filter panel), kept in localStorage.
    const [presets, setPresets] = useState<Preset[]>(loadPresets);
    useEffect(() => {
        storePresets(presets);
    }, [presets]);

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
    const clubLabels = useMemo(() => new Map(clubs.map(club => [club.teamCode, club.shortName])), [clubs]);

    //Undo / redo over every change the user makes: selection, range, filters,
    //the bench and the saved filter sets.
    const historyKey = JSON.stringify({ selected: [...selectedTeams], range: gwRange, filters, bench, presets });
    const restore = useCallback(
        (state: { selected: string[]; range: [number, number]; filters: FilterRow[]; bench: Bench; presets: Preset[] }) => {
            setSelectedTeams(new Set(state.selected));
            setGwRange(state.range);
            setFilters(state.filters);
            setBench(state.bench);
            setPresets(state.presets);
        },
        []
    );
    const history = useHistory(historyKey, restore);
    const [miniLeagueOpen, setMiniLeagueOpen] = useState(false);
    const windowOpen = openMatch !== null || comparison !== null || miniLeagueOpen;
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
    const isSeasonTable = (table?.startGw ?? 1) <= 1;

    //Shared by the mini-league panel and its expanded pop-up.
    const miniLeagueProps = matches
        ? {
              matches,
              clubs,
              selectedTeams,
              gwRange,
              filter: filterResult,
              hoveredMatch,
              onHoverMatch: setHoveredMatch,
              hoveredTeam,
              onHoverTeam: setHoveredTeam,
          }
        : null;

    return (
        <div className="ov">
            <OverviewHeader
                clubs={clubs}
                selectedTeams={selectedTeams}
                onSelectionChange={setSelectedTeams}
                hoveredTeam={hoveredTeam}
                onHoverTeam={setHoveredTeam}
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
                        label="League position after each gameweek"
                        legend={
                            passingCount !== null && (
                                <>
                                    <span>
                                        <i className="ov-glyph ov-glyph--ring" />
                                        passes the filter
                                    </span>
                                    <span>
                                        <i className="ov-glyph ov-glyph--triangle" />
                                        gameweek with a passing match
                                    </span>
                                </>
                            )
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
                        label="Gameweek range"
                    >
                        <GameweekRange range={gwRange} onChange={setGwRange} />
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "46 1 0", minHeight: 300 }}
                        label="Form: every result"
                        legend={
                            <>
                                <span>
                                    <i className="ov-swatch ov-swatch--W" />
                                    Win
                                </span>
                                <span>
                                    <i className="ov-swatch ov-swatch--D" />
                                    Draw
                                </span>
                                <span>
                                    <i className="ov-swatch ov-swatch--L" />
                                    Loss
                                </span>
                                <span>
                                    <i className="ov-swatch ov-swatch--blank" />
                                    No match
                                </span>
                                <span>
                                    <i className="ov-swatch ov-swatch--double" />
                                    Two matches
                                </span>
                                {bench.matches.length > 0 && (
                                    <span>
                                        <i className="ov-swatch ov-swatch--bench" />
                                        On the bench
                                    </span>
                                )}
                                {selectedTeams.size >= 2 && (
                                    <span>
                                        <i className="ov-swatch ov-swatch--h2h" />
                                        Played each other
                                    </span>
                                )}
                                {passingCount !== null && (
                                    <>
                                        <span>
                                            <i className="ov-swatch ov-swatch--passes" />
                                            Passes the filter
                                        </span>
                                        <span>
                                            <i className="ov-swatch ov-swatch--small" />
                                            Doesn’t
                                        </span>
                                    </>
                                )}
                            </>
                        }
                    >
                        {matches ? (
                            <FormGrid
                                matches={matches}
                                table={table}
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
                    >
                        <FilterPanel
                            rows={filters}
                            onRowsChange={setFilters}
                            data={filterData}
                            result={filterResult}
                            totalMatches={matches?.length ?? 0}
                            presets={presets}
                            onPresetsChange={setPresets}
                        />
                    </OverviewPanel>
                </div>
                <div className="ov__column ov__column--right">
                    <OverviewPanel
                        style={{ flex: "1 1 0", minHeight: 300 }}
                        label={`Points ladder, GW ${startGw}–${endGw}`}
                        legend={
                            isSeasonTable && (
                                <>
                                    {LADDER_ZONES.map(zone => (
                                        <span key={zone.label}>
                                            <i className="ov-zone" style={{ background: zone.colour }} />
                                            {zone.label}
                                        </span>
                                    ))}
                                </>
                            )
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
                        style={{ flex: "0 0 auto", height: selectedTeams.size >= 2 ? MINI_LEAGUE_HEIGHT : undefined }}
                        body="auto"
                        floatingBar
                        label="Selection mini-league"
                        actions={
                            selectedTeams.size >= 2 && (
                                <button type="button" className="ov-button" onClick={() => setMiniLeagueOpen(true)}>
                                    ⤢ Expand{selectedTeams.size > MINI_LEAGUE_CLUBS ? ` (${selectedTeams.size})` : ""}
                                </button>
                            )
                        }
                    >
                        {miniLeagueProps && (
                            <MiniLeague {...miniLeagueProps} onOpenMatch={openMatchWindow} maxClubs={MINI_LEAGUE_CLUBS} />
                        )}
                    </OverviewPanel>
                    <OverviewPanel
                        style={{ flex: "0 1 auto", minHeight: 190 }}
                        title="The bench"
                        caption="⌘/Ctrl-click a match or a player to bench it."
                        actions={
                            <button
                                type="button"
                                className="bench__clear"
                                disabled={bench.matches.length === 0 && bench.performances.length === 0}
                                onClick={() => setBench(EMPTY_BENCH)}
                            >
                                Clear all
                            </button>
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
                            onCompareMatches={items => setComparison({ kind: "matches", items })}
                            onComparePerformances={items => setComparison({ kind: "performances", items })}
                            maxCompare={MAX_COMPARE}
                        />
                    </OverviewPanel>
                </div>
            </div>

            {miniLeagueOpen && miniLeagueProps && (
                <PopupWindow
                    crumbs={[
                        { label: "Overview", onSelect: () => setMiniLeagueOpen(false) },
                        { label: `Mini-league · ${selectedTeams.size} clubs · GW ${startGw}–${endGw}` },
                    ]}
                    label="Selection mini-league"
                    onClose={() => setMiniLeagueOpen(false)}
                    fit
                >
                    <div className="mini-league-window">
                        <MiniLeague
                            {...miniLeagueProps}
                            onOpenMatch={matchIndex => {
                                setMiniLeagueOpen(false);
                                openMatchWindow(matchIndex);
                            }}
                        />
                    </div>
                </PopupWindow>
            )}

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
