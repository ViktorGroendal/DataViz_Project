import type { FullGoalStats } from "../../types/GoalStats";
import { GoalHeatmap } from "./GoalHeatmap";
import "./GoalHeatmapView.css";

interface Props {
    stats: FullGoalStats;
}

// Fixed at 18x6 rather than user-selectable: it divides the goal's true
// 7.32m x 2.44m frame into exactly square ~0.41m cells, since
// 7.32/18 == 2.44/6 (both 0.4067). That keeps the grid itself visibly
// undistorted -- reinforcing that the chart is drawn to scale -- and with
// ~1000 goals across a season still averages a reasonable ~9 goals/cell.
const COLS = 18;
const ROWS = 6;

export function GoalHeatmapView({ stats }: Props) {
    return (
        <section className="goal-heatmap">
            <div className="goal-heatmap__header">
                <div>
                    <h2>Where goals are scored in the goal mouth</h2>
                    <p>Premier League 2025/26</p>
                </div>
            </div>

            <GoalHeatmap stats={stats} cols={COLS} rows={ROWS} />
        </section>
    );
}
