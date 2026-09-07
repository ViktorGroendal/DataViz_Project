# DataViz_Project

## Scripting
In order to run the python scripts, run the following commands:
```
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

If you change the python packages, run this command:
```
python -m pip freeze > requirements.txt
```
It takes the current pip package status and writes it to the requirements file.

## Data model
Our raw data can be found in `data/2025-2026/raw/`, and whatever data the scripts generate should always be written to `data/2025-2026/processed/`. Scripts may also use the processed data to create new data, so we avoid re-computing results.

Whenever some processed data is finished and ready to be put into a visulization in the front-end, it must be put into the `public/data` folder, as everything inside the `public` folder is treated by the front-end as static files - i.e. they are part of the front-end build.

To recursively move a directory and all of its sub-directories, use:
```
cp -R "data/2025-2026/processed/{src}" public/data/
```

this creates `public/data/{src}` and recursively copies all sub-directories.


## Front-end
We use a React + TypeScript + Vite front-end. To install node dependencies, run:
```
npm install
```

To run the front-end, run the command:
```
npm run dev
```

This prompts Vite to start a local development server at e.g.:
```
http://localhost:5173/
```

## Project structure
Our front-end project has the following structure: <br>
src/<br>
├── components/ <br>
├── data/ <br>
├── state/ <br>
├── styles/ <br>
├── types/ <br>
├── App.tsx<br>
└── main.tsx

The following explains what responsibilities the different directories have:
- `components/` — reusable React components and visualizations.
- `data/` — frontend data loading, transformations, and derived-data functions.
- `state/` — shared application and visualization state.
- `styles/` — global styles and shared design variables.
- `types/` — TypeScript types and interfaces for the project data.
- `App.tsx` — main application component.
- `main.tsx` — application entry point.