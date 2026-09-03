import pandas as pd
from pandas import DataFrame
import os
from pathlib import Path

#TODO: Check goal and shot stats for errors or weirdness.

def addGoalsByMinuteEntry(outcome: str, minute: str, added_time: str, xG: float, df: DataFrame):
    added_time = 0 if pd.isna(added_time) else added_time

    mask = (df["minute"] == minute) & (df["added_time"] == added_time)
    if mask.any():
        df.loc[mask, "shots"] += 1
        df.loc[mask, "xG"] += xG
        if outcome == "goal":
            df.loc[mask, "goals"] += 1
    else:
        df.loc[len(df)] = {
            "minute": minute,
            "added_time": added_time,
            "goals": 1 if outcome == "goal" else 0,
            "shots": 1,
            "xG": xG,
        }


def addShotStatsEntry(start_x:str,start_y:str,body_part:str,goal_mouth_y:str,goal_mouth_z:str,outcome:str, df: DataFrame):
    df.loc[len(df)] = {
        "start_x": start_x,
        "start_y": start_y,
        "body_part": body_part,
        "goal_mouth_y": goal_mouth_y,
        "goal_mouth_z": goal_mouth_z,
        "outcome": outcome
    }

def addGoalStatsEntry(start_x:str,start_y:str,body_part:str,situation:str,goal_mouth_y:str,goal_mouth_z:str,df:DataFrame):
    df.loc[len(df)] = {
        "start_x": start_x,
        "start_y": start_y,
        "body_part": body_part,
        "situation": situation,
        "goal_mouth_y": goal_mouth_y,
        "goal_mouth_z": goal_mouth_z
    }

gw_root = "data/2025-2026/raw/By Tournament/Premier League"
goals_and_shots_root = "data/2025-2026/processed/Goals And Shots By Gameweek"

for name in sorted(os.listdir(gw_root), key=lambda x: int(x[2:])):
    gw_path = os.path.join(gw_root, name)
    shots_df = pd.read_csv(gw_path + "/shots.csv")

    gw = int(name[2:])

    old_goals_by_min_path = goals_and_shots_root + "/GW" + str(gw-1) + "/GoalsByMinute.csv"
    old_goals_by_min_df = pd.read_csv(old_goals_by_min_path)

    old_goal_stats_path = goals_and_shots_root + "/GW" + str(gw-1) + "/GoalStats.csv"
    old_goal_stats_df = pd.read_csv(old_goal_stats_path)

    old_shot_stats_path = goals_and_shots_root + "/GW" + str(gw-1) + "/ShotStats.csv"
    old_shot_stats_df = pd.read_csv(old_shot_stats_path)


    for _, row in shots_df.iterrows():
        outcome = row["outcome"]
        min = row["minute"]
        added_time = row["added_time"]
        xG = row["xg"]
        addGoalsByMinuteEntry(outcome, min, added_time, xG, old_goals_by_min_df)

        start_x = row["start_x"]
        start_y = row["start_y"]
        body_part = row["body_part"]
        goal_mouth_y = row["goal_mouth_y"]
        goal_mouth_z = row["goal_mouth_z"]
        addShotStatsEntry(start_x,start_y,body_part,goal_mouth_y,goal_mouth_z,outcome, old_shot_stats_df)

        if outcome == "goal":
            situation = row["situation"]
            addGoalStatsEntry(start_x,start_y,body_part,situation,goal_mouth_y,goal_mouth_z, old_goal_stats_df)


    Path(f"{goals_and_shots_root}/GW{str(gw)}").mkdir(
        parents=True,
        exist_ok=True
    )

    new_goals_by_min_path = goals_and_shots_root + "/GW" + str(gw) + "/GoalsByMinute.csv"

    old_goals_by_min_df = old_goals_by_min_df.sort_values(
        by=["minute", "added_time"], 
        ascending=[True, True]
    )

    old_goals_by_min_df.to_csv(new_goals_by_min_path, index=False)

    new_goal_stats_path = goals_and_shots_root + "/GW" + str(gw) + "/GoalStats.csv"
    old_goal_stats_df.to_csv(new_goal_stats_path, index=False)

    new_shot_stats_path = goals_and_shots_root + "/GW" + str(gw) + "/ShotStats.csv"
    old_shot_stats_df.to_csv(new_shot_stats_path, index=False)