import { useEffect, useState } from "react";

import "./styles/App.css";
import { LeagueTableAccessor } from "./data/LeagueTableAccessor";
import { LeagueTableView } from "./components/ui/LeagueTableView";

import type { LeagueTable } from "./types/LeagueTable";
import { PositionChart } from "./components/visualizations/LeaguePositionChart";
import type { TeamPositionsMap } from "./types/TeamPosition";
import { PositionAccessor } from "./data/PositionAccessor";
import { MinuteStatsAccessor } from "./data/MinuteStatsAccessor";
import type { FullMinuteStats } from "./types/MinuteStats";
import { MinuteHistogramView } from "./components/visualizations/MinuteHistogramView";
import { GoalAccessor } from "./data/GoalAccessor";
import type { FullGoalStats } from "./types/GoalStats";
import { GoalHeatmapView } from "./components/visualizations/GoalHeatmapView";
import { PenaltyAccessor } from "./data/PenaltyAccessor";
import type { FullPenalties } from "./types/Penalty";
import { PenaltyScatterView } from "./components/visualizations/PenaltyScatterView";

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

    const [minuteStats, setMinuteStats] = useState<FullMinuteStats | null>(null);

    useEffect(() => {
      async function loadMinuteStats() {
        const minuteStats = await new MinuteStatsAccessor().getMinuteStatsByGw(38);

        setMinuteStats(minuteStats);
      }

      loadMinuteStats();
    });

    const [goalStats, setGoalStats] = useState<FullGoalStats | null>(null);

    useEffect(() => {
        async function loadGoalStats() {
            const goalStats = await new GoalAccessor().getGoalStatsByGw(38);

            setGoalStats(goalStats);
        }

        loadGoalStats();
    }, []);

    const [penalties, setPenalties] = useState<FullPenalties | null>(null);

    useEffect(() => {
        async function loadPenalties() {
            const penalties = await new PenaltyAccessor().getAllPenalties();

            setPenalties(penalties);
        }

        loadPenalties();
    }, []);

    if (!leagueTableGw10 || !teamPositionsMap || !minuteStats || !goalStats || !penalties) {
        return <p>Loading...</p>;
    }

    return (
        <main>
            <LeagueTableView table={leagueTableGw10} />
            <PositionChart teams={teamPositionsMap}/>
            <MinuteHistogramView
              stats={minuteStats}
            />
            <GoalHeatmapView
              stats={goalStats}
            />
            <PenaltyScatterView
              penalties={penalties}
            />
        </main>
    );
}

export default App;
