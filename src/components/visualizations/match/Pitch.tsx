import type { PitchScale } from "./pitchScale";

//Pitch line markings (see pitchScale.ts for the geometry and coordinates).

//Line markings for the pitch (or its attacking half).
export function PitchMarkings({ scale }: { scale: PitchScale }) {
    const { width, height, metres, fromDepth } = scale;
    const cx = width / 2;
    const half = fromDepth === 50;
    //Distance (px) from the top edge = the attacked goal line.
    const fromTop = (m: number) => metres(m);
    const boxWidth = metres(40.32);
    const sixWidth = metres(18.32);
    const goalWidth = metres(7.32);
    const arcRadius = metres(9.15);
    const spot = fromTop(11);
    //Penalty-area arc: the part of the 9.15 m circle around the spot that
    //lies outside the 16.5 m box.
    const arcDy = fromTop(16.5) - spot;
    const arcDx = Math.sqrt(Math.max(0, arcRadius * arcRadius - arcDy * arcDy));

    const goalEnd = (flip: boolean) => {
        const y = (m: number) => (flip ? height - fromTop(m) : fromTop(m));
        const sweep = flip ? 1 : 0;
        return (
            <g>
                <rect x={cx - boxWidth / 2} y={Math.min(y(0), y(16.5))} width={boxWidth} height={metres(16.5)} />
                <rect x={cx - sixWidth / 2} y={Math.min(y(0), y(5.5))} width={sixWidth} height={metres(5.5)} />
                <circle cx={cx} cy={y(11)} r={1.2} className="pitch__spot" />
                <path d={`M${cx - arcDx},${y(16.5)} A${arcRadius},${arcRadius} 0 0 ${sweep} ${cx + arcDx},${y(16.5)}`} />
                <line x1={cx - goalWidth / 2} x2={cx + goalWidth / 2} y1={y(0)} y2={y(0)} className="pitch__goal" />
            </g>
        );
    };

    return (
        <g className="pitch">
            <rect x={0} y={0} width={width} height={height} className="pitch__grass" />
            {goalEnd(false)}
            {half ? (
                //Halfway line at the bottom edge, with the centre circle's top half.
                <path d={`M${cx - arcRadius},${height} A${arcRadius},${arcRadius} 0 0 1 ${cx + arcRadius},${height}`} />
            ) : (
                <>
                    <line x1={0} x2={width} y1={height / 2} y2={height / 2} />
                    <circle cx={cx} cy={height / 2} r={arcRadius} />
                    <circle cx={cx} cy={height / 2} r={1.2} className="pitch__spot" />
                    {goalEnd(true)}
                </>
            )}
        </g>
    );
}
