export interface ScatterPoint<T = unknown> {
    x: number;
    y: number;
    // Opaque payload carried along for the caller's own use -- e.g. the
    // full data row a point came from, so a future tooltip can read
    // whatever fields it needs without this component knowing about them.
    data?: T;
}

interface Props<T> {
    points: ScatterPoint<T>[];
    // Data -> pixel converters, same shape as HeatmapGrid's scale props.
    xScale: (value: number) => number;
    yScale: (value: number) => number;
    // Draws whatever a point should look like at its already-scaled pixel
    // position -- an icon <image>, a ShapeMark, a plain <circle>, anything.
    // This is what makes the component reusable across encodings: it only
    // owns "where do points go and how is hover wired up", never "what a
    // point looks like".
    renderMark: (point: ScatterPoint<T>, x: number, y: number, index: number) => React.ReactNode;
    // Not wired up to a tooltip yet -- exists so hover support can be
    // added later without changing this component's shape, the same
    // pattern as HeatmapGrid's onCellHover.
    onPointHover?: (point: ScatterPoint<T> | null, event: React.MouseEvent | null) => void;
}

// Generic mark-based scatter plot: positions each point at
// (xScale(x), yScale(y)) and hands off to renderMark to draw it, with
// hover events forwarded either way. Knows nothing about goals, penalties,
// icons, or shapes -- just points and pixel positions -- so it's reusable
// for any scatter plot regardless of what a "point" should look like.
export function MarkScatterPlot<T>({
    points,
    xScale,
    yScale,
    renderMark,
    onPointHover,
}: Props<T>) {
    return (
        <g>
            {points.map((point, index) => {
                const x = xScale(point.x);
                const y = yScale(point.y);

                return (
                    <g
                        key={index}
                        onMouseEnter={event => onPointHover?.(point, event)}
                        onMouseMove={event => onPointHover?.(point, event)}
                        onMouseLeave={() => onPointHover?.(null, null)}
                    >
                        {renderMark(point, x, y, index)}
                    </g>
                );
            })}
        </g>
    );
}
