# Rightweigh

Rightweigh is built with React + Vite, an Express API, and PostgreSQL. `render.yaml` defines the Render static site, API service, and PostgreSQL database as a single Blueprint connected to this GitHub repository.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. The API health endpoint is http://localhost:5000/api/health.

## Pages

`/clubs`, `/classes`, `/timetable`, `/personal-training`, `/membership`, `/blog`, `/able`, `/visit-us`, and `/login` are available as separate pages. Journal stories and class details use nested paths.

Copy `.env.example` to `.env` and set `DATABASE_URL` to connect PostgreSQL. Set `FRONTEND_ORIGIN` to the frontend's origin when hosting the API separately.

## Deploy to Render

Create a new Blueprint from `https://github.com/Sahil17102/rightweigh`. Render reads `render.yaml` and creates the static website, API service, and PostgreSQL database. All resources use the free plan; Render's free Postgres database expires 30 days after creation unless upgraded.
