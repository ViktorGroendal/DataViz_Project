import { useState } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamPositionsMap } from "../../types/TeamPosition";
import { LeagueTableView } from "../ui/LeagueTableView";
import { PositionChart } from "../visualizations/LeaguePositionChart";
import { ClubSelector } from "../visualizations/shared/ClubSelector";

interface OverviewTabProps {
    table: LeagueTable;
    teamPositions: TeamPositionsMap;
}

export function OverviewTab({ table, teamPositions }: OverviewTabProps) {
    const [selectedTeams, setSelectedTeams] = useState<Set<string>>(
        new Set(teamPositions.keys())
    );

    function toggleTeam(team: string) {
        setSelectedTeams(previous => {
            const next = new Set(previous);

            if (next.has(team)) {
                next.delete(team);
            } else {
                next.add(team);
            }

            return next;
        });
    }

    return (
        <>
            <div style={{display: 'flex', height: '10vh'}}>
                <div style={{backgroundColor: 'orange', flex: 1}}>
                    <ClubSelector
                        teams={Array.from(teamPositions.values())}
                        selectedTeams={selectedTeams}
                        onToggle={toggleTeam}
                        onSelectAll={() => setSelectedTeams(new Set(teamPositions.keys()))}
                        onClear={() => setSelectedTeams(new Set())}
                    />
                </div>
                <div style={{backgroundColor: 'red', flex: 1}}>
                    Here there will be a GameWeek selector, which will allow you to select a specific GameWeek to view the data for. This will update the visualizations below accordingly.
                </div>
            </div>
            <div style={{display: 'flex', height: '80vh', backgroundColor: 'yellow', flexDirection: 'row'}}>
                <div style={{flex: '2', backgroundColor: 'lightgray', display: 'flex', flexDirection: 'column'}}>
                    <div style={{backgroundColor: 'purple', flex: 1,}}>
                        <PositionChart teams={teamPositions} selectedTeams={selectedTeams} />
                    </div>
                    <div style={{backgroundColor: 'red', flex: 1}}>
                        <text>Make the form chart here</text>
                    </div>
                </div>
                <div style={{flex: '1', backgroundColor: 'lightblue'}}>
                    <LeagueTableView table={table} />
                </div>
                <div style={{flex: '2', backgroundColor: 'lightgreen'}}>
                    <text>Make the waffle chart here</text>
                </div>
            </div>
        </>
    );
}
