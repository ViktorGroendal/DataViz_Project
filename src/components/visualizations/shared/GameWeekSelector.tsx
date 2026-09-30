import { useState } from "react";
import "./GameWeekSelector.css";

//"pair" = a handle was grabbed while both handles sat on the same gameweek.
//Which one should move is only known once the pointer moves: left means
//the start handle, right means the end handle. Without this the end handle
//(drawn on top) was the one always grabbed, and at GW 38-38 it can't move
//left past the start handle - so the selector got stuck at the right edge.
type Handle = "start" | "end" | "range" | "pair";

interface DragState {
    handle: Handle;
    pointerId: number;
    startClientX: number;
    originStart: number;
    originEnd: number;
}

interface Props {
    min?: number;
    max?: number;
    range: [number, number];
    onChange: (range: [number, number]) => void;
}

export function GameWeekSelector({ min = 1, max = 38, range, onChange }: Props) {
    const [startGw, endGw] = range;
    const span = max - min;

    const [trackEl, setTrackEl] = useState<HTMLDivElement | null>(null);
    const [dragging, setDragging] = useState<DragState | null>(null);

    function gwAtClientX(clientX: number): number {
        if (!trackEl || span <= 0) {
            return min;
        }

        const rect = trackEl.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));

        return Math.round(min + ratio * span);
    }

    function pctFor(gw: number): number {
        return span === 0 ? 0 : ((gw - min) / span) * 100;
    }

    function startDrag(handle: Handle, event: React.PointerEvent<HTMLElement>) {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        const collapsed = handle !== "range" && startGw === endGw;

        setDragging({
            handle: collapsed ? "pair" : handle,
            pointerId: event.pointerId,
            startClientX: event.clientX,
            originStart: startGw,
            originEnd: endGw,
        });
    }

    function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
        if (!dragging || event.pointerId !== dragging.pointerId) {
            return;
        }

        let handle = dragging.handle;

        if (handle === "pair") {
            const gw = gwAtClientX(event.clientX);
            if (gw < startGw) {
                handle = "start";
            } else if (gw > endGw) {
                handle = "end";
            } else {
                return; //not moved off the shared gameweek yet
            }
            setDragging({ ...dragging, handle });
        }

        if (handle === "start") {
            const gw = Math.min(gwAtClientX(event.clientX), endGw);
            if (gw !== startGw) {
                onChange([gw, endGw]);
            }
        } else if (handle === "end") {
            const gw = Math.max(gwAtClientX(event.clientX), startGw);
            if (gw !== endGw) {
                onChange([startGw, gw]);
            }
        } else if (handle === "range" && trackEl) {
            const rect = trackEl.getBoundingClientRect();
            const deltaGw = Math.round(
                ((event.clientX - dragging.startClientX) / rect.width) * span
            );
            const width = dragging.originEnd - dragging.originStart;

            let nextStart = dragging.originStart + deltaGw;
            let nextEnd = dragging.originEnd + deltaGw;

            if (nextStart < min) {
                nextStart = min;
                nextEnd = min + width;
            }

            if (nextEnd > max) {
                nextEnd = max;
                nextStart = max - width;
            }

            if (nextStart !== startGw || nextEnd !== endGw) {
                onChange([nextStart, nextEnd]);
            }
        }
    }

    function endDrag(event: React.PointerEvent<HTMLElement>) {
        if (dragging && event.pointerId === dragging.pointerId) {
            setDragging(null);
        }
    }

    function nudgeHandle(focused: "start" | "end", delta: number) {
        //Same rule as dragging a collapsed pair: the key's direction picks
        //the handle that can actually move (left = start, right = end).
        const handle = startGw === endGw ? (delta < 0 ? "start" : "end") : focused;

        if (handle === "start") {
            const gw = Math.min(Math.max(startGw + delta, min), endGw);
            if (gw !== startGw) {
                onChange([gw, endGw]);
            }
        } else {
            const gw = Math.max(Math.min(endGw + delta, max), startGw);
            if (gw !== endGw) {
                onChange([startGw, gw]);
            }
        }
    }

    function nudgeRange(delta: number) {
        const width = endGw - startGw;
        let nextStart = startGw + delta;
        let nextEnd = endGw + delta;

        if (nextStart < min) {
            nextStart = min;
            nextEnd = min + width;
        }

        if (nextEnd > max) {
            nextEnd = max;
            nextStart = max - width;
        }

        if (nextStart !== startGw || nextEnd !== endGw) {
            onChange([nextStart, nextEnd]);
        }
    }

    const allTicks = Array.from({ length: span + 1 }, (_, i) => min + i);
    const majorTicks = new Set(
        allTicks.filter(gw => gw === min || gw === max || gw % 5 === 0)
    );

    const rangeLeft = pctFor(startGw);
    const rangeWidth = Math.max(pctFor(endGw) - rangeLeft, 0);

    return (
        <div className="gw-selector">
            <div className="gw-selector__track" ref={setTrackEl}>
                <div className="gw-selector__ticks">
                    {allTicks.map(gw => (
                        <span
                            key={gw}
                            className={
                                majorTicks.has(gw)
                                    ? "gw-selector__tick gw-selector__tick--major"
                                    : "gw-selector__tick"
                            }
                            style={{ left: `${pctFor(gw)}%` }}
                        />
                    ))}
                </div>

                <div
                    className={
                        dragging?.handle === "range"
                            ? "gw-selector__range is-dragging"
                            : "gw-selector__range"
                    }
                    style={{ left: `${rangeLeft}%`, width: `${rangeWidth}%` }}
                    onPointerDown={event => startDrag("range", event)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    role="slider"
                    tabIndex={0}
                    aria-label="Gameweek range"
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuenow={startGw}
                    aria-valuetext={`Gameweek ${startGw} to ${endGw}`}
                    onKeyDown={event => {
                        if (event.key === "ArrowLeft") {
                            nudgeRange(-1);
                        } else if (event.key === "ArrowRight") {
                            nudgeRange(1);
                        }
                    }}
                >
                    <span className="gw-selector__grip" aria-hidden="true" />
                </div>

                {(["start", "end"] as const).map(handle => {
                    const gw = handle === "start" ? startGw : endGw;
                    const isDragging = dragging?.handle === handle;

                    return (
                        <button
                            key={handle}
                            type="button"
                            className={
                                isDragging
                                    ? "gw-selector__handle is-dragging"
                                    : "gw-selector__handle"
                            }
                            style={{ left: `${pctFor(gw)}%` }}
                            onPointerDown={event => startDrag(handle, event)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            role="slider"
                            aria-label={
                                handle === "start"
                                    ? "Range start gameweek"
                                    : "Range end gameweek"
                            }
                            aria-valuemin={min}
                            aria-valuemax={max}
                            aria-valuenow={gw}
                            onKeyDown={event => {
                                if (event.key === "ArrowLeft") {
                                    nudgeHandle(handle, -1);
                                } else if (event.key === "ArrowRight") {
                                    nudgeHandle(handle, 1);
                                } else if (event.key === "Home") {
                                    nudgeHandle(handle, -span);
                                } else if (event.key === "End") {
                                    nudgeHandle(handle, span);
                                }
                            }}
                        >
                            {isDragging && (
                                <div className="gw-selector__bubble">GW {gw}</div>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
