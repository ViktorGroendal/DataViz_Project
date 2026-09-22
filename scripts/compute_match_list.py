"""Flatten every gameweek's raw matches.csv into one chronological match list.

Used by the Overview tab's match waffle chart (one cell per match). Rows are
sorted by kickoff time, so row order is the season's real chronological order
(rescheduled matches keep their data-source gameweek number in `gameweek`,
but land in the list where they were actually played).
"""
import os
from pathlib import Path

import pandas as pd

GW_ROOT = "data/2025-2026/raw/By Tournament/Premier League"
TEAMS_PATH = "data/2025-2026/raw/teams.csv"
RESULT_PATH = Path("data/2025-2026/processed/matches/matches.csv")

KEEP = {
    "gameweek": "gameweek",
    "kickoff_time": "kickoff_time",
    "home_team": "home_code",
    "away_team": "away_code",
    "home_score": "home_score",
    "away_score": "away_score",
    "home_expected_goals_xg": "home_xg",
    "away_expected_goals_xg": "away_xg",
    "home_total_shots": "home_shots",
    "away_total_shots": "away_shots",
    "home_possession": "home_possession",
    "away_possession": "away_possession",
}

frames = []
for name in os.listdir(GW_ROOT):
    path = os.path.join(GW_ROOT, name, "matches.csv")
    if os.path.exists(path):
        frames.append(pd.read_csv(path))

df = pd.concat(frames, ignore_index=True)
df = df[df["finished"] == True][list(KEEP)].rename(columns=KEEP)

int_cols = ["gameweek", "home_code", "away_code", "home_score", "away_score",
            "home_shots", "away_shots", "home_possession", "away_possession"]
df[int_cols] = df[int_cols].astype(int)

teams = pd.read_csv(TEAMS_PATH)[["code", "fotmob_name", "short_name"]]
for side in ("home", "away"):
    df = df.merge(
        teams.rename(columns={"code": f"{side}_code",
                              "fotmob_name": f"{side}_name",
                              "short_name": f"{side}_short"}),
        on=f"{side}_code", how="left",
    )

df = df.sort_values(["kickoff_time", "home_name"]).reset_index(drop=True)
df.insert(0, "match_index", range(len(df)))

RESULT_PATH.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(RESULT_PATH, index=False)
print(f"Wrote {len(df)} matches to {RESULT_PATH}")
