//Star glyph for one performance, drawn like the star glyphs in the lecture
//(Lecture08 s42, "Glyph variants": spokes from a centre point whose LENGTHS
//are the values, with the spoke ends joined into an outline). One spoke per
//stat, in the same order for every player; a spoke's length is the
//player's match value on a fixed season scale (data/matchGlyphs.ts: 0 = the
//centre point, full length = the season's 99th percentile for that stat).
//A value above it is drawn at full length with a short bar across the tip. Small multiples
//of the same glyph on the pitch let you compare players at a glance by
//shape: "glyphs facilitate a rough estimation and comparison of the
//properties of data elements" (Reading08 p.7-9, p.15), placed where the
//player stood (glyphs embedded in space, Reading10 p.7-9). A deliberate
//exception to our no-radial rule, for these small glyphs only (group
//decision).
//
//There is no reference rim on the pitch (as in the lecture's glyphs): only
//the data is drawn, so a strong performance is visibly a big star and a
//quiet one a small one. The legend glyph shows the full-length frame.
//A missing stat gets no spoke and a small "x" near the centre in its
//direction - missing is never drawn as 0.

interface Props {
    values: (number | null)[];
    radius: number;
    colour: string;
    //Show axis labels around the glyph and the 100 % frame (legend glyph).
    labels?: string[];
    //Dashed outline for substitutes.
    dashed?: boolean;
    //Hover text per spoke (e.g. "xG 0.04"), shown over that spoke's slice of
    //the glyph and its label (player window).
    tips?: string[];
}

const angleOf = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

export function StarGlyph({ values, radius, colour, labels, dashed = false, tips }: Props) {
    const n = values.length;
    const point = (i: number, share: number) => [Math.cos(angleOf(i, n)) * radius * share, Math.sin(angleOf(i, n)) * radius * share];
    const ends = values.map((v, i) => (v === null ? null : point(i, Math.min(1, Math.max(0.06, v / 100)))));
    const present = ends.filter((p): p is number[] => p !== null);
    const frame = labels ? values.map((_, i) => point(i, 1).join(",")).join(" ") : null;
    return (
        <g>
            {/* Light backing so pitch markings don't run through the star. */}
            <circle r={radius + 1} fill="#fcfcfb" fillOpacity={0.7} />
            {frame && (
                <>
                    <polygon points={frame} fill="none" stroke="#8a8984" strokeWidth={0.8} strokeDasharray="2 2" />
                    {values.map((_, i) => {
                        const [x, y] = point(i, 1);
                        return <line key={`f${i}`} x1={0} y1={0} x2={x} y2={y} stroke="#8a8984" strokeWidth={0.8} strokeDasharray="2 2" />;
                    })}
                </>
            )}
            {present.length >= 2 && (
                <polygon
                    points={present.map(p => p.join(",")).join(" ")}
                    fill={colour}
                    fillOpacity={0.12}
                    stroke={colour}
                    strokeWidth={1.2}
                    strokeLinejoin="round"
                    strokeDasharray={dashed ? "2.5 1.5" : undefined}
                />
            )}
            {ends.map((end, i) =>
                end === null ? null : <line key={i} x1={0} y1={0} x2={end[0]} y2={end[1]} stroke={colour} strokeWidth={1.6} strokeLinecap="round" />
            )}
            {/* Above the reference: a bar across the tip of the spoke. */}
            {values.map((v, i) => {
                if (v === null || v <= 100) {
                    return null;
                }
                const [x, y] = point(i, 1);
                const a = angleOf(i, n) + Math.PI / 2;
                const half = Math.max(2.5, radius * 0.22);
                return (
                    <line
                        key={`o${i}`}
                        x1={x - Math.cos(a) * half}
                        y1={y - Math.sin(a) * half}
                        x2={x + Math.cos(a) * half}
                        y2={y + Math.sin(a) * half}
                        stroke={colour}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                    />
                );
            })}
            <circle r={1.4} fill={colour} />
            {values.map((v, i) => {
                if (v !== null) {
                    return null;
                }
                const [x, y] = point(i, 0.45);
                return (
                    <path
                        key={`m${i}`}
                        d={`M${x - 1.8},${y - 1.8}L${x + 1.8},${y + 1.8}M${x + 1.8},${y - 1.8}L${x - 1.8},${y + 1.8}`}
                        stroke="#52514e"
                        strokeWidth={1}
                    />
                );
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
            {/* Hover areas on top: each spoke's slice of the glyph (half-way to
                its neighbours, out past the frame) and its label. */}
            {tips &&
                tips.map((tip, i) => {
                    const half = Math.PI / n;
                    const at = (angle: number, share: number) => [Math.cos(angle) * radius * share, Math.sin(angle) * radius * share].join(",");
                    const a = angleOf(i, n);
                    const [x, y] = point(i, 1.22);
                    return (
                        <g key={`t${i}`} pointerEvents="all">
                            <title>{tip}</title>
                            <polygon points={`0,0 ${at(a - half, 1.12)} ${at(a, 1.12)} ${at(a + half, 1.12)}`} fill="transparent" />
                            {labels && (
                                <text
                                    x={x}
                                    y={y}
                                    dy="0.32em"
                                    textAnchor={Math.abs(x) < 4 ? "middle" : x > 0 ? "start" : "end"}
                                    fontSize={10}
                                    fill="transparent"
                                >
                                    {labels[i]}
                                </text>
                            )}
                        </g>
                    );
                })}
        </g>
    );
}
