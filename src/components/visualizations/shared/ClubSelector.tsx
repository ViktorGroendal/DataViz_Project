import type { CSSProperties } from "react";
import type { Team } from "../../../types/Team";
import { hexToRgbString } from "./colorUtils";
import "./ClubSelector.css";

interface Preset {
    label: string;
    teamNames: string[];
}

const PRESETS: Preset[] = [
    {
        label: "Big Six",
        teamNames: [
            "Liverpool",
            "Manchester United",
            "Manchester City",
            "Chelsea",
            "Arsenal",
            "Tottenham Hotspur",
        ],
    },
    {
        label: "London Clubs",
        teamNames: [
            "Arsenal",
            "Chelsea",
            "Crystal Palace",
            "Fulham",
            "Tottenham Hotspur",
            "West Ham United",
            "Brentford",
        ],
    },
    {
        label: "Newly Promoted",
        teamNames: ["Leeds United", "Burnley", "Sunderland"],
    },
];

interface Props {
    teams: Team[];
    selectedTeams: Set<string>;
    onSelectionChange: (next: Set<string>) => void;
    //Brushing/linking: whichever club is currently hovered anywhere in the
    //Overview tab, and the setter to report a hover starting/ending here.
    hoveredTeam: string | null;
    onHoverTeam: (teamCode: string | null) => void;
}

export function ClubSelector({
    teams,
    selectedTeams,
    onSelectionChange,
    hoveredTeam,
    onHoverTeam,
}: Props) {
    function toggleTeam(teamCode: string) {
        const next = new Set(selectedTeams);

        if (next.has(teamCode)) {
            next.delete(teamCode);
        } else {
            next.add(teamCode);
        }

        onSelectionChange(next);
    }

    function applyPreset(teamNames: string[]) {
        const codes = teams
            .filter(team => teamNames.includes(team.teamName))
            .map(team => team.teamCode);

        onSelectionChange(new Set(codes));
    }

    return (
        <div className="club-selector">
            <div className="club-selector__teams">
                {teams.map(team => {
                    const selected =
                        selectedTeams.has(team.teamCode);
                    const hovered = hoveredTeam === team.teamCode;

                    const classNames = ["club-selector__club"];
                    if (selected) classNames.push("selected");
                    if (hovered) classNames.push("hovered");

                    const style = {
                        "--club-colour": team.primaryColour,
                        "--club-colour-rgb": hexToRgbString(team.primaryColour),
                    } as CSSProperties;

                    return (
                        <button
                            key={team.teamCode}
                            onClick={() =>
                                toggleTeam(team.teamCode)
                            }
                            onMouseEnter={() => onHoverTeam(team.teamCode)}
                            onMouseLeave={() => onHoverTeam(null)}
                            title={team.teamName}
                            className={classNames.join(" ")}
                            style={style}
                        >
                            <img
                                src={`${import.meta.env.BASE_URL}svg-logos/clubs/${team.teamName}.svg`}
                                alt={team.teamName}
                            />
                        </button>
                    );
                })}
            </div>

            <div className="club-selector__presets">
                <button onClick={() => onSelectionChange(new Set(teams.map(team => team.teamCode)))}>
                    All
                </button>

                <button onClick={() => onSelectionChange(new Set())}>
                    None
                </button>

                {PRESETS.map(preset => (
                    <button
                        key={preset.label}
                        onClick={() => applyPreset(preset.teamNames)}
                    >
                        {preset.label}
                    </button>
                ))}
            </div>
        </div>
    );
}
