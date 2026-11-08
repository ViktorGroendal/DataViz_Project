import { GameWeekSelector } from "../visualizations/shared/GameWeekSelector";
import { gameweekLayout, GW_MAX, GW_MIN } from "../visualizations/shared/gameweekLayout";
import { useElementSize } from "../visualizations/shared/useElementSize";

//The gameweek range control of the Overview, laid out on the SAME gameweek
//columns as the position chart and the form chart (shared/gameweekLayout.ts):
//its track runs from the centre of the GW1 column to the centre of the GW38
//column, so every handle stop sits exactly under / over that gameweek in
//both charts (aligned juxtaposed views). "GW" sits in the charts' left
//gutter, the chosen range in the right gutter.

interface Props {
    range: [number, number];
    onChange: (range: [number, number]) => void;
}

export function GameweekRange({ range, onChange }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const layout = gameweekLayout(width);
    const left = layout.center(GW_MIN);
    const right = layout.center(GW_MAX);
    return (
        <div ref={ref} className="ov-gw">
            {width > 0 && (
                <>
                    <span className="ov-gw__label" style={{ width: layout.left - 8 }}>
                        GW
                    </span>
                    <div className="ov-gw__track" style={{ left, width: right - left }}>
                        <GameWeekSelector min={GW_MIN} max={GW_MAX} range={range} onChange={onChange} />
                    </div>
                    <span className="ov-gw__value" style={{ left: layout.right + 4 }}>
                        {range[0]}–{range[1]}
                    </span>
                </>
            )}
        </div>
    );
}
