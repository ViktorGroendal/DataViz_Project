//A shared minute axis for several matches: 0-45, a first-half stoppage
//segment, 46-90, a second-half stoppage segment. The stoppage segments are
//as long as the latest added-time event among the compared matches (at
//least 2 minutes), so every compared row uses the SAME axis (identical
//scales for small multiples, Lecture05 s30).

export interface ClockEvent {
    minute: number;
    addedTime: number | null;
}

export interface MatchClock {
    //Position of an event on the axis (in "axis minutes").
    at: (event: ClockEvent) => number;
    firstAdded: number;
    secondAdded: number;
    end: number;
    //Tick positions with labels.
    ticks: { at: number; label: string; anchor?: "start" | "middle" | "end" }[];
    //Stoppage segments [start, end] for shading.
    stoppage: [number, number][];
}

function normalise({ minute, addedTime }: ClockEvent): { minute: number; added: number } {
    //Some sources write 90+3 as minute 93 with no added time.
    if (!addedTime && minute > 90) {
        return { minute: 90, added: minute - 90 };
    }
    return { minute, added: addedTime ?? 0 };
}

export function matchClock(events: ClockEvent[]): MatchClock {
    let firstAdded = 2;
    let secondAdded = 2;
    for (const event of events) {
        const { minute, added } = normalise(event);
        if (added > 0 && minute <= 45) {
            firstAdded = Math.max(firstAdded, added);
        } else if (added > 0 && minute >= 90) {
            secondAdded = Math.max(secondAdded, added);
        }
    }
    const at = (event: ClockEvent) => {
        const { minute, added } = normalise(event);
        if (minute <= 45) {
            return minute + (minute === 45 ? added : 0);
        }
        if (minute < 90 || added === 0) {
            return minute + firstAdded;
        }
        return 90 + firstAdded + added;
    };
    const end = 90 + firstAdded + secondAdded;
    return {
        at,
        firstAdded,
        secondAdded,
        end,
        ticks: [
            ...[0, 15, 30, 45].map(m => ({ at: m, label: `${m}′` })),
            ...[60, 75].map(m => ({ at: m + firstAdded, label: `${m}′` })),
            //90' and the stoppage label sit either side of the 90th minute so they never overlap.
            { at: 90 + firstAdded, label: "90′", anchor: "end" as const },
            { at: 90 + firstAdded + 0.6, label: "90+", anchor: "start" as const },
        ],
        stoppage: [
            [45, 45 + firstAdded],
            [90 + firstAdded, end],
        ],
    };
}

export const minuteText = ({ minute, addedTime }: ClockEvent) => (addedTime ? `${minute}+${addedTime}′` : `${minute}′`);
