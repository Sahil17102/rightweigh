# Rightweigh

Rightweigh homepage built with React + Vite and an Express API. MongoDB is ready to connect through `MONGODB_URI` when a local or hosted MongoDB instance is available.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. The API health endpoint is http://localhost:5000/api/health.

## Pages

`/clubs`, `/classes`, `/timetable`, `/personal-training`, `/membership`, `/blog`, `/able`, `/visit-us`, and `/login` are available as separate pages. Journal stories and class details use nested paths.

Copy `.env.example` to `.env` and set `MONGODB_URI` to connect MongoDB.
