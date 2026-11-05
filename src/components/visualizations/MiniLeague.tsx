import type { Match } from "../../types/Match";
import type { FilterResult } from "../../data/matchFilters";
import { dashFor, selectionOrder } from "./shared/selectionStyle";
import "./MiniLeague.css";

//Selection mini-league: how the selected clubs did AGAINST EACH OTHER
//inside the gameweek range. Two parts that read together:
//- bars: points won in those head-to-heads, from zero, with the exact
//  "x of y pts" printed (length from zero, Reading03 p.1 / Kirk p.140);
//- a results grid, row club against column club, one letter per meeting in
//  kick-off order (a table of values where the letters are the data -
//  table-based visualization, Reading08 p.1-2). A meeting that passes the
//  Overview filter for the row club is outlined, like its cell in the form
//  chart, so the two linked views agree (consistency across views,
//  Lecture04 s44/46). Hovering a letter links to the match everywhere;
//  clicking opens it.
//Every number is counted from matches.csv at run time.

export interface MiniLeagueClub {
    teamCode: string;
    shortName: string;
    teamName: string;
    colour: string;
}

interface Props {
    matches: Match[];
    clubs: MiniLeagueClub[];
    selectedTeams: Set<string>;
    gwRange: [number, number];
    filter: FilterResult | null;
    hoveredMatch: number | null;
    onHoverMatch: (matchIndex: number | null) => void;
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
    onOpenMatch: (matchIndex: number) => void;
}

interface Meeting {
    match: Match;
    result: "W" | "D" | "L";
    score: string;
}

interface Row {
    club: MiniLeagueClub;
    order: number;
    points: number;
    played: number;
    goalDifference: number;
    against: Map<string, Meeting[]>;
}

export function MiniLeague({
    matches,
    clubs,
    selectedTeams,
    gwRange,
    filter,
    hoveredMatch,
    onHoverMatch,
    hoveredTeam,
    onHoverTeam,
    onOpenMatch,
}: Props) {
    const [start, end] = gwRange;
    const order = selectionOrder(selectedTeams);
    const clubByCode = new Map(clubs.map(club => [club.teamCode, club]));
    const selected = [...selectedTeams].filter(code => clubByCode.has(code));

    if (selected.length < 2) {
        return (
            <p className="mini-league__empty">
                Select two or more clubs (in the header, the form chart or the ladder) to see how they did against each other.
            </p>
        );
    }

    const rows = new Map<string, Row>(
        selected.map(code => [
            code,
            { club: clubByCode.get(code)!, order: order.get(code) ?? 0, points: 0, played: 0, goalDifference: 0, against: new Map() },
        ])
    );
    const meetings = matches
        .filter(m => m.gameweek >= start && m.gameweek <= end && rows.has(m.home.teamCode) && rows.has(m.away.teamCode))
        .sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
    for (const match of meetings) {
        for (const [own, other] of [
            [match.home, match.away],
            [match.away, match.home],
        ] as const) {
            const row = rows.get(own.teamCode)!;
            const result = own.score > other.score ? "W" : own.score === other.score ? "D" : "L";
            row.points += result === "W" ? 3 : result === "D" ? 1 : 0;
            row.played += 1;
            row.goalDifference += own.score - other.score;
            const list = row.against.get(other.teamCode) ?? [];
            list.push({ match, result, score: `${own.score}–${other.score}` });
            row.against.set(other.teamCode, list);
        }
    }
    const table = [...rows.values()].sort(
        (a, b) => b.points - a.points || b.goalDifference - a.goalDifference || a.club.shortName.localeCompare(b.club.shortName)
    );
    const maxAvailable = Math.max(3, ...table.map(row => row.played * 3));
    const filterOn = filter?.active === true;

    if (meetings.length === 0) {
        return (
            <p className="mini-league__empty">
                The selected clubs did not play each other in GW {start}–{end}.
            </p>
        );
    }

    return (
        <div className="mini-league" onMouseLeave={() => onHoverMatch(null)}>
            <table className="mini-league__table">
                <thead>
                    <tr>
                        <th />
                        <th className="mini-league__caption" colSpan={2}>
                            points against each other
                        </th>
                        <th className="mini-league__v">v</th>
                        {table.map(row => (
                            <th
                                key={row.club.teamCode}
                                className={`mini-league__col${hoveredTeam === row.club.teamCode ? " is-hovered" : ""}`}
                                scope="col"
                                onMouseEnter={() => onHoverTeam(row.club.teamCode)}
                                onMouseLeave={() => onHoverTeam(null)}
                            >
                                {row.club.shortName}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {table.map(row => (
                        <tr key={row.club.teamCode} className={hoveredTeam === row.club.teamCode ? "is-hovered" : undefined}>
                            <th
                                scope="row"
                                className="mini-league__club"
                                onMouseEnter={() => onHoverTeam(row.club.teamCode)}
                                onMouseLeave={() => onHoverTeam(null)}
                            >
                                <svg width={18} height={8} aria-hidden="true">
                                    <line x1={1} x2={17} y1={4} y2={4} stroke={row.club.colour} strokeWidth={2.5} strokeDasharray={dashFor(row.order)} />
                                </svg>
                                {row.club.shortName}
                            </th>
                            <td className="mini-league__bar-cell">
                                <span className="mini-league__bar" style={{ width: `${(row.points / maxAvailable) * 100}%` }} />
                            </td>
                            <td className="mini-league__points">
                                {row.points} of {row.played * 3} pts
                            </td>
                            <td />
                            {table.map(column => {
                                if (column.club.teamCode === row.club.teamCode) {
                                    return (
                                        <td key={column.club.teamCode} className="mini-league__self" aria-label="same club">
                                            ·
                                        </td>
                                    );
                                }
                                const list = row.against.get(column.club.teamCode) ?? [];
                                return (
                                    <td key={column.club.teamCode} className="mini-league__cell">
                                        {list.length === 0 ? (
                                            <span className="mini-league__none" title={`No meeting in GW ${start}–${end}`}>
                                                –
                                            </span>
                                        ) : (
                                            list.map(meeting => {
                                                const passes = filterOn && filter!.passing.get(meeting.match.index)?.has(row.club.teamCode) === true;
                                                const hovered = hoveredMatch === meeting.match.index;
                                                return (
                                                    <button
                                                        key={meeting.match.index}
                                                        type="button"
                                                        className={`mini-league__result${passes ? " passes" : ""}${hovered ? " is-hovered" : ""}`}
                                                        title={`${meeting.match.home.shortName} ${meeting.match.home.score}–${meeting.match.away.score} ${meeting.match.away.shortName} · GW${meeting.match.gameweek}${
                                                            passes ? " · passes the filter" : ""
                                                        }`}
                                                        onMouseEnter={() => onHoverMatch(meeting.match.index)}
                                                        onFocus={() => onHoverMatch(meeting.match.index)}
                                                        onBlur={() => onHoverMatch(null)}
                                                        onClick={() => onOpenMatch(meeting.match.index)}
                                                    >
                                                        {meeting.result}
                                                    </button>
                                                );
                                            })
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
