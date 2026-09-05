import { useEffect, useState } from "react";

import "./styles/App.css";
import { LeagueTableAccessor } from "./data/LeagueTableAccessor";
import { LeagueTableView } from "./components/ui/LeagueTableView";

import type { LeagueTable } from "./types/LeagueTable";
import { PositionChart } from "./components/visualizations/LeaguePositionChart";
import type { TeamPositionsMap } from "./types/TeamPosition";
import { PositionAccessor } from "./data/PositionAccessor";

function App() {
    const [leagueTableGw10, setLeagueTableGw10] =
        useState<LeagueTable | null>(null);

    useEffect(() => {
        async function loadLeagueTable() {
            const table =
                await new LeagueTableAccessor()
                    .getLeagueTableInterval(10, 22);

            setLeagueTableGw10(table);
        }

        loadLeagueTable();
    }, []);

    const [teamPositionsMap, setTeamPositionsMap] =
        useState<TeamPositionsMap | null>(null);

    useEffect(() => {
        async function loadTeamPositionsMap() {
            const positionsMap =
                await new PositionAccessor().getPositionsMap();

            setTeamPositionsMap(positionsMap);
        }

        loadTeamPositionsMap();
    }, []);

    if (!leagueTableGw10 || !teamPositionsMap) {
        return <p>Loading...</p>;
    }

    return (
        <main>
            <LeagueTableView table={leagueTableGw10} />
            <PositionChart teams={teamPositionsMap}/>
        </main>
    );
}

export default App;