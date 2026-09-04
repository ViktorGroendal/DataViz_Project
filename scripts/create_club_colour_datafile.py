from pathlib import Path

import pandas as pd

team_path = f"data/2025-2026/raw/teams.csv"

team_colour_path = f"data/2025-2026/processed/colours"

team_df = pd.read_csv(team_path)

df = pd.DataFrame(columns=["team_code", "team_name", "primary_colour", "secondary_colour", "accent_colour"])

df["team_code"] = team_df["code"]
df["team_name"] = team_df["fotmob_name"]

Path(team_colour_path).mkdir(
        parents=True,
        exist_ok=True
    )

df.to_csv(team_colour_path + "/club_colours.csv", index=False)
