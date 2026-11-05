import { dashFor, selectionOrder } from "../visualizations/shared/selectionStyle";

//Header of the Overview: the club selection (one chip per club, which is
//also the legend for the selected clubs' colour + line pattern), the
//gameweek range in words, and undo / redo.
//
//Selected clubs come first, in the order they were picked (that order
//gives each its line pattern); the rest follow in ladder order.
//Undo / redo make every exploration step reversible ("permit easy reversal
//of actions", Shneiderman's golden rules, Reading04 p.15; the "go back"
//intent, Reading04 p.4-5).

export interface HeaderClub {
    teamCode: string;
    shortName: string;
    teamName: string;
    colour: string;
}

interface Props {
    clubs: HeaderClub[];
    selectedTeams: Set<string>;
    onSelectionChange: (next: Set<string>) => void;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
    topSix: string[];
    gwRange: [number, number];
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
}

function Swatch({ colour, dash }: { colour: string | null; dash: string | undefined }) {
    return (
        <svg width={20} height={8} aria-hidden="true" className="ov-chip__swatch">
            <line x1={1} x2={19} y1={4} y2={4} stroke={colour ?? "transparent"} strokeWidth={2.5} strokeDasharray={dash} />
        </svg>
    );
}

export function OverviewHeader({
    clubs,
    selectedTeams,
    onSelectionChange,
    hoveredTeam,
    onHoverTeam,
    topSix,
    gwRange,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
}: Props) {
    const order = selectionOrder(selectedTeams);
    const sorted = [
        ...[...selectedTeams].map(code => clubs.find(club => club.teamCode === code)).filter((club): club is HeaderClub => !!club),
        ...clubs.filter(club => !selectedTeams.has(club.teamCode)),
    ];
    const toggle = (code: string) => {
        const next = new Set(selectedTeams);
        if (next.has(code)) {
            next.delete(code);
        } else {
            next.add(code);
        }
        onSelectionChange(next);
    };
    const isTopSix = topSix.length > 0 && topSix.length === selectedTeams.size && topSix.every(code => selectedTeams.has(code));

    return (
        <header className="ov-header">
            <h1 className="ov-header__title">
                PL Explorer <span className="ov-header__muted">· PL 2025–26</span>
            </h1>
            <div className="ov-header__clubs" role="group" aria-label="Select clubs" onMouseLeave={() => onHoverTeam(null)}>
                {sorted.map(club => {
                    const selected = selectedTeams.has(club.teamCode);
                    return (
                        <button
                            key={club.teamCode}
                            type="button"
                            className={`ov-chip${selected ? " is-selected" : ""}${hoveredTeam === club.teamCode ? " is-hovered" : ""}`}
                            aria-pressed={selected}
                            title={club.teamName}
                            onClick={() => toggle(club.teamCode)}
                            onMouseEnter={() => onHoverTeam(club.teamCode)}
                            onFocus={() => onHoverTeam(club.teamCode)}
                            onBlur={() => onHoverTeam(null)}
                        >
                            {selected && <Swatch colour={club.colour} dash={dashFor(order.get(club.teamCode) ?? 0)} />}
                            {club.shortName}
                        </button>
                    );
                })}
                <button type="button" className="ov-button" disabled={isTopSix || topSix.length === 0} onClick={() => onSelectionChange(new Set(topSix))}>
                    Select top six
                </button>
                <button type="button" className="ov-button" disabled={selectedTeams.size === 0} onClick={() => onSelectionChange(new Set())}>
                    Clear
                </button>
            </div>
            <span className="ov-header__range">
                GW {gwRange[0]}–{gwRange[1]}
            </span>
            <div className="ov-header__history">
                <button type="button" className="ov-button" disabled={!canUndo} onClick={onUndo} title="Undo (⌘/Ctrl Z)">
                    ↶ Undo
                </button>
                <button type="button" className="ov-button" disabled={!canRedo} onClick={onRedo} title="Redo (⇧⌘/Ctrl Z)">
                    ↷ Redo
                </button>
            </div>
        </header>
    );
}
