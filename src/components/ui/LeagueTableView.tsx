import type { CSSProperties } from "react";
import type { LeagueTable } from "../../types/LeagueTable";
import type { TeamCode } from "../../types/Team";
import { hexToRgbString } from "../visualizations/shared/colorUtils";
import "./LeagueTableView.css";

interface LeagueTableProps {
    table: LeagueTable;
    //Club colours keyed by team code, for tinting a row to match its line in
    //the position chart - reuses the colours already loaded for that chart
    //rather than fetching them again here.
    teamColours: Map<TeamCode, string>;
    //Brushing/linking, shared with the club selector and the position chart.
    selectedTeams: Set<string>;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
}

const FALLBACK_COLOUR = "#999999";

export function LeagueTableView({
    table,
    teamColours,
    selectedTeams,
    hoveredTeam,
    onHoverTeam,
}: LeagueTableProps) {
    return (
        <section className="league-table-view">
            <h2 className="league-table-view__heading">
                League Table — GW {table.startGw} to GW {table.endGw}
            </h2>

            {/* This panel only ever gets a narrow slice of the row (see
                overview-tab__grid's flex ratios), so the table is laid out
                with fixed, proportional column widths (colgroup below), GF/GA
                dropped in favour of the already-derived GD, and a short club
                code + crest instead of the full team name - that's what
                actually keeps it inside the panel rather than forcing a
                horizontal scrollbar. This wrapper is what may scroll
                (vertically, if a future season ever has more rows than fit),
                not the panel itself, so the header row never gets cut off. */}
            <div className="league-table-view__scroll">
                <table className="league-table">
                    <colgroup>
                        <col style={{ width: "8%" }} />
                        <col style={{ width: "24%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "12%" }} />
                        <col style={{ width: "12%" }} />
                    </colgroup>

                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Team</th>
                            <th>MP</th>
                            <th>W</th>
                            <th>D</th>
                            <th>L</th>
                            <th>GD</th>
                            <th>Pts</th>
                        </tr>
                    </thead>

                    <tbody>
                        {table.rows.map((row, index) => {
                            const isSelected = selectedTeams.has(row.teamCode);
                            const isHovered = hoveredTeam === row.teamCode;
                            const colour = teamColours.get(row.teamCode) ?? FALLBACK_COLOUR;

                            const classNames = ["league-table__row"];
                            if (isSelected) classNames.push("league-table__row--selected");
                            if (isHovered) classNames.push("league-table__row--hovered");

                            const style = {
                                "--club-colour": colour,
                                "--club-colour-rgb": hexToRgbString(colour),
                            } as CSSProperties;

                            return (
                                <tr
                                    key={row.teamCode}
                                    className={classNames.join(" ")}
                                    style={style}
                                    onMouseEnter={() => onHoverTeam(row.teamCode)}
                                    onMouseLeave={() => onHoverTeam(null)}
                                >
                                    <td className="league-table__num">{index + 1}</td>
                                    <td className="league-table__team" title={row.teamName}>
                                        {/* Plain inline content (img + text),
                                            not a flex wrapper - a flex child's
                                            "baseline" is a browser-specific
                                            synthesis that made this cell sit
                                            noticeably higher than its plain-text
                                            neighbours once rows got tall enough
                                            to show the gap. vertical-align on
                                            both the image and the cell itself
                                            is the classic, reliably-supported
                                            way to centre an icon+text pair in
                                            a table cell. */}
                                        <img
                                            className="league-table__crest"
                                            src={`${import.meta.env.BASE_URL}svg-logos/clubs/${row.teamName}.svg`}
                                            alt=""
                                            aria-hidden="true"
                                        />
                                        <span>{row.shortName}</span>
                                    </td>
                                    <td className="league-table__num">{row.matchesPlayed}</td>
                                    <td className="league-table__num">{row.wins}</td>
                                    <td className="league-table__num">{row.draws}</td>
                                    <td className="league-table__num">{row.losses}</td>
                                    <td className="league-table__num">{row.goalDifference}</td>
                                    <td className="league-table__num">
                                        <strong>{row.points}</strong>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
