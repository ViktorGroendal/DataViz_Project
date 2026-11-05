import { SURFACE, symbolPath, type CompareItem } from "./compareItems";

//Drawing an item's identity (shape + colour, see ./compareItems.ts).

interface MarkProps {
    item: CompareItem;
    x: number;
    y: number;
    //d3 symbol area in px².
    size?: number;
    //Open = outline only (an assist, an away goal, a saved shot).
    open?: boolean;
    title?: string;
}

export function ItemMark({ item, x, y, size = 64, open = false, title }: MarkProps) {
    return (
        <path
            d={symbolPath(item.shape, size)}
            transform={`translate(${x},${y})`}
            fill={open ? SURFACE : item.colour}
            stroke={open ? item.colour : SURFACE}
            strokeWidth={open ? 1.8 : 1}
        >
            {title && <title>{title}</title>}
        </path>
    );
}

//The item's mark + letter as an inline HTML element (headers, legends).
export function ItemBadge({ item }: { item: CompareItem }) {
    return (
        <span className="cmp-badge">
            <svg width={14} height={14} aria-hidden="true">
                <path d={symbolPath(item.shape, 90)} transform="translate(7,7)" fill={item.colour} />
            </svg>
            <b>{item.letter}</b>
        </span>
    );
}
