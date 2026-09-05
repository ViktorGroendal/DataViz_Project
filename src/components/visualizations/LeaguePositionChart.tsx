import * as d3 from "d3";
import type { TeamPositionsMap, TeamPosition } from "../../types/TeamPosition";
import { useState } from "react";
import { Axis } from "./shared/Axis";
import { HorizontalGrid } from "./shared/HorizontalGrid";
import { ClubSelector } from "./shared/ClubSelector";

interface Props {
    teams: TeamPositionsMap;
}

export function PositionChart({ teams }: Props) {
    //Team hover functionality
    const [hoveredTeam, setHoveredTeam] = useState<string | null>(null);
    
    //Team toggle functionality
    const [selectedTeams, setSelectedTeams] = useState<Set<string>>(
        new Set(teams.keys())
    );

    function toggleTeam(team: string) {
        setSelectedTeams(previous => {
            const next = new Set(previous);

            if(next.has(team)) {
                next.delete(team);
            } else {
                next.add(team);
            }

            return next;
        });
    }

    const visibleTeams = Array.from(teams.values()).filter(team => {
        return selectedTeams.has(team.teamCode);
    });

    //D3 mechanics
    const width = 1200;
    const height = 600;

    const margin = {
        top: 30,
        right: 150,
        bottom: 50,
        left: 50,
    };

    const xScale = d3
        .scaleLinear()
        .domain([1, 38])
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

    return (
        <>
            <ClubSelector 
                teams={Array.from(teams.values())}
                selectedTeams={selectedTeams}
                onToggle={toggleTeam}
                onSelectAll={() => setSelectedTeams(new Set(teams.keys()))}
                onClear={() => setSelectedTeams(new Set())}
            />

            <svg width={width} height={height}>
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
                    tickValues={d3.range(1, 39)}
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


                {visibleTeams.map(team => {
                    const finalPosition = team.positions[team.positions.length - 1];

                    const isHovered = hoveredTeam === team.teamCode;

                    const isFaded =
                        hoveredTeam !== null &&
                        hoveredTeam !== team.teamCode;

                    return(
                        <g key={team.teamCode}>
                            <path
                                d={lineGenerator(team.positions) ?? ""}
                                stroke={team.primaryColour}
                                strokeWidth={isHovered ? 4 : 2}
                                opacity={isFaded ? 0.15 : 1}
                                fill="none"
                            />
                            {/* Create wider invisble line to determine what team is hovered. */}
                            <path
                                d={lineGenerator(team.positions) ?? ""}
                                stroke="transparent"
                                strokeWidth={12}
                                fill="none"
                                onMouseEnter={() => setHoveredTeam(team.teamCode)}
                                onMouseLeave={() => setHoveredTeam(null)}
                            />

                            <image
                                href={`/svg-logos/clubs/${team.teamName}.svg`}
                                x={
                                    xScale(finalPosition.gameweek) + 8
                                }
                                y={
                                    yScale(finalPosition.position) - 12
                                }
                                width={24}
                                height={24}
                                opacity={isFaded ? 0.15 : 1}
                                onMouseEnter={() => setHoveredTeam(team.teamCode)}
                                onMouseLeave={() => setHoveredTeam(null)}
                            />
                        </g>
                    );
                })}
            </svg>
        </>
    );
}