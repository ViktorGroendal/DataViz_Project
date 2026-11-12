import type { FilterRow } from "./matchFilters";

//Saved filter sets: kept in this browser's localStorage, loaded again with
//one click in the filter panel. Held by the Overview (not the panel) so
//saving or deleting one is part of undo / redo.

const PRESET_KEY = "pl-explorer.filter-presets.v1";

export interface Preset {
    label: string;
    rows: FilterRow[];
}

export function loadPresets(): Preset[] {
    try {
        const raw = window.localStorage.getItem(PRESET_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? (parsed as Preset[]) : [];
    } catch {
        return [];
    }
}

export function storePresets(presets: Preset[]) {
    try {
        window.localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    } catch {
        //Storage full or blocked: presets just won't survive a reload.
    }
}
