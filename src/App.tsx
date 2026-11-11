import { useEffect, useState } from "react";

import "./styles/App.css";
import "./styles/MainHub.css";

import type { TeamPositionsMap } from "./types/TeamPosition";
import { PositionAccessor } from "./data/PositionAccessor";
import { MinuteStatsAccessor } from "./data/MinuteStatsAccessor";
import type { FullMinuteStats } from "./types/MinuteStats";
import { GoalAccessor } from "./data/GoalAccessor";
import type { FullGoalStats } from "./types/GoalStats";
import { PenaltyAccessor } from "./data/PenaltyAccessor";
import type { FullPenalties } from "./types/Penalty";
import { OverviewTab } from "./components/tabs/OverviewTab";

type Tab = "overview" | "tab2" | "tab3" | "tab4";

function App() {
    const [activeTab, setActiveTab] = useState<Tab>("overview");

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
      //Load once. Without the empty dependency list this effect ran after
      //every render, and its new state caused the next render: an endless
      //re-render (and CSV re-fetch) loop that kept the whole Overview busy.
    }, []);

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

    if (!teamPositionsMap || !minuteStats || !goalStats || !penalties) {
        return <p>Loading...</p>;
    }

    return (
        <main>
            

            <div className="main-hub">
                <OverviewTab teamPositions={teamPositionsMap} />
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
