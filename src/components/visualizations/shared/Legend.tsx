export interface LegendItem {
    label: string;
    // Draws whatever the swatch for this item should look like, inside a
    // (0,0)-(swatchSize,swatchSize) box -- an <image>, a ShapeMark, a
    // coloured <rect>, anything. Keeps this component generic over icon
    // legends, colour+shape legends, or anything else that pairs a small
    // visual with a label.
    renderSwatch: (swatchSize: number) => React.ReactNode;
}

interface Props {
    items: LegendItem[];
    x: number;
    y: number;
    swatchSize?: number;
    itemGap?: number;
    fontSize?: number;
}

// A row of swatch + label pairs, explaining what each mark in a chart
// means. Generic over how each swatch is drawn (via renderSwatch), so it
// isn't tied to icons, colours, or shapes specifically -- just lays the
// items out in a row.
export function Legend({ items, x, y, swatchSize = 16, itemGap = 90, fontSize = 12 }: Props) {
    return (
        <g transform={`translate(${x}, ${y})`}>
            {items.map((item, index) => (
                <g key={item.label} transform={`translate(${index * itemGap}, 0)`}>
                    <g transform={`translate(${swatchSize / 2}, ${swatchSize / 2})`}>
                        {item.renderSwatch(swatchSize)}
                    </g>

                    <text
                        x={swatchSize + 6}
                        y={swatchSize / 2}
                        dominantBaseline="middle"
                        fontSize={fontSize}
                    >
                        {item.label}
                    </text>
                </g>
            ))}
        </g>
    );
}
