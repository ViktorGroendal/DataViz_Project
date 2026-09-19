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
                    Here there will be a GameWeek selector, which will allow you to select a specific GameWeek to view the data for. This will update the visualizations below accordingly.
                </div>
            </div>
            <div className="overview-tab__grid">
                <div className="overview-tab__column" style={{flex: '2'}}>
                    <div className="overview-tab__panel" style={{flex: 1}}>
                        <PositionChart teams={teamPositions} selectedTeams={selectedTeams} />
                    </div>
                    <div className="overview-tab__panel overview-tab__panel--placeholder" style={{flex: 1}}>
                        Make the form chart here
                    </div>
                </div>
                <div className="overview-tab__panel" style={{flex: '1'}}>
                    <LeagueTableView table={table} />
                </div>
                <div className="overview-tab__panel overview-tab__panel--placeholder" style={{flex: '1'}}>
                    Make the waffle chart here
                </div>
            </div>
        </>
    );
}
