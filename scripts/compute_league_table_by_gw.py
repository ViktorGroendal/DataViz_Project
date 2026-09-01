import pandas as pd
import os

team_df = pd.read_csv(f"data/2025-2026/teams.csv")


root = "data/2025-2026/By Tournament/Premier League"

for name in sorted(os.listdir(root), key=lambda x: int(x[2:])):
    path = os.path.join(root, name)

    fixture_df = pd.read_csv(path + "/matches.csv")

    for _, row in fixture_df.iterrows():
        print(row)

    if os.path.isdir(path):
        print(name)