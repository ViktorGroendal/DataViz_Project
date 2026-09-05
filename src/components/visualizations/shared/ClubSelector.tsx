import type { Team } from "../../../types/Team";
import "./ClubSelector.css";

interface Props {
    teams: Team[];
    selectedTeams: Set<string>;
    onToggle: (teamCode: string) => void;
    onSelectAll: () => void;
    onClear: () => void;
}

export function ClubSelector({
    teams,
    selectedTeams,
    onToggle,
    onSelectAll,
    onClear,
}: Props) {
    return (
        <div className="club-selector">
            <div className="club-selector__teams">
                {teams.map(team => {
                    const selected =
                        selectedTeams.has(team.teamCode);

                    return (
                        <button
                            key={team.teamCode}
                            onClick={() =>
                                onToggle(team.teamCode)
                            }
                            title={team.teamName}
                            className={
                                selected
                                    ? "club-selector__club selected"
                                    : "club-selector__club"
                            }
                        >
                            <img
                                src={`/svg-logos/clubs/${team.teamName}.svg`}
                                alt={team.teamName}
                            />
                        </button>
                    );
                })}
            </div>

            <div className="club-selector__actions">
                <button onClick={onSelectAll}>
                    All
                </button>

                <button onClick={onClear}>
                    None
                </button>
            </div>
        </div>
    );
}