import * as d3 from "d3";
import type { TeamPositionsMap, TeamPosition, TeamPositions } from "../../types/TeamPosition";
import type { Match } from "../../types/Match";
import { useState } from "react";
import { Axis } from "./shared/Axis";
import { HorizontalGrid } from "./shared/HorizontalGrid";
import { useElementSize } from "./shared/useElementSize";
import { GW_MAX as MAX_GAMEWEEK, GW_MIN as MIN_GAMEWEEK, gameweekLayout } from "./shared/gameweekLayout";
import { dashFor, selectionOrder } from "./shared/selectionStyle";
import type { FilterResult } from "../../data/matchFilters";

//Muted neutral used for (a) the portion of a team's line that falls outside
//the selected gameweek range, and (b) any team that is currently neither
//selected nor hovered - deliberately grey rather than a dimmed version of
//the team colour, per this project's "state via luminance, hue for identity"
//convention (see styles/MainHub.css): a team's own hue is reserved for
//saying "this club is part of the current brush".
const NEUTRAL_STROKE = "#999";

//The shared "currently hovered" brushing accent - mirrors --color-brush-hover
//in styles/MainHub.css (the tab4 gold). Kept as a static hex here, like
//NEUTRAL_STROKE, since this chart's strokes don't otherwise react to the
//dark-mode media query. Deliberately never a club colour, so hovering a team
//reads as a distinct, transient state from having clicked to select it.
const HOVER_ACCENT = "#eda100";

interface Props {
    teams: TeamPositionsMap;
    selectedTeams: Set<string>;
    gwRange: [number, number];
    //Brushing/linking: which club (if any) is currently hovered, lifted up
    //to the Overview tab so the club selector, this chart and the league
    //table all read/write the same value.
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
    //Linked match hover from the form chart / mini-league / bench. Shows both clubs'
    //positions around that match: the line step from gameweek g-1 ("going
    //in", hollow ring) to g ("after", filled ring) - see shared/matchStanding.ts.
    hoveredMatch: Match | null;
    //Overview filter (all 380 matches, whatever the range): a ring where a
    //selected club's passing match sits on its line, and a small triangle
    //under the plot for every gameweek with a passing match - the same
    //"passes" cue as the form chart, so the linked views agree
    //(consistency, Lecture04 s44/46).
    filter?: FilterResult | null;
    matches?: Match[];
}

export function PositionChart({ teams, selectedTeams, gwRange, hoveredTeam, onHoverTeam, hoveredMatch, filter = null, matches = [] }: Props) {
    //Drawn at the panel's real pixel size (not a fixed viewBox), so the
    //x-axis can line up pixel-for-pixel with the form chart below it.
    const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();

    const [rangeStart, rangeEnd] = gwRange;
    const isFullRange = rangeStart === MIN_GAMEWEEK && rangeEnd === MAX_GAMEWEEK;

    //Crosshair + tooltip functionality (stays local - only this chart needs
    //to know exactly which gameweek/point the pointer is over)
    const [hoveredGameweek, setHoveredGameweek] = useState<number | null>(null);
    const [pointerPosition, setPointerPosition] = useState<{ x: number; y: number } | null>(null);

    //Every team is always drawn now - "not selected" means greyed out, not
    //removed, so the brush/hover state per team (below) controls colour and
    //opacity, never which lines are present.
    const allTeams = Array.from(teams.values());
    //Selected clubs also differ by line pattern, in selection order (see
    //shared/selectionStyle.ts), so colour is never the only channel.
    const order = selectionOrder(selectedTeams);
    const filterOn = filter?.active === true;
    const matchByIndex = new Map(matches.map(match => [match.index, match]));
    const passingMatches = filterOn
        ? [...filter!.passing.entries()].map(([index, clubs]) => ({ match: matchByIndex.get(index), clubs })).filter(entry => entry.match !== undefined)
        : [];
    const passingGameweeks = [...new Set(passingMatches.map(entry => entry.match!.gameweek))];

    //Clubs playing in the hovered match (if any) - treated like hovered
    //clubs: coloured, while everyone else fades back.
    const matchTeams = hoveredMatch
        ? new Set<string>([hoveredMatch.home.teamCode, hoveredMatch.away.teamCode])
        : null;

    //D3 mechanics. Horizontal layout is shared with FormGrid (see
    //shared/gameweekLayout.ts): each gameweek's point sits at the centre of
    //the same column the form chart draws that gameweek's cell in.
    const layout = gameweekLayout(width);

    const margin = {
        top: 16,
        bottom: 40,
        left: layout.left,
        right: width - layout.right,
    };

    const xScale = layout.center;

    const yScale = d3
        .scaleLinear()
        .domain([1, 20])
        .range([
            margin.top,
            height - margin.bottom,
        ]);

    const lineGenerator = d3
        .line<TeamPosition>()
        .x(d => xScale(d.gameweek))
        .y(d => yScale(d.position));

    function handlePointerMove(event: React.MouseEvent<SVGRectElement>) {
        const svg = event.currentTarget.ownerSVGElement;
        if (!svg) {
            return;
        }

        //1 SVG unit = 1 screen pixel now, so no letterbox maths needed.
        const svgBounds = svg.getBoundingClientRect();
        const localX = event.clientX - svgBounds.left;
        const localY = event.clientY - svgBounds.top;

        //Snap to the nearest gameweek rather than requiring pixel-perfect aim.
        const snappedGameweek = Math.min(
            38,
            Math.max(1, Math.round(xScale.invert(localX)))
        );

        //Find the line closest to the pointer at that gameweek, to emphasise it.
        let nearestTeam: string | null = null;
        let nearestDistance = Infinity;

        for (const team of allTeams) {
            const point = team.positions.find(p => p.gameweek === snappedGameweek);
            if (!point) {
                continue;
            }

            const distance = Math.abs(yScale(point.position) - localY);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestTeam = team.teamCode;
            }
        }

        setHoveredGameweek(snappedGameweek);
        onHoverTeam(nearestTeam);
        setPointerPosition({ x: event.clientX, y: event.clientY });
    }

    function handlePointerLeave() {
        setHoveredGameweek(null);
        onHoverTeam(null);
        setPointerPosition(null);
    }

    //The hovered team's standing at the hovered gameweek, for the tooltip.
    const hoveredEntry: { team: TeamPositions; point: TeamPosition } | null =
        hoveredTeam === null || hoveredGameweek === null
            ? null
            : (() => {
                const team = allTeams.find(t => t.teamCode === hoveredTeam);
                const point = team?.positions.find(p => p.gameweek === hoveredGameweek);
                return team && point ? { team, point } : null;
            })();

    const ready = width > 0 && height > 0;

    return (
        <div
            ref={containerRef}
            style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}
        >
            {ready && (
            <svg
                width={width}
                height={height}
                style={{ position: "absolute", inset: 0, display: "block" }}
            >
                <HorizontalGrid
                    scale={yScale}
                    values={d3.range(1, 21)}
                    x1={margin.left}
                    x2={width - margin.right}
                />
                
                <Axis
                    scale={xScale}
                    orientation="bottom"
                    transform={`translate(0, ${height - margin.bottom})`}
                    tickValues={d3.range(MIN_GAMEWEEK, MAX_GAMEWEEK + 1)}
                    tickFormat={value => `${value}`}
                />

                <text
                    x={(margin.left + width - margin.right) / 2}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize={12}
                >
                    Gameweek
                </text>

                <Axis
                    scale={yScale}
                    orientation="left"
                    transform={`translate(${margin.left}, 0)`}
                    //Every position when there is room for 20 labels, otherwise 1, 5, 10, 15, 20.
                    tickValues={height - margin.top - margin.bottom >= 20 * 13 ? d3.range(1, 21) : [1, 5, 10, 15, 20]}
                    tickFormat={value => `${value}`}
                />

                <text
                    x={15}
                    y={(margin.top + height - margin.bottom) / 2}
                    textAnchor="middle"
                    fontSize={12}
                    transform={`
                        rotate(
                            -90,
                            15,
                            ${(margin.top + height - margin.bottom) / 2}
                        )
                    `}
                >
                    Position
                </text>


                {allTeams.map(team => {
                    //Slice by index rather than filtering, since positions[i]
                    //is always gameweek i+1 (one dense row per gameweek).
                    const inRangePositions = team.positions.slice(
                        rangeStart - 1,
                        rangeEnd
                    );

                    const referencePosition =
                        inRangePositions[inRangePositions.length - 1] ??
                        team.positions[team.positions.length - 1];

                    const isSelected = selectedTeams.has(team.teamCode);
                    const isHovered = hoveredTeam === team.teamCode;
                    const isInMatch = matchTeams?.has(team.teamCode) ?? false;
                    const isBrushed = isSelected || isHovered || isInMatch;

                    //Someone ELSE is hovered (a club, or a match this club
                    //isn't in) - fade this team back so the hovered one pops.
                    const isEclipsed =
                        (hoveredTeam !== null || matchTeams !== null) && !isHovered && !isInMatch;

                    const lineStroke = isBrushed ? team.primaryColour : NEUTRAL_STROKE;
                    const lineWidth = isHovered ? (isSelected ? 4 : 3.5) : isSelected || isInMatch ? 2.5 : 1.5;
                    const lineOpacity = isHovered
                        ? 1
                        : isEclipsed
                        ? (isSelected ? 0.5 : 0.12)
                        : isBrushed
                        ? 1
                        : 0.35;

                    const outOfRangeWidth = isHovered ? 3 : 1.5;
                    const outOfRangeOpacity = isEclipsed
                        ? 0.1
                        : isBrushed
                        ? 0.55
                        : 0.4;

                    const imageOpacity = isEclipsed ? 0.15 : 1;

                    const logoCx = xScale(referencePosition.gameweek) + 8 + 12;
                    const logoCy = yScale(referencePosition.position) - 12 + 12;

                    return(
                        <g key={team.teamCode}>
                            {/* Full-season path, greyed out - only needed (and
                                only visible) where it falls outside the
                                selected range, since the in-range path below
                                is drawn on top of it. */}
                            {!isFullRange && (
                                <path
                                    d={lineGenerator(team.positions) ?? ""}
                                    stroke={NEUTRAL_STROKE}
                                    strokeWidth={outOfRangeWidth}
                                    opacity={outOfRangeOpacity}
                                    fill="none"
                                    pointerEvents="none"
                                />
                            )}

                            {/* Hover halo: a soft, wider accent-coloured stroke
                                behind the team's own line - flags "this is the
                                one under the pointer right now" using a colour
                                that's never a club colour, so it reads as a
                                different state from a click-selected club. */}
                            {isHovered && (
                                <path
                                    d={lineGenerator(inRangePositions) ?? ""}
                                    stroke={HOVER_ACCENT}
                                    strokeWidth={lineWidth + 6}
                                    strokeLinecap="round"
                                    opacity={0.35}
                                    fill="none"
                                    pointerEvents="none"
                                />
                            )}

                            {/* Selected-range path: the team's own colour once
                                it's part of the current brush (selected by
                                click, or currently hovered for a quick look);
                                neutral grey otherwise. */}
                            <path
                                d={lineGenerator(inRangePositions) ?? ""}
                                stroke={lineStroke}
                                strokeWidth={lineWidth}
                                strokeDasharray={isSelected ? dashFor(order.get(team.teamCode) ?? 0) : undefined}
                                opacity={lineOpacity}
                                fill="none"
                            />

                            {isBrushed && (
                                <circle
                                    cx={logoCx}
                                    cy={logoCy}
                                    r={16}
                                    fill={isHovered ? HOVER_ACCENT : team.primaryColour}
                                    opacity={isHovered ? 0.3 : 0.18}
                                    pointerEvents="none"
                                />
                            )}

                            <image
                                href={`/svg-logos/clubs/${team.teamName}.svg`}
                                x={
                                    xScale(referencePosition.gameweek) + 8
                                }
                                y={
                                    yScale(referencePosition.position) - 12
                                }
                                width={24}
                                height={24}
                                opacity={imageOpacity}
                                onMouseEnter={() => onHoverTeam(team.teamCode)}
                                onMouseLeave={() => onHoverTeam(null)}
                            />
                        </g>
                    );
                })}

                {/* Filter: triangles under the plot at every gameweek with
                    a passing match; rings on the selected clubs' lines. */}
                {filterOn && (
                    <g pointerEvents="none" style={{ color: "var(--color-text-primary)" }}>
                        {passingGameweeks.map(gameweek => (
                            <path
                                key={gameweek}
                                d={`M${xScale(gameweek)},${height - margin.bottom - 1}l-4,-7h8z`}
                                fill="currentColor"
                            />
                        ))}
                        {passingMatches.flatMap(({ match, clubs }) =>
                            [...clubs]
                                .filter(code => selectedTeams.has(code))
                                .map(code => {
                                    const point = teams.get(code)?.positions[match!.gameweek - 1];
                                    if (!point) {
                                        return null;
                                    }
                                    const cx = xScale(point.gameweek);
                                    const cy = yScale(point.position);
                                    return (
                                        <g key={`${match!.index}-${code}`}>
                                            <circle cx={cx} cy={cy} r={5.4} style={{ fill: "none", stroke: "var(--color-surface)" }} strokeWidth={4} />
                                            <circle cx={cx} cy={cy} r={5.4} fill="none" stroke="currentColor" strokeWidth={2} />
                                        </g>
                                    );
                                })
                        )}
                    </g>
                )}

                {/* Transparent hit-area for the crosshair + tooltip, kept on top so it
                    catches pointer events across the whole plot regardless of which
                    lines happen to be underneath it. */}
                <rect
                    x={margin.left}
                    y={margin.top}
                    width={(width - margin.right) - margin.left}
                    height={(height - margin.bottom) - margin.top}
                    fill="transparent"
                    pointerEvents="all"
                    onMouseMove={handlePointerMove}
                    onMouseLeave={handlePointerLeave}
                />

                {hoveredGameweek !== null && (
                    <line
                        x1={xScale(hoveredGameweek)}
                        x2={xScale(hoveredGameweek)}
                        y1={margin.top}
                        y2={height - margin.bottom}
                        stroke="#999"
                        strokeWidth={1}
                        pointerEvents="none"
                    />
                )}

                {/* Hovered match (from the form chart, mini-league or bench): a dashed
                    guide at its gameweek, and for both clubs the line step
                    that contains the match - hollow ring = position going in
                    (after GW g-1), filled ring = position after GW g. Dark
                    rings = "this match", the same cue as in the other two
                    views; the numbers are in the hovered view's tooltip. */}
                {hoveredMatch && (() => {
                    const gameweek = hoveredMatch.gameweek;
                    const x = xScale(gameweek);

                    return (
                        <g pointerEvents="none" style={{ color: "var(--color-text-primary)" }}>
                            <line
                                x1={x}
                                x2={x}
                                y1={margin.top}
                                y2={height - margin.bottom}
                                stroke="currentColor"
                                strokeWidth={1.5}
                                strokeDasharray="4 3"
                                opacity={0.6}
                            />
                            {[hoveredMatch.home, hoveredMatch.away].map(side => {
                                const team = teams.get(side.teamCode);
                                const after = team?.positions[gameweek - 1];
                                if (!team || !after) {
                                    return null;
                                }
                                const before = gameweek > 1 ? team.positions[gameweek - 2] : undefined;

                                return (
                                    <g key={side.teamCode}>
                                        {before && (
                                            <line
                                                x1={xScale(before.gameweek)}
                                                y1={yScale(before.position)}
                                                x2={x}
                                                y2={yScale(after.position)}
                                                stroke={team.primaryColour}
                                                strokeWidth={4}
                                                strokeLinecap="round"
                                            />
                                        )}
                                        {before && (
                                            <circle
                                                cx={xScale(before.gameweek)}
                                                cy={yScale(before.position)}
                                                r={4.5}
                                                stroke="currentColor"
                                                strokeWidth={2}
                                                style={{ fill: "var(--color-surface)" }}
                                            />
                                        )}
                                        <circle
                                            cx={x}
                                            cy={yScale(after.position)}
                                            r={5.5}
                                            fill={team.primaryColour}
                                            stroke="currentColor"
                                            strokeWidth={2}
                                        />
                                    </g>
                                );
                            })}
                        </g>
                    );
                })()}
            </svg>
            )}

            {pointerPosition && hoveredEntry && (
                <div
                    style={{
                        position: "fixed",
                        left: pointerPosition.x + 16,
                        top: pointerPosition.y + 16,
                        background: "#1f1f1f",
                        color: "#fff",
                        borderRadius: 6,
                        padding: "8px 10px",
                        fontSize: 12,
                        lineHeight: 1.4,
                        pointerEvents: "none",
                        zIndex: 20,
                        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
                    }}
                >
                    <div style={{ fontWeight: 600 }}>{hoveredEntry.team.teamName}</div>
                    <div>Gameweek {hoveredEntry.point.gameweek}</div>
                    <div>Position {hoveredEntry.point.position}</div>
                </div>
            )}
        </div>
    );
}
