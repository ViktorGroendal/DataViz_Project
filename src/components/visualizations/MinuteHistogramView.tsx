import { useState } from "react";
import type { FullMinuteStats } from "../../types/MinuteStats";
import type { BinType } from "../../types/MinuteBin";
import { MinuteHistogram } from "./MinuteHistogram";

interface Props {
    stats: FullMinuteStats;
}

export function MinuteHistogramView({ stats }: Props) {
    const [binType, setBinType] = useState<BinType>("Goal");
    const [binSize, setBinSize] = useState(5);

    return (
        <section className="minute-histogram">
            <div className="minute-histogram__header">
                <div>
                    <h2>{binType}s by match minute</h2>
                    <p>
                        Premier League 2025/26
                    </p>
                </div>

                <div className="minute-histogram__controls">
                    <div className="metric-selector">
                        {(["Goal", "Shot", "xG"] as BinType[]).map(type => (
                            <button
                                key={type}
                                className={binType === type ? "active" : ""}
                                onClick={() => setBinType(type)}
                            >
                                {type}
                            </button>
                        ))}
                    </div>

                    <select
                        value={binSize}
                        onChange={event =>
                            setBinSize(Number(event.target.value))
                        }
                    >
                        <option value={1}>1 minute</option>
                        <option value={3}>3 minutes</option>
                        <option value={5}>5 minutes</option>
                        <option value={9}>9 minutes</option>
                        <option value={15}>15 minutes</option>
                    </select>
                </div>
            </div>

            <MinuteHistogram
                stats={stats}
                binSize={binSize}
                binType={binType}
            />
        </section>
    );
}