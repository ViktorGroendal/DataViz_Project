import type { FullMinuteStats } from "./MinuteStats";

export interface MinuteBin {
    label: string;
    amount: number;
    binSize: number;
}

export type BinType = "Goal" | "Shot" | "xG";

function findLatestEventInExtraTime(stats: FullMinuteStats): [number, number] {
    const firstHalf = stats.rows.filter(row => {
        return row.addedTime !== 0 && row.minute === 45
    }).map(row => row.addedTime).reduce((prev, curr) => {
        return Math.max(prev, curr)
    }, 0);

    const secondHalf = stats.rows.filter(row => {
        return row.addedTime !== 0 && row.minute === 90
    }).map(row => row.addedTime).reduce((prev, curr) => {
        return Math.max(prev, curr)
    }, 0);

    return [firstHalf,secondHalf]
}

export function binMinutes(stats: FullMinuteStats, binSize: number, binType: BinType): MinuteBin[] {
    if(binSize <= 0 || 45 % binSize != 0) {
        return [];
    }

    const _ = findLatestEventInExtraTime(stats);

    const bins: MinuteBin[] = [];
    for(let start = 1; start <= 90 ; start += binSize) {
        const end = start + (binSize - 1);
        bins.push({
            label: `${end}'`,
            amount: 0,
            binSize: binSize,
        });

        if(end === 45) {
            bins.push({
                label: "45'+",
                amount: 0,
                binSize: binSize,
            });
        }

        if(end === 90) {
            bins.push({
                label: "90'+",
                amount: 0,
                binSize: binSize,
            });
        }
    }
    for(const row of stats.rows) {
        const amount = binType === "Goal" ? row.goals : (binType === "Shot" ? row.shots : row.xG);

        if(row.minute == 45 && row.addedTime > 0) {
            const bin = bins.find((bin) => bin.label === "45'+");
            if (bin) bin.amount += amount;
            continue;
        }
        if(row.minute == 90 && row.addedTime > 0) {
            const bin = bins.find((bin) => bin.label === "90'+");
            if (bin) bin.amount += amount;
            continue;
        }

        const start = Math.floor((row.minute - 1) / binSize) * binSize + 1;
        const end = start + (binSize - 1);

        const bin = bins.find(
            (bin) => bin.label === `${end}'`
        );

        if (bin) {
            bin.amount += amount;
        }
    }

    return bins;
}