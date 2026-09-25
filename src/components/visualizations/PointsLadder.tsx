import * as d3 from "d3";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LeagueTable, LeagueTableRow } from "../../types/LeagueTable";
import type { TeamCode } from "../../types/Team";
import "./PointsLadder.css";

/*
 * Points ladder - replaces the plain league table.
 *
 * A table shows rank (ordinal) through evenly spaced rows, which hides how far
 * apart clubs actually are in points (a ratio scale). This view puts BOTH on
 * position, the most effective visual variable for ordinal and quantitative
 * data alike (Mackinlay's ranking, lecture/reading week 2):
 *   - left:  rank 1-20, evenly spaced, with qualification zones + logos
 *   - right: a linear points axis
 *   - curves connect each club's rank to its points, so a tight pack shows
 *     up as converging lines and a big gap as lines fanning apart.
 *
 * Focusing a club (hovering it anywhere, or having exactly one club
 * selected) adds relative information:
 *   - every other row shows its points difference to the focused club
 *   - a bar on the points axis runs from its current points to the most it
 *     can still reach (3 points x games left); the axis always spans 0 to
 *     the total available (114 for a season), so the bar always fits.
 *     The other clubs' dots inside that bar are the ones it can still catch.
 *     This "reach" bar is drawn for EVERY brushed club (all selected clubs
 *     plus the hovered one), so e.g. selecting Arsenal and hovering City
 *     compares both ranges. The ranges share one bar, coloured like the
 *     combined colour map in reading week 2 (Fig. 3.8): a stretch only one
 *     club can reach is in that club's colour, a stretch several clubs can
 *     reach is neutral grey, one discrete step darker per extra club. Each
 *     club's maximum gets a cap and a direct label in its colour.
 *   - the hover text states the best/worst position it can still finish in.
 *     Deliberately nothing is drawn over the OTHER clubs' rows for this:
 *     any tint or bar there read as "these clubs are highlighted/selected".
 *
 * Gameweek selector: the ladder ranks clubs by the points won inside the
 * selected range (both handles). For a range starting at GW1 that is the
 * normal season table, so qualification zones, "max possible" and the
 * finishing range are shown; for a later start those only make sense for the
 * full-season total, so they are hidden and the axis is labelled with the
 * range instead. Moving either handle animates clubs, curves, dots and the
 * points axis to their new places, so movement can be followed and the
 * mental map is kept (lecture 4, smooth transitions). Previous positions
 * are deliberately not drawn: slope lines and change labels were tried and
 * made this narrow panel too cluttered.
 */

//Final 2025-26 allocation (premierleague.com): 1-5 Champions League (incl.
//England's European Performance Spot), 6-7 Europa League, 8 Conference
//League, 18-20 relegated. `from`/`to` are inclusive ranks.
interface Zone {
    key: string;
    label: string;
    from: number;
    to: number;
    colour: string;
    logo: string;
    logoDark?: string;
}

const LOGO_ROOT = "/svg-logos/tournaments";

const ZONES: Zone[] = [
    {
        key: "ucl",
        label: "Champions League",
        from: 1,
        to: 5,
        colour: "#2a78d6",
        logo: `${LOGO_ROOT}/europe/tournaments_uefa-champions-league--no-text.football-logos.cc.svg`,
        logoDark: `${LOGO_ROOT}/europe/tournaments_uefa-champions-league--no-text-white.football-logos.cc.svg`,
    },
    {
        key: "uel",
        label: "Europa League",
        from: 6,
        to: 7,
        colour: "#eb6834",
        logo: `${LOGO_ROOT}/europe/tournaments_uefa-europa-league--no-text.football-logos.cc.svg`,
    },
    {
        key: "uecl",
        label: "Conference League",
        from: 8,
        to: 8,
        colour: "#1baf7a",
        logo: `${LOGO_ROOT}/europe/tournaments_uefa-conference-league--no-text.football-logos.cc.svg`,
    },
    {
        key: "rel",
        label: "Relegation",
        from: 18,
        to: 20,
        colour: "#e34948",
        logo: `${LOGO_ROOT}/england/england_efl-championship.football-logos.cc.svg`,
    },
];

const TOTAL_GAMEWEEKS = 38;
const POINTS_PER_WIN = 3;

//Same neutral / hover accent as PositionChart and MatchWaffle (mirrors
//--color-brush-hover in MainHub.css) so all linked views speak one language:
//grey = not part of the brush, club colour = selected, gold = hovered.
const NEUTRAL_STROKE = "#999";
const HOVER_ACCENT = "#eda100";

//Horizontal layout, in px (the SVG is drawn at the panel's real pixel size,
//so text stays a fixed readable size instead of scaling with the panel).
const LOGO_X = 8;
const LOGO_SIZE = 18;
const RANK_X = 46; //right edge of the rank number
const CREST_X = 52;
const CREST_SIZE = 14;
const NAME_X = 70;
const POINTS_X = 124; //right edge of the points number
const DELTA_X = 158; //right edge of the "+3 / -7" label (focus only)
const CURVE_START = 164;
const TRANSITION_MS = 350;
//Reach-bar overlap: opacity of the grey for 2, 3, 4+ clubs (index 0 unused,
//a single club uses its own colour). Discrete steps, not a continuous ramp,
//so "two clubs" vs "three clubs" is countable.
const OVERLAP_OPACITY = [0.55, 0.4, 0.6, 0.8];
const REACH_LABEL_GAP = 13;
const AXIS_RIGHT_MARGIN = 34;
const PAD_TOP = 22;
const PAD_BOTTOM = 14;

interface LadderRow extends LeagueTableRow {
    rank: number;
    maxPoints: number;
}

interface Props {
    table: LeagueTable;
    teamColours: Map<TeamCode, string>;
    selectedTeams: Set<string>;
    onSelectionChange: (next: Set<string>) => void;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
}

function zoneOf(rank: number): Zone | undefined {
    return ZONES.find(zone => rank >= zone.from && rank <= zone.to);
}

function ordinal(n: number): string {
    const tens = n % 100;
    if (tens >= 11 && tens <= 13) {
        return `${n}th`;
    }
    return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function formatDelta(delta: number): string {
    if (delta === 0) {
        return "±0";
    }
    //Proper minus sign rather than a hyphen, so +/- labels line up.
    return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

//Tracks the pixel size of an element, so the SVG can be laid out at the
//panel's real size rather than a fixed viewBox that scales text with it.
function useElementSize<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    useEffect(() => {
        const element = ref.current;
        if (!element) {
            return;
        }
        const observer = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            setSize({ width, height });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return [ref, size] as const;
}

function usePrefersDark(): boolean {
    const query = "(prefers-color-scheme: dark)";
    const [dark, setDark] = useState(
        () => typeof window !== "undefined" && window.matchMedia(query).matches
    );

    useEffect(() => {
        const media = window.matchMedia(query);
        const onChange = (event: MediaQueryListEvent) => setDark(event.matches);
        media.addEventListener("change", onChange);
        return () => media.removeEventListener("change", onChange);
    }, []);

    return dark;
}

function usePrefersReducedMotion(): boolean {
    const query = "(prefers-reduced-motion: reduce)";
    const [reduced, setReduced] = useState(
        () => typeof window !== "undefined" && window.matchMedia(query).matches
    );

    useEffect(() => {
        const media = window.matchMedia(query);
        const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
        media.addEventListener("change", onChange);
        return () => media.removeEventListener("change", onChange);
    }, []);

    return reduced;
}

//What gets animated: every club's (fractional) rank and points, and the
//points-axis domain. Everything drawn is derived
//from these, so interpolating them moves rows, curves, dots and the axis
//together in one smooth transition.
interface ClubLayout {
    rank: number;
    points: number;
}

interface LadderLayout {
    clubs: Map<TeamCode, ClubLayout>;
    domain: [number, number];
}

function lerp(a: number, b: number, k: number): number {
    return a + (b - a) * k;
}

function interpolateLayout(from: LadderLayout, to: LadderLayout, k: number): LadderLayout {
    const clubs = new Map<TeamCode, ClubLayout>();
    for (const [code, target] of to.clubs) {
        const source = from.clubs.get(code) ?? target;
        clubs.set(code, {
            rank: lerp(source.rank, target.rank, k),
            points: lerp(source.points, target.points, k),
        });
    }
    return {
        clubs,
        domain: [lerp(from.domain[0], to.domain[0], k), lerp(from.domain[1], to.domain[1], k)],
    };
}

//Animates from whatever is currently on screen to `target` whenever the
//target changes (i.e. when the gameweek selector moves). Starting from the
//currently DISPLAYED layout, not the previous target, means dragging the
//selector quickly never makes clubs jump - each new target just redirects
//the motion already in progress.
function useTweenedLayout(target: LadderLayout, duration: number): LadderLayout {
    const [shown, setShown] = useState(target);
    const shownRef = useRef(target);

    useEffect(() => {
        const from = shownRef.current;
        const ease = d3.easeCubicInOut;
        const timer = d3.timer(elapsed => {
            const t = duration <= 0 ? 1 : Math.min(1, elapsed / duration);
            const next = t >= 1 ? target : interpolateLayout(from, target, ease(t));
            shownRef.current = next;
            setShown(next);
            if (t >= 1) {
                timer.stop();
            }
        });
        return () => timer.stop();
    }, [target, duration]);

    return shown;
}

//Best and worst finishing position still mathematically possible for
//`focus`: best = it wins every remaining game while everyone else stands
//still; worst = it loses every remaining game while everyone else wins all
//of theirs. Ties on points are counted in the club's favour (goal
//difference is ignored), so these are the widest honest bounds.
function reachableRanks(focus: LadderRow, rows: LadderRow[]): [number, number] {
    const others = rows.filter(row => row.teamCode !== focus.teamCode);
    const best = 1 + others.filter(row => row.points > focus.maxPoints).length;
    const worst = 1 + others.filter(row => row.maxPoints > focus.points).length;
    return [best, worst];
}

//The nearest zone ABOVE the focused club that it is not already in, and how
//many points it trails the last club inside that zone by.
function gapToNextZone(focus: LadderRow, rows: LadderRow[]): string | null {
    const current = zoneOf(focus.rank);
    const target = [...ZONES]
        .filter(zone => zone.key !== "rel" && zone.to < focus.rank && zone !== current)
        .sort((a, b) => b.to - a.to)[0];

    if (focus.rank >= 18) {
        const safe = rows[16];
        return `${safe.points - focus.points} pts from safety (${safe.shortName}, 17th)`;
    }
    if (!target) {
        return null;
    }
    const edge = rows[target.to - 1];
    return `${edge.points - focus.points} pts to ${target.label} (${edge.shortName}, ${ordinal(target.to)})`;
}

export function PointsLadder({
    table,
    teamColours,
    selectedTeams,
    onSelectionChange,
    hoveredTeam,
    onHoverTeam,
}: Props) {
    const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();
    const prefersDark = usePrefersDark();
    const reducedMotion = usePrefersReducedMotion();

    //Full-season table (range starts at GW1) vs. points won only inside a
    //later window. The accessor marks a from-GW1 table with startGw <= 1.
    const isSeason = table.startGw <= 1;

    //Rows arrive already sorted (points, GD, GF) from the accessor.
    const rows: LadderRow[] = useMemo(
        () =>
            table.rows.map((row, index) => ({
                ...row,
                rank: index + 1,
                maxPoints: isSeason
                    ? row.points +
                      POINTS_PER_WIN * Math.max(0, TOTAL_GAMEWEEKS - row.matchesPlayed)
                    : row.points,
            })),
        [table, isSeason]
    );


    //Target layout for the current data (animated by useTweenedLayout).
    //The points axis always runs from 0 to the most points available: 114
    //(38 games x 3) for the season, or 3 x the number of gameweeks in a
    //later window. Every club is then read against the same "out of the
    //total possible" scale, and the focused club's current -> max bar always
    //fits on it instead of being clipped.
    const maxAvailable =
        POINTS_PER_WIN *
        (isSeason ? TOTAL_GAMEWEEKS : table.endGw - table.startGw + 1);

    const targetLayout: LadderLayout = useMemo(() => {
        const clubs = new Map<TeamCode, ClubLayout>();
        for (const row of rows) {
            clubs.set(row.teamCode, { rank: row.rank, points: row.points });
        }
        return { clubs, domain: [0, maxAvailable] };
    }, [rows, maxAvailable]);

    const layout = useTweenedLayout(targetLayout, reducedMotion ? 0 : TRANSITION_MS);
    const shownOf = (code: TeamCode): ClubLayout =>
        layout.clubs.get(code) ?? targetLayout.clubs.get(code)!;

    //Focus = the hovered club, or else the single selected club (so clicking
    //a club "pins" its comparison, just like selecting it in the selector).
    const singleSelected = selectedTeams.size === 1 ? [...selectedTeams][0] : null;
    const focusCode = hoveredTeam ?? singleSelected;
    const focus = rows.find(row => row.teamCode === focusCode) ?? null;
    const focusIsHover = focus !== null && focus.teamCode === hoveredTeam;

    const axisX = Math.max(CURVE_START + 60, width - AXIS_RIGHT_MARGIN);
    const plotTop = PAD_TOP;
    const plotBottom = Math.max(plotTop + 100, height - PAD_BOTTOM);

    const rankScale = d3.scaleLinear().domain([1, rows.length]).range([plotTop, plotBottom]);
    const rowHeight = (plotBottom - plotTop) / Math.max(1, rows.length - 1);

    const pointsScale = d3.scaleLinear().domain(layout.domain).range([plotBottom, plotTop]);
    //Ticks come from the TARGET domain so the labels don't flicker through
    //in-between values while the axis animates; their positions still move.
    const pointTicks = d3
        .scaleLinear()
        .domain(targetLayout.domain)
        .ticks(Math.max(3, Math.floor((plotBottom - plotTop) / 45)))
        //Drop a nice tick that would sit right under the "max" tick label.
        .filter(tick => maxAvailable - tick >= maxAvailable * 0.06)
        .concat(maxAvailable);

    const [bestRank, worstRank] = focus ? reachableRanks(focus, rows) : [0, 0];
    const gamesLeft =
        focus && isSeason ? Math.max(0, TOTAL_GAMEWEEKS - focus.matchesPlayed) : 0;

    //Reach bars for every brushed club (selected + hovered): current points
    //-> maximum possible. Only meaningful for the season table.
    const reachClubs = isSeason
        ? rows
              .filter(
                  row =>
                      (selectedTeams.has(row.teamCode) || row.teamCode === hoveredTeam) &&
                      row.maxPoints > row.points
              )
              .map(row => ({
                  row,
                  colour:
                      row.teamCode === hoveredTeam
                          ? HOVER_ACCENT
                          : teamColours.get(row.teamCode) ?? NEUTRAL_STROKE,
                  from: shownOf(row.teamCode).points,
                  to: row.maxPoints,
              }))
        : [];

    //Split the shared bar at every range endpoint; each piece is coloured by
    //how many clubs can reach it (1 = that club's colour, 2+ = grey steps).
    const reachBreaks = [...new Set(reachClubs.flatMap(club => [club.from, club.to]))].sort(
        (a, b) => a - b
    );
    const reachSegments = reachBreaks.slice(1).flatMap((to, index) => {
        const from = reachBreaks[index];
        const covering = reachClubs.filter(club => club.from <= from && club.to >= to);
        if (covering.length === 0) {
            return [];
        }
        return [
            covering.length === 1
                ? { from, to, fill: covering[0].colour, opacity: 0.55 }
                : {
                      from,
                      to,
                      fill: NEUTRAL_STROKE,
                      opacity: OVERLAP_OPACITY[Math.min(covering.length, OVERLAP_OPACITY.length) - 1],
                  },
        ];
    });

    //Direct labels at each club's maximum, nudged apart so they never
    //overlap when two maxima are close.
    const reachLabels = [...reachClubs]
        .sort((a, b) => b.to - a.to)
        .reduce<{ club: (typeof reachClubs)[number]; y: number }[]>((placed, club) => {
            const wanted = pointsScale(club.to);
            const previous = placed[placed.length - 1];
            placed.push({
                club,
                y: previous ? Math.max(wanted, previous.y + REACH_LABEL_GAP) : wanted,
            });
            return placed;
        }, []);

    function toggleTeam(teamCode: string) {
        const next = new Set(selectedTeams);
        if (next.has(teamCode)) {
            next.delete(teamCode);
        } else {
            next.add(teamCode);
        }
        onSelectionChange(next);
    }

    //S-shaped connector from a rank row (left) to a points value (axis).
    function curveSegment(y1: number, y2: number): string {
        const mid = (CURVE_START + axisX) / 2;
        return `C${mid},${y1} ${mid},${y2} ${axisX - 3},${y2}`;
    }

    function curvePath(y1: number, y2: number): string {
        return `M${CURVE_START},${y1} ${curveSegment(y1, y2)}`;
    }

    const ready = width > 0 && height > 0;

    return (
        <section className="points-ladder">
            <header className="points-ladder__header">
                <p className="points-ladder__info">
                    {/* Text only while a club is hovered - the space stays
                        reserved (min-height in CSS) so the plot never jumps. */}
                    {focus && focusIsHover ? (
                        <>
                            <strong>{focus.teamName}</strong>: {ordinal(focus.rank)},{" "}
                            {focus.points} pts
                            {!isSeason && ` in GW ${table.startGw}–${table.endGw}`}
                            {focus.rank === 1
                                ? `, ${focus.points - rows[1].points} clear at the top.`
                                : `, ${rows[0].points - focus.points} behind the ${isSeason ? "leader" : "best"}.`}{" "}
                            {isSeason &&
                                (() => {
                                    const gap = gapToNextZone(focus, rows);
                                    return gap ? `${gap}. ` : "";
                                })()}
                            {gamesLeft > 0 && (
                                <>
                                    {gamesLeft} games left (max {focus.maxPoints} pts):{" "}
                                    {focus.rank !== 1 &&
                                        (focus.maxPoints >= rows[0].points
                                            ? "title still possible, "
                                            : "title out of reach, ")}
                                    can finish {ordinal(bestRank)}–{ordinal(worstRank)}.
                                </>
                            )}
                        </>
                    ) : null}
                </p>
            </header>

            <div ref={containerRef} className="points-ladder__plot">
                {ready && (
                    <svg width={width} height={height} className="points-ladder__svg">
                        {/* Points axis */}
                        {pointTicks.map(tick => (
                            <g key={tick} transform={`translate(${axisX}, ${pointsScale(tick)})`}>
                                <line x2={4} stroke={NEUTRAL_STROKE} />
                                <text x={7} dy="0.32em" className="points-ladder__tick">
                                    {tick}
                                </text>
                            </g>
                        ))}
                        <line
                            x1={axisX}
                            x2={axisX}
                            y1={plotTop - 6}
                            y2={plotBottom + 6}
                            stroke={NEUTRAL_STROKE}
                        />
                        {/* Axis title doubles as the link to the gameweek
                            selector: it always says which gameweeks the
                            points cover. */}
                        <text
                            x={axisX + 24}
                            y={plotTop - 12}
                            textAnchor="end"
                            className="points-ladder__tick"
                        >
                            {isSeason
                                ? `pts after GW ${table.endGw}`
                                : `pts in GW ${table.startGw}–${table.endGw}`}
                        </text>

                        {/* Zone cut-offs: each boundary between two zones is
                            carried from its gap in the rank column to the
                            point halfway between those two clubs' points, so
                            you can read what a zone "costs" in points. */}
                        {isSeason && ZONES.map(zone => {
                            const isRelegation = zone.key === "rel";
                            const above = isRelegation ? zone.from - 1 : zone.to;
                            const below = above + 1;
                            if (above < 1 || below > rows.length) {
                                return null;
                            }
                            const y1 = (rankScale(above) + rankScale(below)) / 2;
                            const y2 = pointsScale(
                                (shownOf(rows[above - 1].teamCode).points +
                                    shownOf(rows[below - 1].teamCode).points) /
                                    2
                            );
                            return (
                                <path
                                    key={`cut-${zone.key}`}
                                    d={`M0,${y1} H${CURVE_START} ${curveSegment(y1, y2)}`}
                                    fill="none"
                                    stroke={zone.colour}
                                    strokeDasharray="3 3"
                                    opacity={0.8}
                                    pointerEvents="none"
                                />
                            );
                        })}

                        {/* Zone stripes + competition logos */}
                        {isSeason && ZONES.map(zone => {
                            const top = rankScale(zone.from) - rowHeight / 2 + 2;
                            const bottom = rankScale(zone.to) + rowHeight / 2 - 2;
                            const logoSize = Math.min(LOGO_SIZE, bottom - top);
                            return (
                                <g key={zone.key}>
                                    <rect
                                        x={0}
                                        y={top}
                                        width={4}
                                        height={bottom - top}
                                        rx={1}
                                        fill={zone.colour}
                                    />
                                    <image
                                        href={prefersDark && zone.logoDark ? zone.logoDark : zone.logo}
                                        x={LOGO_X}
                                        y={(top + bottom) / 2 - logoSize / 2}
                                        width={logoSize}
                                        height={logoSize}
                                        preserveAspectRatio="xMidYMid meet"
                                    >
                                        <title>{zone.label}</title>
                                    </image>
                                </g>
                            );
                        })}

                        {/* Rank numbers are fixed to their rows (they belong
                            to the position, not to a club), so during an
                            animation the clubs slide past them. */}
                        {rows.map(row => (
                            <text
                                key={`rank-${row.rank}`}
                                x={RANK_X}
                                y={rankScale(row.rank)}
                                dy="0.32em"
                                textAnchor="end"
                                className="points-ladder__label"
                                pointerEvents="none"
                            >
                                {row.rank}
                            </text>
                        ))}


                        {/* Reach bar(s): current -> max possible points for
                            every brushed club, sharing one bar (see the
                            header comment for the colouring). */}
                        {reachClubs.length > 0 && (
                            <g pointerEvents="none">
                                {reachSegments.map(segment => (
                                    <rect
                                        key={`reach-${segment.from}-${segment.to}`}
                                        x={axisX - 4}
                                        y={pointsScale(segment.to)}
                                        width={8}
                                        height={pointsScale(segment.from) - pointsScale(segment.to)}
                                        fill={segment.fill}
                                        opacity={segment.opacity}
                                    />
                                ))}
                                {reachClubs.map(club => (
                                    <line
                                        key={`cap-${club.row.teamCode}`}
                                        x1={axisX - 7}
                                        x2={axisX + 7}
                                        y1={pointsScale(club.to)}
                                        y2={pointsScale(club.to)}
                                        stroke={club.colour}
                                        strokeWidth={2.5}
                                        strokeLinecap="round"
                                    />
                                ))}
                                {reachLabels.map(({ club, y }) => (
                                    <g key={`max-${club.row.teamCode}`}>
                                        <rect
                                            x={axisX - 16}
                                            y={y - 4}
                                            width={8}
                                            height={8}
                                            rx={2}
                                            fill={club.colour}
                                        />
                                        <text
                                            x={axisX - 20}
                                            y={y}
                                            dy="0.32em"
                                            textAnchor="end"
                                            className="points-ladder__annotation"
                                        >
                                            {reachClubs.length > 1
                                                ? `${club.row.shortName} max ${club.to}`
                                                : `max ${club.to}`}
                                        </text>
                                    </g>
                                ))}
                            </g>
                        )}

                        {/* One group per club: row labels, connector, axis dot. */}
                        {rows.map(row => {
                            const shown = shownOf(row.teamCode);
                            const y = rankScale(shown.rank);
                            const yPoints = pointsScale(shown.points);
                            const isSelected = selectedTeams.has(row.teamCode);
                            const isHovered = hoveredTeam === row.teamCode;
                            const isFocus = focus?.teamCode === row.teamCode;
                            const clubColour = teamColours.get(row.teamCode) ?? NEUTRAL_STROKE;
                            const zone = isSeason ? zoneOf(row.rank) : undefined;

                            const stroke = isHovered
                                ? HOVER_ACCENT
                                : isSelected
                                ? clubColour
                                : NEUTRAL_STROKE;
                            const strokeWidth = isHovered ? 3 : isSelected ? 2.25 : 1;
                            const lineOpacity =
                                isHovered || isSelected ? 1 : focus ? 0.35 : 0.6;

                            return (
                                <g
                                    key={row.teamCode}
                                    className="points-ladder__club"
                                    onMouseEnter={() => onHoverTeam(row.teamCode)}
                                    onMouseLeave={() => onHoverTeam(null)}
                                    onClick={() => toggleTeam(row.teamCode)}
                                >
                                    {/* Row hit area + selection wash */}
                                    <rect
                                        x={0}
                                        y={y - rowHeight / 2}
                                        width={CURVE_START}
                                        height={rowHeight}
                                        fill={isSelected ? clubColour : "transparent"}
                                        opacity={isSelected ? 0.14 : 1}
                                    />
                                    {isHovered && (
                                        <rect
                                            x={1}
                                            y={y - rowHeight / 2 + 1}
                                            width={CURVE_START - 2}
                                            height={rowHeight - 2}
                                            rx={3}
                                            fill="none"
                                            stroke={HOVER_ACCENT}
                                            strokeWidth={2}
                                        />
                                    )}

                                    <image
                                        href={`/svg-logos/clubs/${row.teamName}.svg`}
                                        x={CREST_X}
                                        y={y - CREST_SIZE / 2}
                                        width={CREST_SIZE}
                                        height={CREST_SIZE}
                                    />
                                    <text
                                        x={NAME_X}
                                        y={y}
                                        dy="0.32em"
                                        className={
                                            isFocus
                                                ? "points-ladder__label points-ladder__label--strong"
                                                : "points-ladder__label"
                                        }
                                    >
                                        {row.shortName}
                                        <title>{row.teamName}</title>
                                    </text>
                                    <text x={POINTS_X} y={y} dy="0.32em" textAnchor="end" className="points-ladder__label points-ladder__label--strong">
                                        {row.points}
                                    </text>



                                    {focus && !isFocus && (
                                        <text x={DELTA_X} y={y} dy="0.32em" textAnchor="end" className="points-ladder__delta">
                                            {formatDelta(row.points - focus.points)}
                                        </text>
                                    )}

                                    {/* Hover halo under the connector */}
                                    {isHovered && (
                                        <path
                                            d={curvePath(y, yPoints)}
                                            fill="none"
                                            stroke={HOVER_ACCENT}
                                            strokeWidth={strokeWidth + 5}
                                            strokeLinecap="round"
                                            opacity={0.3}
                                        />
                                    )}
                                    <path
                                        d={curvePath(y, yPoints)}
                                        fill="none"
                                        stroke={stroke}
                                        strokeWidth={strokeWidth}
                                        opacity={lineOpacity}
                                    />
                                    {/* Wider invisible stroke so the thin
                                        connector is easy to hover. */}
                                    <path
                                        d={curvePath(y, yPoints)}
                                        fill="none"
                                        stroke="transparent"
                                        strokeWidth={8}
                                    />

                                    <circle
                                        cx={axisX}
                                        cy={yPoints}
                                        r={isFocus ? 5 : 3.5}
                                        fill={zone?.colour ?? NEUTRAL_STROKE}
                                        stroke={isHovered ? HOVER_ACCENT : isSelected ? clubColour : "none"}
                                        strokeWidth={2}
                                    />
                                </g>
                            );
                        })}

                    </svg>
                )}
            </div>
        </section>
    );
}
