import { ChartLegend, LegendItem } from "../shared/ChartLegend";

//"His share of the team": for each stat, one bar = his team's total in this
//match (everyone who played), split into his part (filled, his colour) and
//his team-mates' part (left unfilled inside the grey outline) - a stacked
//bar, part-to-whole (Reading03 p.14). Filled vs empty carries the split
//without relying on colour. All bars run 0-100 % of the team total, so the shares compare down
//the list; the counts are printed next to each bar. Raw match totals.

export interface ShareRow {
    label: string;
    decimals: number;
    his: number;
    team: number;
}

interface Props {
    rows: ShareRow[];
    ink: string;
    //His team's short name, for the legend.
    team: string;
}

const fmt = (v: number, decimals: number) => v.toFixed(decimals);

export function PlayerTeamShare({ rows, ink, team }: Props) {
    return (
        <div className="player-share">
            {rows.map(row => {
                const share = row.team > 0 ? Math.min(1, Math.max(0, row.his / row.team)) : 0;
                return (
                    <div key={row.label} className="player-share__row">
                        <span className="player-share__label">{row.label}</span>
                        <span className="player-share__bar" title={`${fmt(row.his, row.decimals)} of the team's ${fmt(row.team, row.decimals)}`}>
                            <span className="player-share__his" style={{ width: `${share * 100}%`, background: ink }} />
                        </span>
                        <span className="player-share__value">
                            <b>{fmt(row.his, row.decimals)}</b> of {fmt(row.team, row.decimals)}
                            <span className="player-share__pct"> · {row.team > 0 ? Math.round(share * 100) : 0} %</span>
                        </span>
                    </div>
                );
            })}
            <ChartLegend>
                <LegendItem swatch={<i className="player-share__swatch" style={{ background: ink }} />}>him</LegendItem>
                <LegendItem swatch={<i className="player-share__swatch player-share__swatch--team" />}>team-mates</LegendItem>
                <LegendItem>whole bar = {team} total in this match</LegendItem>
            </ChartLegend>
        </div>
    );
}
