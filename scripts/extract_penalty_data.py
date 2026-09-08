from pathlib import Path

import pandas as pd


RAW_ROOT = Path("data/2025-2026/raw")
GW_ROOT = RAW_ROOT / "By Tournament/Premier League"
RESULT_PATH = Path("data/2025-2026/processed/penalties/penalties.csv")

COLUMNS = [
    "gameweek", "team_code", "team_name", "at_home", "player_id", 
    "player_name", "keeper_id", "keeper_name", "outcome", "minute",
    "added_time", "current_result", "final_result", "opp_team_code",
    "opp_team_name", "goal_mouth_y", "goal_mouth_z",
]


def scalar_value(frame: pd.DataFrame, column: str, description: str):
    values = frame[column].dropna()
    if len(values) != 1:
        raise ValueError(f"Expected one {description}, found {len(values)}")
    return values.iloc[0]


def event_time(row: pd.Series) -> tuple[int | None, int | None]:
    minute_value = pd.to_numeric(row["minute"], errors="coerce")
    if pd.isna(minute_value):
        return None, None
    minute = int(minute_value)
    added_time = pd.to_numeric(row["added_time"], errors="coerce")
    return minute, 0 if pd.isna(added_time) else int(added_time)


def format_score(value) -> str:
    value = int(pd.to_numeric(value, errors="raise"))
    return str(value)


teams_df = pd.read_csv(RAW_ROOT / "teams.csv")
result_rows = []

gameweek_paths = sorted(
    (path for path in GW_ROOT.glob("GW*") if path.is_dir()),
    key=lambda path: int(path.name[2:]),
)

for gameweek_path in gameweek_paths:
    gameweek = int(gameweek_path.name[2:])
    shots_df = pd.read_csv(gameweek_path / "shots.csv")
    players_df = pd.read_csv(gameweek_path / "players.csv")
    matches_df = pd.read_csv(gameweek_path / "matches.csv")
    lineups_df = pd.read_csv(gameweek_path / "lineups.csv")
    incidents_df = pd.read_csv(gameweek_path / "incidents.csv")

    penalties_df = shots_df.loc[shots_df["situation"].eq("penalty")]
    for _, shot in penalties_df.iterrows():
        match_id = shot["match_id"]
        player_id = shot["player_id"]
        shot_time = event_time(shot)

        player_rows = players_df.loc[players_df["player_id"].eq(player_id)]
        team_code = scalar_value(player_rows, "team_code", f"team for player {player_id}")
        team_name = scalar_value(
            teams_df.loc[teams_df["code"].eq(team_code)],
            "fotmob_name",
            f"name for team {team_code}",
        )

        match_rows = matches_df.loc[matches_df["match_id"].eq(match_id)]
        match = match_rows.iloc[0] if len(match_rows) == 1 else None
        if match is None:
            raise ValueError(f"Expected one match row for {match_id}, found {len(match_rows)}")

        is_home = str(shot["is_home"]).strip().lower() == "true"
        opponent_side = "away" if is_home else "home"
        opponent_team_code = match[f"{opponent_side}_team"]
        opponent_team_name = scalar_value(
            teams_df.loc[teams_df["code"].eq(opponent_team_code)],
            "fotmob_name",
            f"name for team {opponent_team_code}",
        )
        keeper_rows = lineups_df.loc[
            lineups_df["match_id"].eq(match_id)
            & lineups_df["team_side"].eq(opponent_side)
            & lineups_df["position"].eq("G")
            & lineups_df["is_starting"].astype(str).str.lower().eq("true")
        ]
        keeper_id = scalar_value(keeper_rows, "player_id", f"starting keeper for {match_id}")
        keeper_name = scalar_value(keeper_rows, "player_name", f"starting keeper for {match_id}")

        match_incidents = incidents_df.loc[incidents_df["match_id"].eq(match_id)].copy()
        event_times = match_incidents.apply(event_time, axis=1, result_type="expand")
        event_times.columns = ["event_minute", "event_added_time"]
        match_incidents[["event_minute", "event_added_time"]] = event_times
        incidents_before_shot = match_incidents.loc[
            match_incidents["event_minute"].notna()
            & (
                (match_incidents["event_minute"] < shot_time[0])
                | (
                    match_incidents["event_minute"].eq(shot_time[0])
                    & match_incidents["event_added_time"].le(shot_time[1])
                    & match_incidents["event_added_time"].gt(0.0)
                )
            )
        ].sort_values(
            ["event_minute", "event_added_time", "incident_index"],
            na_position="first",
        )

        for _, incident in incidents_before_shot.iterrows():
            if incident["incident_type"] == "substitution" and incident["player_id"] == keeper_id:
                keeper_id = incident["secondary_player_id"]
                keeper_name = incident["secondary_player_name"]

        goal_incidents = incidents_before_shot.loc[
            incidents_before_shot["incident_type"].eq("goal")
        ]
        if goal_incidents.empty:
            current_home_score = 0
            current_away_score = 0
        else:
            current_score = goal_incidents.iloc[-1]
            current_home_score = current_score["home_score"]
            current_away_score = current_score["away_score"]

        current_result = f"{format_score(current_home_score)} - {format_score(current_away_score)}"
        final_result = f"{format_score(match['home_score'])} - {format_score(match['away_score'])}"

        result_rows.append({
            "gameweek": gameweek,
            "team_code": team_code,
            "team_name": team_name,
            "at_home": is_home,
            "player_id": player_id,
            "player_name": shot["player_name"],
            "keeper_id": keeper_id,
            "keeper_name": keeper_name,
            "outcome": shot["outcome"],
            "minute": shot["minute"],
            "added_time": 0 if pd.isna(shot["added_time"]) else shot["added_time"],
            "current_result": current_result,
            "final_result": final_result,
            "opp_team_code": opponent_team_code,
            "opp_team_name": opponent_team_name,
            "goal_mouth_y": shot["goal_mouth_y"],
            "goal_mouth_z": shot["goal_mouth_z"],
        })

result_df = pd.DataFrame(result_rows, columns=COLUMNS)
RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
result_df.to_csv(RESULT_PATH, index=False)
print(f"Wrote {len(result_df)} penalties to {RESULT_PATH}")

