import pandas as pd

def compute_position_by_gw():
    path_to_teams = f"data/2025-2026/raw/teams.csv"

    df = pd.DataFrame(columns=["team_code", "team_name"])

    team_df = pd.read_csv(path_to_teams)

    df["team_code"] = team_df["code"]
    df["team_name"] = team_df["fotmob_name"]


    for gw in range(0, 39):
        path_to_tables = f"data/2025-2026/processed/Table By Gameweek/Table_GW{gw}.csv"
        table_df = pd.read_csv(path_to_tables)

        if gw == 0:
            # Pre-season: no matches played yet, so the league-table columns
            # (points, goal_difference, goals_for) are all zero and can't be
            # used to rank teams. Sort by each team's plain "name" column
            # from teams.csv instead (e.g. "Bournemouth", not the fotmob
            # display name "AFC Bournemouth" used elsewhere as team_name),
            # so gameweek 0 has a stable, correctly-ordered starting position.
            name_by_code = team_df.set_index("code")["name"]
            table_df = (
                table_df
                .assign(_sort_name=table_df["team_code"].map(name_by_code))
                .sort_values(by="_sort_name")
                .drop(columns="_sort_name")
                .reset_index(drop=True)
            )

        for index, row in table_df.iterrows():
            position = index + 1 # Pandas uses 0-index
            df.loc[df["team_code"] == row["team_code"], f"pos_gw{gw}"] = position

    path_to_result = f"data/2025-2026/processed/Position By Gameweek/positions.csv"
    df.to_csv(path_to_result, index=False)
            
compute_position_by_gw()
