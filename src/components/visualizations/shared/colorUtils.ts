// Small, generic hex -> "r, g, b" helper so CSS can build translucent tints
// of an arbitrary club colour (rgba(var(--x-rgb), alpha)) without needing
// CSS color-mix() - this project avoids color-mix() for browser-compat
// reasons (see GameWeekSelector.css / the gameweek-selector project notes).
export function hexToRgbString(hex: string): string {
    const normalized = hex.trim().replace("#", "");

    const full =
        normalized.length === 3
            ? normalized
                  .split("")
                  .map(channel => channel + channel)
                  .join("")
            : normalized;

    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);

    return `${r}, ${g}, ${b}`;
}
