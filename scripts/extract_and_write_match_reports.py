import re
import pandas as pd
from curl_cffi import requests
from bs4 import BeautifulSoup

def extract_match_ids_for_season(season: str):
    with open(f"raw_data/{season}/fixtures/match_reports.html", "r", encoding="utf-8") as file:
        html = file.read()

    return re.findall(r"/en/matches/([^/]+)/", html)


def scrape_match_summaries_for_season(season: str):
    match_ids = extract_match_ids_for_season(season)
    goals_dict = []
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/151.0.0.0 Safari/537.36"
        )
    }

    for id in match_ids:
        try:
            # Get the html
            url = f"https://www.transfermarkt.com/premier-league/transfers/wettbewerb/GB1/plus/?saison_id={2025}"
            #url = f"https://fbref.com/en/matches/{id}"
            response = requests.get(url, impersonate="chrome")
            print(response.status_code)
            print(response.url)
            print(response.request.headers)

            print(f"Fetching for id: {id}")
            response.raise_for_status()
            html = response.text

            # Parse the html
            soup = BeautifulSoup(html, "html.parser")
            element = soup.find(id="events_wrap")


        except Exception(e):
            print(f"Error fetching data from match with id: {id}")

    goals_df = pd.DataFrame(goals_dict)
    return goals_df
    
def add_match_ids_to_fixtures(season: str):
    #Load matches as dataframe
    df = pd.read_csv(f"raw_data/{season}/fixtures/data.csv")

    #Remove empty entries
    df = df.dropna(how="all")

    #Remove irrelevant columns
    df = df.drop(columns=["Notes", "Match Report"])

    match_ids = extract_match_ids_for_season(season)

    #Add match ids
    df["Match id"] = match_ids

    #Write result to csv
    df.to_csv(f"raw_data/{season}/fixtures/fixtures_with_match_id.csv", index=False)

if __name__ == "__main__":
    res = scrape_match_summaries_for_season("PL25-26")
