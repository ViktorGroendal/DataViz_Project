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