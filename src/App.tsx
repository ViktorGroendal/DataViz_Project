import { useEffect, useState } from "react";

import "./styles/App.css";
import { LeagueTableAccessor } from "./data/LeagueTableAccessor";

import type { LeagueTable } from "./types/LeagueTable";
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
import { OverviewTab } from "./components/tabs/OverviewTab";

type Tab = "overview" | "tab2" | "tab3" | "tab4";

function App() {
    const [activeTab, setActiveTab] = useState<Tab>("overview");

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
            

            <div style={{
                width: '100vw',
                height: '100vh',
                backgroundColor: 'orange',
                display: 'flex',
                flexDirection: 'column',
            }}>
                <div style={{display: 'flex', height: '10vh'}}>
                    <div style={{backgroundColor: 'green', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}} onClick={() => setActiveTab("overview")} >
                        <h3 style={{margin: 0, padding: 0}}>Overview</h3>
                    </div>
                    <div style={{backgroundColor: 'red', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}} onClick={() => setActiveTab("tab2")} >
                        <h3 style={{margin: 0, padding: 0}}>Tab 2</h3>
                    </div>
                    <div style={{backgroundColor: 'blue', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}} onClick={() => setActiveTab("tab3")} >
                        <h3 style={{margin: 0, padding: 0}}>Tab 3</h3>
                    </div>
                    <div style={{backgroundColor: 'purple', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}} onClick={() => setActiveTab("tab4")} >
                        <h3 style={{margin: 0, padding: 0}}>Tab 4</h3>
                    </div>
                </div>
                {activeTab === "overview" && (
                    <OverviewTab table={leagueTableGw10} teamPositions={teamPositionsMap} />
                )}
                {activeTab === "tab2" && <p>Tab 2 coming soon</p>}
                {activeTab === "tab3" && <p>Tab 3 coming soon</p>}
                {activeTab === "tab4" && <p>Tab 4 coming soon</p>}
            </div>

            {/**     
            
            
            <MinuteHistogramView
              stats={minuteStats}
            />
            <GoalHeatmapView
              stats={goalStats}
            />
            <PenaltyScatterView
              penalties={penalties}
            />
            */}
        </main>
    );
}

export default App;
