import requests

def scrape_transfers_for_season(season: str, year: str):
    url = f"https://www.transfermarkt.com/premier-league/transfers/wettbewerb/GB1/plus/?saison_id={year}"