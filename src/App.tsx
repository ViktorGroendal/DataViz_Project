import { useEffect, useState } from "react";

import "./styles/App.css";
import { LeagueTableAccessor } from "./data/LeagueTableAccessor";
import { LeagueTableView } from "./components/ui/LeagueTableView";

import type { LeagueTable } from "./types/LeagueTable";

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

    if (!leagueTableGw10) {
        return <p>Loading...</p>;
    }

    return (
        <main>
            <LeagueTableView table={leagueTableGw10} />
        </main>
    );
}

export default App;