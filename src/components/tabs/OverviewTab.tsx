import { useEffect, useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { LeagueTableAccessor } from "../../data/LeagueTableAccessor";
import { LeagueTableView } from "../ui/LeagueTableView";
import { PositionChart } from "../visualizations/LeaguePositionChart";
import { ClubSelector } from "../visualizations/shared/ClubSelector";
import { GameWeekSelector } from "../visualizations/shared/GameWeekSelector";

const MIN_GAMEWEEK = 1;
const MAX_GAMEWEEK = 38;

interface OverviewTabProps {
    teamPositions: TeamPositionsMap;
}

export function OverviewTab({ teamPositions }: OverviewTabProps) {
    const [selectedTeams, setSelectedTeams] = useState<Set<string>>(
        new Set(teamPositions.keys())
    );

    const [gwRange, setGwRange] = useState<[number, number]>([
        MIN_GAMEWEEK,
        MAX_GAMEWEEK,
    ]);

    const [table, setTable] = useState<LeagueTable | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function loadTable() {
            const [startGw, endGw] = gwRange;
            const nextTable = await new LeagueTableAccessor().getLeagueTableInterval(
                startGw,
                endGw
            );

            if (!cancelled) {
                setTable(nextTable);
            }
        }

        loadTable();

        return () => {
            cancelled = true;
        };
    }, [gwRange]);

    return (
        <>
            <div className="overview-tab__controls">
                <div className="overview-tab__control">
                    <ClubSelector
                        teams={Array.from(teamPositions.values())}
                        selectedTeams={selectedTeams}
                        onSelectionChange={setSelectedTeams}
                    />
                </div>
                <div className="overview-tab__control">
                    <GameWeekSelector
                        min={MIN_GAMEWEEK}
                        max={MAX_GAMEWEEK}
                        range={gwRange}
                        onChange={setGwRange}
                    />
                </div>
            </div>
            <div className="overview-tab__grid">
                <div className="overview-tab__column" style={{flex: '2'}}>
                    <div className="overview-tab__panel" style={{flex: 1}}>
                        <PositionChart
                            teams={teamPositions}
                            selectedTeams={selectedTeams}
                            gwRange={gwRange}
                        />
                    </div>
                    <div className="overview-tab__panel overview-tab__panel--placeholder" style={{flex: 1}}>
                        Make the form chart here
                    </div>
                </div>
                <div className="overview-tab__panel" style={{flex: '1'}}>
                    {table ? (
                        <LeagueTableView table={table} />
                    ) : (
                        <p>Loading table…</p>
                    )}
                </div>
                <div className="overview-tab__panel overview-tab__panel--placeholder" style={{flex: '1'}}>
                    Make the waffle chart here
                </div>
            </div>
        </>
    );
}
