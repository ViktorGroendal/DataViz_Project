import { useCallback, useEffect, useRef, useState } from "react";

//Undo / redo over the Overview's state (club selection, gameweek range,
//filters, the bench, saved filter sets). A change is recorded once the state has been
//still for `settleMs`, so one drag of the range handles is one step, not
//thirty. The state is passed as a JSON string, so only real changes count.

interface Stacks {
    committed: string;
    latest: string;
    past: string[];
    future: string[];
}

//A change still waiting to settle becomes its own step first.
function flush(stacks: Stacks) {
    if (stacks.latest !== stacks.committed) {
        stacks.past.push(stacks.committed);
        stacks.future = [];
        stacks.committed = stacks.latest;
    }
}

export function useHistory<T>(key: string, restore: (state: T) => void, settleMs = 500) {
    const stacks = useRef<Stacks>({ committed: key, latest: key, past: [], future: [] });
    const [counts, setCounts] = useState({ undo: 0, redo: 0 });

    useEffect(() => {
        const s = stacks.current;
        s.latest = key;
        if (key === s.committed) {
            return;
        }
        const timer = window.setTimeout(() => {
            flush(s);
            setCounts({ undo: s.past.length, redo: 0 });
        }, settleMs);
        return () => window.clearTimeout(timer);
    }, [key, settleMs]);

    const step = useCallback(
        (direction: "undo" | "redo") => {
            const s = stacks.current;
            flush(s);
            const from = direction === "undo" ? s.past : s.future;
            const to = direction === "undo" ? s.future : s.past;
            const target = from.pop();
            if (target === undefined) {
                return;
            }
            to.push(s.committed);
            s.committed = target;
            s.latest = target;
            setCounts({ undo: s.past.length, redo: s.future.length });
            restore(JSON.parse(target) as T);
        },
        [restore]
    );

    return {
        undo: useCallback(() => step("undo"), [step]),
        redo: useCallback(() => step("redo"), [step]),
        canUndo: counts.undo > 0,
        canRedo: counts.redo > 0,
    };
}
