# Integrated Disaster Preparedness & Response System

Rebuilt with a modern full-stack **Next.js (App Router, TypeScript, Tailwind CSS)** + **Prisma ORM (SQLite)** architecture, integrating live meteorological/seismic feeds, historical EM-DAT analytics, interactive Leaflet GIS maps, early warning risk predictions, resource logistics, and role-based user administration.

> The original PHP/XAMPP implementation is preserved on the `legacy-php` branch.

## Tech Stack

- **Framework**: Next.js 16 (App Router, TypeScript, React 19)
- **Styling & Icons**: Tailwind CSS v4 (Dark/Light themes), Lucide React
- **Database & ORM**: SQLite + Prisma ORM (`prisma/schema.prisma`)
- **Authentication**: `bcryptjs` password hashing + HTTP-only JWT sessions (`jose`) with `ADMIN` / `USER` RBAC
- **Charts & GIS**: Recharts + Leaflet (`usa_map.geo.json`, `countries.geo.json`)
- **Live Data Feeds**: Open-Meteo API (live weather & 5-day forecasts) and USGS Earthquake GeoJSON Feed (M4.5+ events)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```

3. **Initialize & seed the SQLite database**:
   ```bash
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Core Modules

- **Command Dashboard (`/`)**: Live Open-Meteo regional weather telemetry, emergency hotline quick-copy panel (`999`, `10941`, `333`, `16163`), USGS seismic feed, and active regional warnings.
- **Disaster Analytics (`/analytics`)**: Interactive Recharts trends across 15,407 historical disaster events joined with 1,515 population density records.
- **GIS Hazard Map (`/map`)**: Interactive Leaflet choropleth layers for US state predictions and global country projections.
- **Early Warning & Prediction Engine (`/warnings`)**: Evaluates hazard risk scores from live weather + regional vulnerability + historical exposure, surfaced alongside Decision Support System protocols.
- **Emergency Resources (`/resources`)**: Inventory tracking (`Available`, `Limited`, `Unavailable`) with Admin CRUD.
- **Community Forum & Channels (`/community`, `/channels`)**: Situation reporting forum and regional alert channels.
- **Admin Console (`/admin/users`)**: Role-protected user administration.

## License

MIT License — see [LICENSE](LICENSE).
