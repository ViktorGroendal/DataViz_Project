import pandas as pd
from pandas import DataFrame
import os

def determine_result(h: int, a: int):
    return (h > a) - (h < a)

def update_winner(df: DataFrame, mask: any, team_score: int, opp_score: int):
    df.loc[mask, "points"] += 3
    df.loc[mask, "wins"] += 1
    df.loc[mask, "matches_played"] += 1
    df.loc[mask, "goals_for"] += team_score
    df.loc[mask, "goals_against"] += opp_score
    df.loc[mask, "goal_difference"] += (team_score - opp_score)

def update_loser(df: DataFrame, mask: any, team_score: int, opp_score: int):
    df.loc[mask, "losses"] += 1
    df.loc[mask, "matches_played"] += 1
    df.loc[mask, "goals_for"] += team_score
    df.loc[mask, "goals_against"] += opp_score
    df.loc[mask, "goal_difference"] += (team_score - opp_score)

def update_draw(df: DataFrame, mask: any, team_score: int, opp_score: int):
    df.loc[mask, "points"] += 1
    df.loc[mask, "draws"] += 1
    df.loc[mask, "matches_played"] += 1
    df.loc[mask, "goals_for"] += team_score
    df.loc[mask, "goals_against"] += opp_score

team_df = pd.read_csv(f"data/2025-2026/raw/teams.csv")


gw_root = "data/2025-2026/raw/By Tournament/Premier League"
table_root = "data/2025-2026/processed/Table By Gameweek/Table_GW"

for name in sorted(os.listdir(gw_root), key=lambda x: int(x[2:])):
    gw_path = os.path.join(gw_root, name)
    fixture_df = pd.read_csv(gw_path + "/matches.csv")

    gw = int(name[2:])

    old_table_path = table_root + str(gw-1) + ".csv"
    table_df = pd.read_csv(old_table_path)



    for _, row in fixture_df.iterrows():
        home_id = row["home_team"]
        away_id = row["away_team"]
        home_score = int(row["home_score"])
        away_score = int(row["away_score"])
        winner = determine_result(home_score, away_score)
        match winner:
            case 1:
                #Home win
                home_mask = table_df["team_code"] == home_id
                update_winner(table_df, home_mask, home_score, away_score)

                away_mask = table_df["team_code"] == away_id
                update_loser(table_df, away_mask, away_score, home_score)
                

            case 0:
                #Draw
                home_mask = table_df["team_code"] == home_id
                update_draw(table_df, home_mask, home_score, away_score)

                away_mask = table_df["team_code"] == away_id
                update_draw(table_df, away_mask, away_score, home_score)
                print("Draw")
            case -1:
                #Away win
                home_mask = table_df["team_code"] == home_id
                update_loser(table_df, home_mask, home_score, away_score)

                away_mask = table_df["team_code"] == away_id
                update_winner(table_df, away_mask, away_score, home_score)

    table_df = table_df.sort_values(
        by=["points", "goal_difference", "goals_for"],
        ascending=[False, False, False]
    )

    new_table_path = table_root + str(gw) + ".csv"

    table_df.to_csv(new_table_path, index=False)