import type { FullPenalties } from "../../types/Penalty";
import { PenaltyScatter } from "./PenaltyScatter";
import "./PenaltyScatterView.css";

interface Props {
    penalties: FullPenalties;
}

export function PenaltyScatterView({ penalties }: Props) {
    return (
        <section className="penalty-scatter">
            <div className="penalty-scatter__header">
                <div>
                    <h2>Every penalty this season</h2>
                    <p>Premier League 2025/26</p>
                </div>
            </div>

            <PenaltyScatter penalties={penalties} />
        </section>
    );
}
