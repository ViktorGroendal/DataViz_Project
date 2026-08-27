import re
import pandas as pd

def add_match_ids_to_fixtures(season: str):
    with open(f"raw_data/{season}/fixtures/match_reports.html", "r", encoding="utf-8") as file:
        html = file.read()

    match_ids = re.findall(r"/en/matches/([^/]+)/", html)

    #Load matches as dataframe
    df = pd.read_csv("raw_data/PL25-26/fixtures/data.csv")

    #Remove empty entries
    df = df.dropna(how="all")

    #Remove irrelevant columns
    df = df.drop(columns=["Notes", "Match Report"])

    #Add match ids
    df["Match id"] = match_ids

    #Write result to csv
    df.to_csv(f"raw_data/{season}/fixtures/fixtures_with_match_id.csv", index=False)