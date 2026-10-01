# Corrections to the raw scraped data

Checked by cross-referencing every match's goals across four sources:
`matches.csv` / `fixtures.csv` (score), `incidents.csv` (goal events),
`shots.csv` (shots with outcome "goal", plus own goals from incidents) and
`playermatchstats.csv` (goals per player).

## Wrong score: Liverpool v Manchester United (GW8, 19 Oct 2025)

- `matches.csv` and `fixtures.csv` said **0-1**.
- `incidents.csv`, `shots.csv` and `playermatchstats.csv` all agree on **1-2**:
  Mbeumo 2' (MUN), Gakpo 78' (LIV), Maguire 84' (MUN).
- Fixed by hand in `By Tournament/Premier League/GW8/matches.csv` and
  `GW8/fixtures.csv` (home_score 0.0 -> 1.0, away_score 1.0 -> 2.0; nothing
  else on the row changed). A re-scrape would bring the error back, so
  re-apply this if the raw data is ever downloaded again.
- Effect after re-running `compute_league_table_by_gw.py` and
  `compute_league_position_by_gameweek.py`: LIV and MUN goals for/against
  +1 from GW8 onwards (points unchanged); after GW8 Liverpool are 3rd (not
  4th) and Bournemouth 4th (not 3rd) on the goals-scored tiebreak. No other
  gameweek's positions change.

## Incomplete incident logs (not edited here)

- Aston Villa v Tottenham and Everton v Manchester City (both GW35): the
  incident logs stop at 90+2 with no full-time entry, so the late goals
  (Buendia 90+6', Doku 90+7') are missing. Both goals are in `shots.csv`.
- Handled in `scripts/compute_match_details.py`, which adds such goals from
  `shots.csv` when building the match pop-up's incident file. The raw files
  are left untouched.
- Cards / substitutions after 90+2 in those two matches remain unknown.
