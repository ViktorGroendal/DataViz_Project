import pandas as pd

def compute_position_by_gw():
    path_to_teams = f"data/2025-2026/raw/teams.csv"

    df = pd.DataFrame(columns=["team_code", "team_name"])

    team_df = pd.read_csv(path_to_teams)

    df["team_code"] = team_df["code"]
    df["team_name"] = team_df["fotmob_name"]


    for gw in range(1, 39):
        path_to_tables = f"data/2025-2026/processed/Table By Gameweek/Table_GW{gw}.csv"
        table_df = pd.read_csv(path_to_tables)

        for index, row in table_df.iterrows():
            position = index + 1 # Pandas uses 0-index
            df.loc[df["team_code"] == row["team_code"], f"pos_gw{gw}"] = position

    path_to_result = f"data/2025-2026/processed/Position By Gameweek/positions.csv"
    df.to_csv(path_to_result, index=False)
            
compute_position_by_gw()
