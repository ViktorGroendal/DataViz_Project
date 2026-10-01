"""Per-match detail data for the match pop-up window: momentum, incidents,
shots, players per match (lineup, formation slot, average position, match
stats) and players' season totals.

Both files are keyed by `match_index`, the same chronological index as
matches.csv (compute_match_list.py): rows sorted by kickoff time, then home
team name. The index is recomputed here with exactly the same rule, and the
script checks that every match lines up with matches.csv before writing.

Outputs (in data/2025-2026/processed/matches/, copy to public/data/matches/):
- momentum.csv:  match_index, minute, value
    One value per minute; positive = home side on top, negative = away.
    Minutes 45.5 and 90.5 are the data source's first- and second-half
    stoppage-time buckets.
- incidents.csv: match_index, minute, added_time, x, type, team_side,
                 player_name, other_player_name, detail, home_score, away_score
    Gaps in the source that this script repairs: two incident logs stop
    early in stoppage time (AVL-TOT and EVE-MCI, GW35: last event 90+2, no
    full-time entry), so their late goals (Buendia 90+6', Doku 90+7') are
    missing. Every goal in shots.csv that has no matching goal incident is
    added from the shot (scorer, minute, penalty or not; no assist info), and
    the running score is recomputed from the goals themselves. After this,
    the goals match the final score in all 380 matches.
    player_id / other_player_id link to the lineups and player stats.
    type is goal / card / substitution. `x` is the position on the momentum
    chart's minute axis (a stoppage-time incident sits in the 45.5 / 90.5
    bucket). For goals `detail` is regular / penalty / ownGoal and
    `team_side` is the side CREDITED with the goal (also for own goals);
    for cards `detail` is yellow / yellowRed / red; for substitutions
    player_name comes ON and other_player_name goes OFF (the source has them
    the other way round; flipped below).
- shots.csv: match_index, team_side, player_id, player_name, minute,
             added_time, result, outcome, situation, body_part, xg, xgot,
             depth, across, goal_mouth_y, goal_mouth_z
    result is goal / on_target / off_target / blocked. depth/across use the
    pitch coordinates described at the shots section below (own goals are
    left out: they aren't the credited team's shots). goal_mouth_y/z are
    the source's goal-mouth coordinates, unchanged (same scale as the
    penalty data; see src/.../shared/goalDimensions.ts). goal_mouth_y grows
    towards the SHOOTER'S LEFT: the source's own goal_mouth_location labels
    say so ("low-left" = high y), and so does geometry - from tight angles
    74% of saved shots (near-post efforts) sit on the opposite side of 50
    to start_y. For blocked shots the goal-mouth point is a placeholder
    (z is 19 for almost all of them), so it isn't meaningful.
- match_players.csv: one row per squad player per match: lineup info,
    formation line/slot for starters (line 0 = goalkeeper; slot 0 = right
    flank), average position (avg_depth / avg_across, same coordinates as
    shots; empty if the player didn't play), rating and match stats.
- player_season.csv: per player, season totals of the same stats plus
    appearances/starts and name/position from players.csv.
"""
import os
from pathlib import Path

import pandas as pd

GW_ROOT = "data/2025-2026/raw/By Tournament/Premier League"
TEAMS_PATH = "data/2025-2026/raw/teams.csv"
OUT_DIR = Path("data/2025-2026/processed/matches")


def read_all(filename: str) -> pd.DataFrame:
    frames = []
    for name in os.listdir(GW_ROOT):
        path = os.path.join(GW_ROOT, name, filename)
        if os.path.exists(path):
            frames.append(pd.read_csv(path))
    return pd.concat(frames, ignore_index=True)


# --- match_index, same rule as compute_match_list.py -----------------------
matches = read_all("matches.csv")
matches = matches[matches["finished"] == True][["match_id", "kickoff_time", "home_team", "away_team"]]
teams = pd.read_csv(TEAMS_PATH)[["code", "fotmob_name"]]
matches = matches.merge(teams.rename(columns={"code": "home_team", "fotmob_name": "home_name"}), on="home_team", how="left")
matches = matches.sort_values(["kickoff_time", "home_name"]).reset_index(drop=True)
matches["match_index"] = range(len(matches))

# Sanity check against the list the app already uses.
listed = pd.read_csv(OUT_DIR / "matches.csv")
check = matches.merge(listed[["match_index", "kickoff_time", "home_code", "away_code"]], on="match_index")
mismatch = check[
    (check["kickoff_time_x"] != check["kickoff_time_y"])
    | (check["home_team"].astype(int) != check["home_code"])
    | (check["away_team"].astype(int) != check["away_code"])
]
assert len(check) == len(listed) and mismatch.empty, "match_index does not line up with matches.csv"

index_of = matches.set_index("match_id")["match_index"]

# --- momentum ----------------------------------------------------------------
momentum = read_all("momentum.csv")
momentum["match_index"] = momentum["match_id"].map(index_of)
momentum = momentum.dropna(subset=["match_index"])
momentum["match_index"] = momentum["match_index"].astype(int)
momentum = momentum[["match_index", "minute", "value"]].sort_values(["match_index", "minute"])

# --- incidents -----------------------------------------------------------------
incidents = read_all("incidents.csv")
incidents = incidents[incidents["incident_type"].isin(["goal", "card", "substitution"])].copy()
incidents["match_index"] = incidents["match_id"].map(index_of)
incidents = incidents.dropna(subset=["match_index"])
incidents["match_index"] = incidents["match_index"].astype(int)


def axis_x(row) -> float:
    added = row["added_time"]
    if pd.notna(added) and added > 0 and row["minute"] in (45, 90):
        return row["minute"] + 0.5
    return float(min(row["minute"], 90))


# --- goals missing from the incident log, recovered from shots.csv ---------
shots = read_all("shots.csv")
shot_goals = shots[shots["outcome"] == "goal"].copy()
shot_goals["team_side"] = shot_goals["is_home"].map({True: "home", False: "away"})
known = incidents[(incidents["incident_type"] == "goal") & (incidents["goal_type"] != "ownGoal")]
# The two sources can disagree on a goal's minute by a minute or two, so
# goals are not matched by exact minute. Instead, per match and side, only
# when shots.csv has MORE goals than the incident log are the surplus shot
# goals added - those farthest (in time) from any logged goal.
def surplus(group: pd.DataFrame) -> pd.DataFrame:
    match_id, side = group.name
    logged = known[(known["match_id"] == match_id) & (known["team_side"] == side)]
    extra = len(group) - len(logged)
    if extra <= 0:
        return group.iloc[0:0]
    time = group["minute"] + group["added_time"].fillna(0)
    logged_time = logged["minute"] + logged["added_time"].fillna(0)
    gap = time.apply(lambda t: (logged_time - t).abs().min() if len(logged_time) else float("inf"))
    return group.loc[gap.sort_values(ascending=False).index[:extra]]

missing = (
    shot_goals.groupby(["match_id", "team_side"], group_keys=False)[shot_goals.columns.tolist()]
    .apply(surplus)
)
recovered = pd.DataFrame({
    "match_id": missing["match_id"],
    "incident_type": "goal",
    "minute": missing["minute"].astype(float),
    "added_time": missing["added_time"],
    "team_side": missing["team_side"],
    "player_id": missing["player_id"],
    "player_name": missing["player_name"],
    "secondary_player_id": None,
    "secondary_player_name": None,
    "assist_player_id": None,
    "assist_player_name": None,
    "goal_type": missing["situation"].map(lambda s: "penalty" if s == "penalty" else "regular"),
    "card_type": None,
})
recovered["match_index"] = recovered["match_id"].map(index_of)
recovered = recovered.dropna(subset=["match_index"])
recovered["match_index"] = recovered["match_index"].astype(int)
print(f"Recovered {len(recovered)} goal(s) missing from the incident log:",
      ", ".join(f"{r.match_id} {r.player_name} {r.minute}+{r.added_time}" for r in recovered.itertuples()))
incidents = pd.concat([incidents, recovered], ignore_index=True)

incidents["x"] = incidents.apply(axis_x, axis=1)
incidents["detail"] = incidents["goal_type"].where(incidents["incident_type"] == "goal", incidents["card_type"])
# Substitutions: in the source, player_* is the player going OFF (a starter
# in 99% of cases) and secondary_player_* the one coming ON. Here that is
# flipped so that player_* is always the player the incident is "about"
# (scorer / booked player / player coming on) and other_player_* is the
# assist (goals) or the player going off (substitutions).
is_sub = incidents["incident_type"] == "substitution"
for field in ("id", "name"):
    main, secondary, assist = f"player_{field}", f"secondary_player_{field}", f"assist_player_{field}"
    incidents[f"other_{main}"] = incidents[main].where(is_sub, incidents[assist])
    incidents[main] = incidents[secondary].where(is_sub, incidents[main])
incidents = incidents.rename(columns={"incident_type": "type"})
incidents = incidents[
    ["match_index", "minute", "added_time", "x", "type", "team_side", "player_id", "player_name",
     "other_player_id", "other_player_name", "detail", "home_score", "away_score"]
]
for column in ("player_id", "other_player_id"):
    incidents[column] = incidents[column].astype("Int64")
# Several goals can share a minute with no added time recorded (e.g. two
# goals "at 90'"), so goals are ordered by the source's running score as a
# tiebreak; the running score itself is then recomputed from the goals, so
# recovered goals get one too.
incidents["_order"] = (incidents["home_score"] + incidents["away_score"]).fillna(99)
incidents = incidents.sort_values(["match_index", "x", "minute", "added_time", "_order"]).drop(columns="_order")
is_goal = incidents["type"] == "goal"
for side in ("home", "away"):
    scored = (is_goal & (incidents["team_side"] == side)).astype(int)
    incidents[f"{side}_score"] = scored.groupby(incidents["match_index"]).cumsum().where(is_goal)

# --- shots (shot maps) ----------------------------------------------------------
# One pitch coordinate system for shots AND average positions, per team,
# attacking towards depth = 100:
#   depth:  0 = own goal line ... 100 = the goal being attacked (% of length)
#   across: 0 = right flank ... 100 = left flank (as seen by the attacking team)
# average_positions.csv already uses this (x = depth, y = across). shots.csv
# measures start_x as the distance FROM the attacked goal line and start_y
# with the flanks mirrored (checked: shot start_y vs the shooter's average
# y correlates at -0.45), so both are flipped here.
match_shots = shots[shots["outcome"] != "ownGoal"].copy()
match_shots["match_index"] = match_shots["match_id"].map(index_of)
match_shots = match_shots.dropna(subset=["match_index"])
match_shots["match_index"] = match_shots["match_index"].astype(int)
match_shots["team_side"] = match_shots["is_home"].map({True: "home", False: "away"})
match_shots["depth"] = (100 - match_shots["start_x"]).round(1)
match_shots["across"] = (100 - match_shots["start_y"]).round(1)
# goal / on_target (saved) / off_target (wide, high or post) / blocked
match_shots["result"] = match_shots["outcome"].map(
    {"goal": "goal", "save": "on_target", "miss": "off_target", "post": "off_target", "block": "blocked"}
)
match_shots = match_shots[
    ["match_index", "team_side", "player_id", "player_name", "minute", "added_time", "result", "outcome",
     "situation", "body_part", "xg", "xgot", "depth", "across", "goal_mouth_y", "goal_mouth_z"]
].sort_values(["match_index", "minute", "added_time"])

# --- players per match (lineups + formation slot + average position + stats)
lineups = read_all("lineups.csv")
lineups["match_index"] = lineups["match_id"].map(index_of)
lineups = lineups.dropna(subset=["match_index"])
lineups["match_index"] = lineups["match_index"].astype(int)
# Keep the source order: starters are listed in formation order, goalkeeper
# first, then each line (defence -> attack) from the right flank to the left.
lineups["order"] = lineups.groupby(["match_id", "team_side"]).cumcount()


def formation_slots(team: pd.DataFrame) -> pd.DataFrame:
    team = team.copy()
    team["line"] = pd.NA
    team["slot"] = pd.NA
    team["line_size"] = pd.NA
    starters = team[team["is_starting"]].sort_values("order")
    try:
        lines = [1] + [int(n) for n in str(starters["formation"].iloc[0]).split("-")]
    except ValueError:
        lines = []
    if sum(lines) != len(starters):
        return team  # unknown shape: no formation slots, average positions still work
    position = 0
    for line, size in enumerate(lines):
        for slot in range(size):
            index = starters.index[position]
            team.loc[index, ["line", "slot", "line_size"]] = [line, slot, size]
            position += 1
    return team


lineups = lineups.groupby(["match_id", "team_side"], group_keys=False)[lineups.columns.tolist()].apply(formation_slots)

average = read_all("average_positions.csv")[["match_id", "player_id", "x", "y"]].rename(
    columns={"x": "avg_depth", "y": "avg_across"}
)

STAT_COLUMNS = [
    "minutes_played", "start_min", "finish_min", "goals", "assists", "total_shots", "shots_on_target", "xg", "xa",
    "xgot", "chances_created", "touches", "touches_opposition_box", "accurate_passes", "accurate_passes_percent",
    "final_third_passes", "accurate_crosses", "accurate_long_balls", "successful_dribbles", "tackles_won",
    "interceptions", "recoveries", "blocks", "clearances", "duels_won", "duels_lost", "aerial_duels_won",
    "was_fouled", "fouls_committed", "dispossessed", "saves", "goals_conceded", "xgot_faced", "goals_prevented",
    "defensive_contributions",
]
stats = read_all("playermatchstats.csv")[["match_id", "player_id"] + STAT_COLUMNS]
enrichment = read_all("player_match_enrichment.csv")[["match_id", "player_id", "rating", "total_passes"]]

players_in_match = (
    lineups.merge(average, on=["match_id", "player_id"], how="left")
    .merge(stats, on=["match_id", "player_id"], how="left")
    .merge(enrichment, on=["match_id", "player_id"], how="left")
)
players_in_match = players_in_match[
    ["match_index", "team_side", "team_code", "player_id", "player_name", "jersey_number", "position",
     "is_starting", "formation", "line", "slot", "line_size", "avg_depth", "avg_across", "rating", "total_passes"]
    + STAT_COLUMNS
].sort_values(["match_index", "team_side", "is_starting", "line", "slot"], ascending=[True, False, False, True, True])

# --- season totals per player (for "this match vs his season, per 90") ----
season = stats.groupby("player_id").agg(
    appearances=("minutes_played", lambda m: int((m > 0).sum())),
    **{column: (column, "sum") for column in STAT_COLUMNS if column not in ("start_min", "finish_min", "accurate_passes_percent")},
).reset_index()
season["starts"] = season["player_id"].map(lineups[lineups["is_starting"]].groupby("player_id").size()).fillna(0).astype(int)
profiles = pd.read_csv("data/2025-2026/raw/players.csv")[
    ["player_id", "first_name", "second_name", "web_name", "position", "team_code"]
].rename(columns={"position": "position_name", "team_code": "current_team_code"})
season = profiles.merge(season, on="player_id", how="right")

OUT_DIR.mkdir(parents=True, exist_ok=True)
momentum.to_csv(OUT_DIR / "momentum.csv", index=False)
incidents.to_csv(OUT_DIR / "incidents.csv", index=False)
match_shots.to_csv(OUT_DIR / "shots.csv", index=False)
players_in_match.to_csv(OUT_DIR / "match_players.csv", index=False)
season.to_csv(OUT_DIR / "player_season.csv", index=False)
print(f"Wrote {len(momentum)} momentum rows and {len(incidents)} incidents for {momentum['match_index'].nunique()} matches")
print(f"Wrote {len(match_shots)} shots, {len(players_in_match)} match-player rows, {len(season)} player season rows")
