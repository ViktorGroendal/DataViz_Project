import * as d3 from "d3";
import { useElementSize } from "../shared/useElementSize";
import { CONTEXT_GREY, dimClass, type CompareItem } from "./compareItems";
import { ItemMark } from "./ItemMark";
import type { ClockEvent, MatchClock } from "./matchClock";

//Game-state timelines: the running goal difference over the match as a
//step line, one small multiple per compared item on identical scales
//(juxtaposition, Lecture05 s30; Kirk's instance chart, Reading03 p.32), with
//the item's own events picked out (filled / open marks in its colour and
//shape) and every other goal as a small grey dot. The minutes a player was
//on the pitch are a grey bar under the line. Next to each row: the match
//context (position before the game, result, comeback, derby, ...).
//
//Compact mode (4+ items): one thin row per item on the same minute axis;
//the context moves into a table below (handled by the caller).

export interface TimelineStep {
    event: ClockEvent;
    //Goal difference after this goal, from the row's point of view.
    diff: number;
}

export interface TimelineMark {
    event: ClockEvent;
    diff: number;
    //filled = the item's goal / a home goal; open = an assist / an away goal;
    //context = any other goal (grey dot).
    style: "filled" | "open" | "context";
    label?: string;
}

export interface TimelineRow {
    item: CompareItem;
    title: string;
    subtitle: string;
    //Null when the event data's goals don't add up to the final score.
    steps: TimelineStep[] | null;
    marks: TimelineMark[];
    onPitch?: { from: ClockEvent | null; to: ClockEvent | null; fromLabel?: string; toLabel?: string };
    facts: [string, string][];
    note?: string;
}

interface Props {
    rows: TimelineRow[];
    clock: MatchClock;
    //What the y axis means, e.g. "Goal difference from his team's side".
    yCaption: string;
    compact: boolean;
    //Draw the facts next to each row (wide windows); otherwise the caller
    //shows them in a table.
    showFacts: boolean;
    hovered: string | null;
    onHover: (letter: string | null) => void;
}

const LABEL_W = 168;
const FACTS_W = 300;
const TIER = 14;
const CHAR_W = 6.1;

interface PlacedLabel {
    x: number;
    y: number;
    text: string;
    tier: number;
    textX: number;
}

//Labels sit in up to three tiers above the plot; each takes the lowest
//tier where it doesn't overlap the previous label in that tier.
function placeLabels(marks: { x: number; y: number; text: string }[], left: number, right: number): PlacedLabel[] {
    const ends = [-Infinity, -Infinity, -Infinity];
    return marks.map(mark => {
        const width = mark.text.length * CHAR_W;
        let textX = Math.min(right - width, Math.max(left, mark.x - width / 2));
        let tier = ends.findIndex(end => end < textX - 8);
        if (tier === -1) {
            tier = ends.indexOf(Math.min(...ends));
            textX = ends[tier] + 8;
        }
        ends[tier] = textX + width;
        return { ...mark, tier, textX };
    });
}

export function GameStateTimelines({ rows, clock, yCaption, compact, showFacts, hovered, onHover }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const plotLeft = LABEL_W + 36;
    const plotRight = Math.max(plotLeft + 200, width - (showFacts ? FACTS_W + 24 : 16));
    const x = d3.scaleLinear().domain([0, clock.end]).range([plotLeft, plotRight]);

    const diffs = rows.flatMap(row => [...(row.steps ?? []).map(step => step.diff), ...row.marks.map(mark => mark.diff)]);
    const lo = Math.min(-1, d3.min(diffs) ?? 0);
    const hi = Math.max(1, d3.max(diffs) ?? 0);
    const plotH = Math.max(56, Math.min(110, (hi - lo) * 14));
    const tiers = 3;
    const rowH = compact ? 34 : tiers * TIER + 10 + plotH + 54;

    const axis = (y: number) => (
        <g className="cmp-axis">
            {clock.ticks.map(tick => (
                <text key={tick.label} x={x(tick.at)} y={y} textAnchor={tick.anchor ?? "middle"}>
                    {tick.label}
                </text>
            ))}
        </g>
    );

    const height = compact ? rows.length * rowH + 30 : rows.length * rowH + 22;

    return (
        <div ref={ref} className="cmp-chart">
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label={`${yCaption}, one row per compared item`}>
                    {!compact && (
                        <text className="cmp-caption" x={plotLeft} y={12}>
                            {yCaption}
                        </text>
                    )}
                    {rows.map((row, r) => {
                        const top = (compact ? 0 : 22) + r * rowH;
                        const handlers = {
                            onMouseEnter: () => onHover(row.item.letter),
                            onMouseLeave: () => onHover(null),
                        };
                        const on = row.onPitch?.from ? clock.at(row.onPitch.from) : 0;
                        const off = row.onPitch?.to ? clock.at(row.onPitch.to) : clock.end;

                        if (compact) {
                            const cy = top + 16;
                            return (
                                <g key={row.item.letter} className={dimClass(hovered, row.item.letter)} {...handlers}>
                                    <rect className="cmp-hit" x={0} y={top} width={width} height={rowH} />
                                    <ItemMark item={row.item} x={7} y={cy} size={70} />
                                    <text className="cmp-row-title" x={18} y={cy + 4}>
                                        {row.item.letter} {row.title}
                                    </text>
                                    <rect className="cmp-band" x={plotLeft} width={plotRight - plotLeft} y={cy - 9} height={18} />
                                    {row.onPitch && (
                                        <rect fill={CONTEXT_GREY} x={x(on)} width={Math.max(1, x(off) - x(on))} y={cy + 6} height={3} />
                                    )}
                                    {row.marks.map((mark, i) => {
                                        const mx = x(clock.at(mark.event));
                                        return mark.style === "context" ? (
                                            <line key={i} x1={mx} x2={mx} y1={cy - 5} y2={cy + 3} stroke={CONTEXT_GREY} strokeWidth={1.5} />
                                        ) : (
                                            <ItemMark key={i} item={row.item} x={mx} y={cy - 1} size={80} open={mark.style === "open"} title={mark.label} />
                                        );
                                    })}
                                    {row.steps === null && (
                                        <text className="cmp-muted-svg" x={plotLeft + 6} y={cy + 4}>
                                            running score not recorded
                                        </text>
                                    )}
                                </g>
                            );
                        }

                        const plotTop = top + tiers * TIER + 10;
                        const y = d3.scaleLinear().domain([lo, hi]).range([plotTop + plotH, plotTop]);
                        const steps = row.steps ?? [];
                        const points: [number, number][] = [[0, 0]];
                        for (const step of steps) {
                            const at = clock.at(step.event);
                            points.push([at, points[points.length - 1][1]], [at, step.diff]);
                        }
                        points.push([clock.end, points[points.length - 1][1]]);
                        const labelled = placeLabels(
                            row.marks
                                .filter(mark => mark.label && mark.style !== "context")
                                .map(mark => ({ x: x(clock.at(mark.event)), y: y(mark.diff), text: mark.label! })),
                            plotLeft,
                            plotRight + 20
                        );
                        const barY = plotTop + plotH + 10;
                        return (
                            <g key={row.item.letter} className={dimClass(hovered, row.item.letter)} {...handlers}>
                                <rect className="cmp-hit" x={0} y={top} width={width} height={rowH} />
                                {r > 0 && <line className="cmp-rule" x1={0} x2={width} y1={top - 4} y2={top - 4} />}
                                <ItemMark item={row.item} x={8} y={top + 18} size={90} />
                                <text className="cmp-row-title" x={20} y={top + 22}>
                                    {row.item.letter} {row.title}
                                </text>
                                <text className="cmp-row-sub" x={20} y={top + 40}>
                                    {row.subtitle}
                                </text>
                                {row.note && (
                                    <text className="cmp-row-sub" x={20} y={top + 56}>
                                        {row.note}
                                    </text>
                                )}
                                {clock.stoppage.map(([a, b]) => (
                                    <rect key={a} className="cmp-band" x={x(a)} width={x(b) - x(a)} y={y(hi)} height={y(lo) - y(hi)} />
                                ))}
                                {d3.range(lo, hi + 1).map(v => (
                                    <line key={v} className={v === 0 ? "cmp-zero" : "cmp-grid"} x1={plotLeft} x2={plotRight} y1={y(v)} y2={y(v)} />
                                ))}
                                {[lo, 0, hi].map(v => (
                                    <text key={v} className="cmp-tick" x={plotLeft - 6} y={y(v) + 3.5} textAnchor="end">
                                        {v > 0 ? `+${v}` : v === 0 ? "level" : `−${-v}`}
                                    </text>
                                ))}
                                {row.steps === null ? (
                                    <text className="cmp-muted-svg" x={plotLeft + 6} y={y(0) - 6}>
                                        Running score not recorded for this match
                                    </text>
                                ) : (
                                    <path
                                        d={d3.line().x(p => x(p[0])).y(p => y(p[1]))(points) ?? undefined}
                                        fill="none"
                                        stroke={row.item.colour}
                                        strokeWidth={2.2}
                                    />
                                )}
                                {row.marks.map((mark, i) =>
                                    mark.style === "context" ? (
                                        <circle key={i} cx={x(clock.at(mark.event))} cy={y(mark.diff)} r={2.6} fill={CONTEXT_GREY}>
                                            {mark.label && <title>{mark.label}</title>}
                                        </circle>
                                    ) : (
                                        <ItemMark
                                            key={i}
                                            item={row.item}
                                            x={x(clock.at(mark.event))}
                                            y={y(mark.diff)}
                                            size={110}
                                            open={mark.style === "open"}
                                            title={mark.label}
                                        />
                                    )
                                )}
                                {labelled.map((label, i) => {
                                    const ty = top + 11 + label.tier * TIER;
                                    return (
                                        <g key={i}>
                                            <text className="cmp-label" x={label.textX} y={ty}>
                                                {label.text}
                                            </text>
                                            <line
                                                className="cmp-leader"
                                                stroke={row.item.colour}
                                                x1={label.x}
                                                x2={label.x}
                                                y1={ty + 3}
                                                y2={label.y - 7}
                                            />
                                        </g>
                                    );
                                })}
                                {row.onPitch && !row.marks.some(mark => mark.style !== "context") && (
                                    <text className="cmp-muted-svg" x={plotLeft} y={top + 11}>
                                        No goal or assist with a recorded time
                                    </text>
                                )}
                                {row.onPitch && (
                                    <>
                                        <rect fill={CONTEXT_GREY} x={x(on)} width={Math.max(1, x(off) - x(on))} y={barY} height={6} />
                                        {row.onPitch.fromLabel && (
                                            <text className="cmp-tick" x={x(on)} y={barY + 17} textAnchor="middle">
                                                {row.onPitch.fromLabel}
                                            </text>
                                        )}
                                        {row.onPitch.toLabel && (
                                            <text className="cmp-tick" x={x(off)} y={barY + 17} textAnchor="middle">
                                                {row.onPitch.toLabel}
                                            </text>
                                        )}
                                    </>
                                )}
                                {axis(barY + 32)}
                                {showFacts &&
                                    row.facts.map(([key, value], i) => (
                                        <g key={key}>
                                            <text className="cmp-fact-key" x={plotRight + 24} y={top + 22 + i * 18}>
                                                {key}
                                            </text>
                                            <text className="cmp-fact" x={plotRight + 24 + 86} y={top + 22 + i * 18}>
                                                {value}
                                            </text>
                                        </g>
                                    ))}
                            </g>
                        );
                    })}
                    {compact && axis(rows.length * rowH + 14)}
                </svg>
            )}
        </div>
    );
}
