//Star glyph for one performance: one spoke per stat (same order for every
//player), the spoke's length the player's percentile in that stat among the
//season's performances in the same peer group (0 at the centre, 100 at the
//rim). Small multiples of the same glyph on the pitch let you compare
//players at a glance by shape: "glyphs facilitate a rough estimation and
//comparison of the properties of data elements" (Reading08 p.7-9, p.15;
//star glyphs, Lecture08 s40-44), placed where the player stood (glyphs
//embedded in space, Reading10 p.7-9). A deliberate exception to our
//no-radial rule, for these small glyphs only (group decision).
//A faint hexagon marks 100 %; a missing stat gets no vertex and a small
//"x" at the end of its spoke - missing is never drawn as 0.

interface Props {
    values: (number | null)[];
    radius: number;
    colour: string;
    //Show axis labels around the glyph (the legend glyph).
    labels?: string[];
    //Dashed rim for substitutes.
    dashed?: boolean;
}

const angleOf = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

export function StarGlyph({ values, radius, colour, labels, dashed = false }: Props) {
    const n = values.length;
    const point = (i: number, share: number) => [Math.cos(angleOf(i, n)) * radius * share, Math.sin(angleOf(i, n)) * radius * share];
    const rim = values.map((_, i) => point(i, 1).join(",")).join(" ");
    const present = values.map((v, i) => (v === null ? null : point(i, Math.max(0.04, v / 100)))).filter((p): p is number[] => p !== null);
    return (
        <g>
            <polygon
                points={rim}
                fill="#fcfcfb"
                fillOpacity={0.85}
                stroke={dashed ? "#52514e" : "#b4b2a9"}
                strokeWidth={dashed ? 1 : 0.8}
                strokeDasharray={dashed ? "2 1.5" : undefined}
            />
            {values.map((_, i) => {
                const [x, y] = point(i, 1);
                return <line key={i} x1={0} y1={0} x2={x} y2={y} stroke="#d6d5d0" strokeWidth={0.7} />;
            })}
            {present.length >= 2 && (
                <polygon points={present.map(p => p.join(",")).join(" ")} fill={colour} fillOpacity={0.55} stroke={colour} strokeWidth={1.3} />
            )}
            {values.map((v, i) => {
                if (v !== null) {
                    return null;
                }
                const [x, y] = point(i, 1);
                return <path key={`m${i}`} d={`M${x - 2},${y - 2}L${x + 2},${y + 2}M${x + 2},${y - 2}L${x - 2},${y + 2}`} stroke="#52514e" strokeWidth={1} />;
            })}
            {labels &&
                labels.map((label, i) => {
                    const [x, y] = point(i, 1.22);
                    return (
                        <text
                            key={label}
                            x={x}
                            y={y}
                            dy="0.32em"
                            textAnchor={Math.abs(x) < 4 ? "middle" : x > 0 ? "start" : "end"}
                            fontSize={10}
                            fill="#52514e"
                        >
                            {label}
                        </text>
                    );
                })}
        </g>
    );
}
