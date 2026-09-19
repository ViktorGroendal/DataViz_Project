import * as d3 from "d3";
import type { TeamPositionsMap, TeamPosition, TeamPositions } from "../../types/TeamPosition";
import { useRef, useState } from "react";
import { Axis } from "./shared/Axis";
import { HorizontalGrid } from "./shared/HorizontalGrid";

const MIN_GAMEWEEK = 1;
const MAX_GAMEWEEK = 38;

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
}

export function PositionChart({ teams, selectedTeams, gwRange, hoveredTeam, onHoverTeam }: Props) {
    const svgRef = useRef<SVGSVGElement>(null);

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

    //D3 mechanics
    const width = 1200;
    const height = 600;

    const margin = {
        top: 30,
        right: 50,
        bottom: 50,
        left: 50,
    };

    const xScale = d3
        .scaleLinear()
        .domain([MIN_GAMEWEEK, MAX_GAMEWEEK])
        .range([
            margin.left,
            width - margin.right,
        ]);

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
        if (!svgRef.current) {
            return;
        }

        const svgBounds = svgRef.current.getBoundingClientRect();

        //The chart keeps its aspect ratio and is centered (letterboxed) inside
        //the SVG's box, so convert screen pixels back into the chart's own
        //coordinate space by undoing that same uniform scale + centering offset.
        const scale = Math.min(
            svgBounds.width / width,
            svgBounds.height / height
        );
        const renderedWidth = width * scale;
        const renderedHeight = height * scale;
        const offsetX = (svgBounds.width - renderedWidth) / 2;
        const offsetY = (svgBounds.height - renderedHeight) / 2;
        const localX = (event.clientX - svgBounds.left - offsetX) / scale;
        const localY = (event.clientY - svgBounds.top - offsetY) / scale;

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

    return (
        <>
            <svg
                ref={svgRef}
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                style={{ width: "100%", height: "100%", display: "block" }}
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
                    y={height - 10}
                    textAnchor="middle"
                >
                    Gameweek
                </text>

                <Axis
                    scale={yScale}
                    orientation="left"
                    transform={`translate(${margin.left}, 0)`}
                    tickValues={d3.range(1, 21)}
                    tickFormat={value => `${value}`}
                />

                <text
                    x={15}
                    y={(margin.top + height - margin.bottom) / 2}
                    textAnchor="middle"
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
                    const isBrushed = isSelected || isHovered;

                    //Someone ELSE is hovered - fade this team back so the
                    //hovered one pops, same behaviour the crosshair always had.
                    const isEclipsed = hoveredTeam !== null && !isHovered;

                    const lineStroke = isBrushed ? team.primaryColour : NEUTRAL_STROKE;
                    const lineWidth = isHovered ? (isSelected ? 4 : 3.5) : isSelected ? 2.5 : 1.5;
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
            </svg>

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
        </>
    );
}
