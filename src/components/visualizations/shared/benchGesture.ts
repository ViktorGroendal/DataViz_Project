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
