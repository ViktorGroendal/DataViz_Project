import type { MouseEvent } from "react";

//Cmd-click or Ctrl-click puts a match / player on the bench (or takes it off).
//
//On macOS, Ctrl-click opens the context menu and fires `contextmenu`
//instead of `click`, so that event is handled too (left button + Ctrl
//only, so a real right-click still opens the menu). Some browsers fire a
//click right after such a contextmenu; that click is ignored so the item
//isn't toggled twice.

let lastContextBench = 0;

interface GestureEvent {
    type: string;
    button: number;
    metaKey: boolean;
    ctrlKey: boolean;
}

export function isBenchGesture(event: GestureEvent): boolean {
    if (event.type === "contextmenu") {
        return event.ctrlKey && event.button === 0;
    }
    return event.metaKey || event.ctrlKey;
}

//onClick + onContextMenu for an element that opens something on a plain
//click and benches it on a modifier click.
export function benchHandlers(open: () => void, bench: () => void) {
    return {
        onClick: (event: MouseEvent) => {
            if (isBenchGesture(event)) {
                event.preventDefault();
                if (Date.now() - lastContextBench > 400) {
                    bench();
                }
                return;
            }
            open();
        },
        onContextMenu: (event: MouseEvent) => {
            if (isBenchGesture(event)) {
                event.preventDefault();
                lastContextBench = Date.now();
                bench();
            }
        },
    };
}

//Players in the match window, consistent with matches elsewhere: a click
//opens his profile (as a click opens a match), a double click selects him
//instead (his shots, highlighted in every view), Cmd/Ctrl-click benches
//him. The click waits DOUBLE_CLICK_MS so a double click doesn't also open
//the profile; the second click of a double click is ignored (event.detail).
const DOUBLE_CLICK_MS = 250;
let pendingClick: ReturnType<typeof setTimeout> | null = null;

export function playerHandlers(select: () => void, open: () => void, bench: () => void) {
    const { onContextMenu, onClick: benchClick } = benchHandlers(() => {}, bench);
    return {
        onClick: (event: MouseEvent) => {
            if (isBenchGesture(event)) {
                benchClick(event);
                return;
            }
            if (event.detail > 1) {
                return;
            }
            if (pendingClick) {
                clearTimeout(pendingClick);
            }
            pendingClick = setTimeout(() => {
                pendingClick = null;
                open();
            }, DOUBLE_CLICK_MS);
        },
        onDoubleClick: (event: MouseEvent) => {
            if (isBenchGesture(event)) {
                return;
            }
            if (pendingClick) {
                clearTimeout(pendingClick);
                pendingClick = null;
            }
            select();
        },
        onContextMenu,
    };
}

//The hint shown in a player's tooltip.
export const PLAYER_GESTURES = "Click: profile · double-click: his shots · ⌘/Ctrl-click: bench";
