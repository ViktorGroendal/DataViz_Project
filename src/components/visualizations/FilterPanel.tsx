import { useEffect, useMemo, useRef, useState } from "react";
import {
    MATCH_NUMBERS,
    MATCH_TAGS,
    OPERATORS,
    PLAYER_NUMBERS,
    PLAYER_TAGS,
    evaluateFilters,
    isValidRow,
    numberDef,
    rowLabel,
    tagDef,
    type FilterData,
    type FilterResult,
    type FilterRow,
    type FilterScope,
    type Operator,
} from "../../data/matchFilters";
import "./FilterPanel.css";

//Filter panel, directly under the form chart so the filters sit next to the
//matches they pick out (short spatial separation between the control and
//its visual response - Tominski & Schumann, Reading04 §4.2.2).
//
//Tags are one chip each (click to add, x to remove); numbers are a row of
//variable, operator and a typed value. The panel only sets the filter and
//reports how many matches / performances meet it - the matches themselves
//are picked out in the form chart, the position chart and the mini-league.
//Filter sets can be saved
//(kept in this browser's localStorage) and loaded again with one click.

const PRESET_KEY = "pl-explorer.filter-presets.v1";

interface Preset {
    label: string;
    rows: FilterRow[];
}

function loadPresets(): Preset[] {
    try {
        const raw = window.localStorage.getItem(PRESET_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? (parsed as Preset[]) : [];
    } catch {
        return [];
    }
}

function storePresets(presets: Preset[]) {
    try {
        window.localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    } catch {
        //Storage full or blocked: presets just won't survive a reload.
    }
}

let nextId = 0;
const newId = () => `f${Date.now().toString(36)}-${nextId++}`;

const OPERATOR_TEXT: Record<Operator, string> = { ">": ">", ">=": "≥", "=": "=", "<=": "≤", "<": "<" };

interface Props {
    rows: FilterRow[];
    onRowsChange: (rows: FilterRow[]) => void;
    data: FilterData | null;
    result: FilterResult | null;
    totalMatches: number;
}

export function FilterPanel({ rows, onRowsChange, data, result, totalMatches }: Props) {
    const [presets, setPresets] = useState<Preset[]>(loadPresets);

    function update(id: string, change: Partial<FilterRow>) {
        onRowsChange(rows.map(row => (row.id === id ? ({ ...row, ...change } as FilterRow) : row)));
    }
    function remove(id: string) {
        onRowsChange(rows.filter(row => row.id !== id));
    }
    function addTag(scope: FilterScope, key: string) {
        if (rows.some(row => row.kind === "tag" && row.scope === scope && row.key === key)) {
            return;
        }
        onRowsChange([...rows, { id: newId(), scope, kind: "tag", key }]);
    }
    function addNumber(scope: FilterScope, key: string) {
        onRowsChange([...rows, { id: newId(), scope, kind: "number", key, op: ">=", value: "" }]);
    }

    const usable = rows.filter(isValidRow);
    const currentLabel = usable.map(rowLabel).join(" + ");

    function savePreset() {
        if (usable.length === 0 || presets.some(preset => preset.label === currentLabel)) {
            return;
        }
        const next = [...presets, { label: currentLabel, rows: usable }];
        setPresets(next);
        storePresets(next);
    }
    function deletePreset(label: string) {
        const next = presets.filter(preset => preset.label !== label);
        setPresets(next);
        storePresets(next);
    }
    function loadPreset(preset: Preset) {
        onRowsChange(preset.rows.map(row => ({ ...row, id: newId() })));
    }

    //Each saved set shows how many matches it gives on the data right now.
    const presetCounts = useMemo(
        () => (data ? presets.map(preset => evaluateFilters(preset.rows, data).passing.size) : []),
        [presets, data]
    );

    return (
        <section className="filter-panel">
            <div className="filter-panel__body">
                {(["match", "player"] as FilterScope[]).map(scope => (
                    <div key={scope} className="filter-panel__group">
                        <div className="filter-panel__heading">
                            <span className="filter-panel__title">{scope === "match" ? "Match filters" : "Player filters"}</span>
                            {scope === "player" && <span className="filter-panel__muted">one player must meet all of them</span>}
                        </div>
                        <div className="filter-panel__rows">
                            {rows
                                .filter(row => row.scope === scope)
                                .map(row =>
                                    row.kind === "tag" ? (
                                        <span key={row.id} className="filter-panel__chip">
                                            {tagDef(row)?.label ?? row.key}
                                            <button type="button" aria-label="Remove filter" onClick={() => remove(row.id)}>
                                                ×
                                            </button>
                                        </span>
                                    ) : (
                                        <span key={row.id} className="filter-panel__number">
                                            <select
                                                value={row.key}
                                                onChange={event => update(row.id, { key: event.target.value })}
                                                aria-label="Variable"
                                            >
                                                {(scope === "match" ? MATCH_NUMBERS : PLAYER_NUMBERS).map(def => (
                                                    <option key={def.key} value={def.key}>
                                                        {def.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <select
                                                value={row.op}
                                                onChange={event => update(row.id, { op: event.target.value as Operator })}
                                                aria-label="Operator"
                                            >
                                                {OPERATORS.map(op => (
                                                    <option key={op} value={op}>
                                                        {OPERATOR_TEXT[op]}
                                                    </option>
                                                ))}
                                            </select>
                                            <span className="filter-panel__value">
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                value={row.value}
                                                placeholder="number"
                                                aria-label={`Value for ${numberDef(row)?.label ?? row.key}`}
                                                aria-invalid={row.value.trim() !== "" && !isValidRow(row)}
                                                onChange={event => update(row.id, { value: event.target.value })}
                                            />

                                            <button type="button" aria-label="Remove filter" onClick={() => remove(row.id)}>
                                                ×
                                            </button>
                                            </span>
                                            {row.value.trim() !== "" && !isValidRow(row) && (
                                                <span className="filter-panel__muted filter-panel__hint">not a number</span>
                                            )}
                                        </span>
                                    )
                                )}
                            <AddMenu scope={scope} rows={rows} data={data} onAddTag={addTag} onAddNumber={addNumber} />
                        </div>
                    </div>
                ))}

                <div className="filter-panel__result" aria-live="polite">
                    {result?.active ? (
                        <>
                            <div className="filter-panel__count">
                                {result.passing.size} of {totalMatches}
                            </div>
                            <div>matches pass</div>
                            {result.hasPlayerFilters && (
                                <div className="filter-panel__muted">
                                    {result.performanceCount} performance{result.performanceCount === 1 ? "" : "s"} by{" "}
                                    {result.playerCount} player{result.playerCount === 1 ? "" : "s"} meet the player filters
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="filter-panel__muted">{data ? "No filters: every match is drawn as usual." : "Loading match events…"}</div>
                    )}
                    <div className="filter-panel__actions">
                        <button type="button" className="filter-panel__primary" disabled={usable.length === 0} onClick={savePreset}>
                            Save filters
                        </button>
                        <button type="button" disabled={rows.length === 0} onClick={() => onRowsChange([])}>
                            Clear all
                        </button>
                    </div>
                </div>
            </div>

            <div className="filter-panel__saved">
                <span className="filter-panel__muted">Saved</span>
                {presets.length === 0 && <span className="filter-panel__muted">none yet</span>}
                {presets.map((preset, i) => (
                    <span
                        key={preset.label}
                        className={`filter-panel__chip filter-panel__chip--preset${preset.label === currentLabel ? " is-current" : ""}`}
                    >
                        <button type="button" className="filter-panel__chip-main" onClick={() => loadPreset(preset)}>
                            {preset.label} · {presetCounts[i] ?? "…"}
                        </button>
                        <button type="button" aria-label="Delete saved filters" onClick={() => deletePreset(preset.label)}>
                            ×
                        </button>
                    </span>
                ))}
            </div>
        </section>
    );
}

function AddMenu({
    scope,
    rows,
    data,
    onAddTag,
    onAddNumber,
}: {
    scope: FilterScope;
    rows: FilterRow[];
    data: FilterData | null;
    onAddTag: (scope: FilterScope, key: string) => void;
    onAddNumber: (scope: FilterScope, key: string) => void;
}) {
    const [open, setOpen] = useState<{ left: number; bottom: number } | null>(null);
    const [query, setQuery] = useState("");
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }
        function onDown(event: MouseEvent) {
            if (!menuRef.current?.contains(event.target as Node) && !buttonRef.current?.contains(event.target as Node)) {
                setOpen(null);
            }
        }
        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(null);
            }
        }
        window.addEventListener("mousedown", onDown);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("mousedown", onDown);
            window.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const tags = scope === "match" ? MATCH_TAGS : PLAYER_TAGS;
    const numbers = scope === "match" ? MATCH_NUMBERS : PLAYER_NUMBERS;
    //Search matches the start of a word ("rat" finds Rating, not Accurate).
    const q = query.trim().toLowerCase();
    const found = (label: string) =>
        q === "" || label.toLowerCase().startsWith(q) || label.toLowerCase().split(/[^a-z0-9%]+/).some(word => word.startsWith(q));
    const shownTags = tags.filter(
        def => found(def.label) && !rows.some(row => row.kind === "tag" && row.scope === scope && row.key === def.key)
    );
    const shownNumbers = numbers.filter(def => found(def.label));

    //"How many matches would pass if I added this tag" - only computed while
    //the menu is open.
    const isOpen = open !== null;
    const tagCounts = useMemo(() => {
        if (!isOpen || !data) {
            return new Map<string, number>();
        }
        return new Map(
            tags.map(def => [
                def.key,
                evaluateFilters([...rows, { id: "preview", scope, kind: "tag", key: def.key }], data).passing.size,
            ])
        );
    }, [isOpen, data, rows, scope, tags]);

    function toggle() {
        if (open) {
            setOpen(null);
            return;
        }
        const rect = buttonRef.current?.getBoundingClientRect();
        if (rect) {
            //Opens upwards: the panel sits at the bottom of the column.
            setOpen({ left: Math.min(rect.left, window.innerWidth - 340), bottom: window.innerHeight - rect.top + 4 });
            setQuery("");
        }
    }

    return (
        <>
            <button ref={buttonRef} type="button" className="filter-panel__add" onClick={toggle} aria-expanded={open !== null}>
                + add
            </button>
            {open && (
                <div ref={menuRef} className="filter-panel__menu" style={{ left: open.left, bottom: open.bottom }}>
                    <input
                        className="filter-panel__search"
                        type="text"
                        autoFocus
                        value={query}
                        placeholder="Type to search a variable…"
                        onChange={event => setQuery(event.target.value)}
                    />
                    {shownTags.length > 0 && (
                        <>
                            <div className="filter-panel__menu-head">Tags · number = matches that would pass</div>
                            <div className="filter-panel__menu-tags">
                                {shownTags.map(def => (
                                    <button
                                        key={def.key}
                                        type="button"
                                        title={def.note}
                                        onClick={() => {
                                            onAddTag(scope, def.key);
                                            setOpen(null);
                                        }}
                                    >
                                        {def.label}
                                        {def.note && <span className="filter-panel__muted"> ({def.note})</span>}{" "}
                                        <b>{tagCounts.get(def.key) ?? "…"}</b>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    {shownNumbers.length > 0 && (
                        <>
                            <div className="filter-panel__menu-head">Numbers · adds a row where you type the value</div>
                            <div className="filter-panel__menu-numbers">
                                {shownNumbers.map(def => (
                                    <button
                                        key={def.key}
                                        type="button"
                                        onClick={() => {
                                            onAddNumber(scope, def.key);
                                            setOpen(null);
                                        }}
                                    >
                                        {def.label}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    {shownTags.length === 0 && shownNumbers.length === 0 && (
                        <div className="filter-panel__muted">No variable matches “{query}”.</div>
                    )}
                </div>
            )}
        </>
    );
}
