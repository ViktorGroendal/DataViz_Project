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

    function openMatchWindow(matchIndex: number) {
        //The pointer leaves the charts for the window, so drop their hover state.
        setHoveredTeam(null);
        setHoveredMatch(null);
        setOpenMatch(matchIndex);
    }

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
                            />
                        ) : (
                            <p>Loading matches…</p>
                        )}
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
                        <div className="overview-tab__panel" style={{flex: 1, flexDirection: 'column', display: 'flex'}}>
                            <div style={{display: 'flex', flex: 1}}>
                                <p>Free slot (the waffle chart moved to the bottom panel)</p>
                            </div>
                            <div style={{display: 'flex', flex: 1, backgroundColor: '#202929'}}>
                                <p>Here is a thing</p>
                            </div>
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
                            />
                        ) : (
                            <p>Loading matches…</p>
                        )}
                    </div>
                </div>
            </div>

            {openMatch !== null && matchById(matches, openMatch) && (
                <MatchWindow
                    match={matchById(matches, openMatch)!}
                    positions={teamPositions}
                    onClose={() => setOpenMatch(null)}
                />
            )}
        </>
    );
}

function matchById(matches: Match[] | null, index: number): Match | undefined {
    return matches?.find(match => match.index === index);
}
