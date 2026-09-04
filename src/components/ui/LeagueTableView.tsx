import type { LeagueTable } from "../../types/LeagueTable";

interface LeagueTableProps {
    table: LeagueTable;
}

export function LeagueTableView({ table }: LeagueTableProps) {
    return (
        <section>
            <h2>
                League Table — GW {table.startGw} to GW {table.endGw}
            </h2>

            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Team</th>
                        <th>MP</th>
                        <th>W</th>
                        <th>D</th>
                        <th>L</th>
                        <th>GF</th>
                        <th>GA</th>
                        <th>GD</th>
                        <th>Pts</th>
                    </tr>
                </thead>

                <tbody>
                    {table.rows.map((row, index) => (
                        <tr key={row.teamCode}>
                            <td>{index + 1}</td>
                            <td>{row.teamName}</td>
                            <td>{row.matchesPlayed}</td>
                            <td>{row.wins}</td>
                            <td>{row.draws}</td>
                            <td>{row.losses}</td>
                            <td>{row.goalsFor}</td>
                            <td>{row.goalsAgainst}</td>
                            <td>{row.goalDifference}</td>
                            <td>
                                <strong>{row.points}</strong>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}