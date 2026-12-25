<div align="center">

# HomePlanner AI

**Interactive 2D floorplan editor, AI furniture layout optimizer, and ceiling panel calculator**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-0ea5e9?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript)
![Gemini API](https://img.shields.io/badge/Gemini_API-BYOK-f59e0b?style=flat-square&logo=google)
![License](https://img.shields.io/badge/License-AGPL--3.0-22c55e?style=flat-square)

<br/>

<a href="README.md"><img src="https://flagcdn.com/h20/us.png" alt="English" height="18" /> <img src="https://img.shields.io/badge/English-Active-0ea5e9?style=for-the-badge" alt="English" /></a>
&nbsp;&nbsp;
<a href="README.es.md"><img src="https://flagcdn.com/h20/es.png" alt="Español" height="18" /> <img src="https://img.shields.io/badge/Español-Leer_en_Español-1e293b?style=for-the-badge" alt="Español" /></a>

<br/><br/>

> **Working Prototype** — Built to solve a real household and neighborhood need: calculating exact ceiling panel counts (including waste margin) and testing room & furniture layouts before buying materials or renovating.

[Watch Demo Video (`demo-house-planner.mp4`)](./demo-house-planner.mp4)

</div>

---

## Key Features

- **Blueprint CAD 2D Editor (React Konva):** Draw, drag, rotate, edit, and measure rooms, doors, windows, and furniture at real scale (meters).
- **1-Click Demo Floorplans (85 m²):**
  - **Messy (`public/demo-apartment-85m2-messy.json`):** 6 rooms and 16 intentionally scrambled furniture items to test live AI reorganization (*before → after*).
  - **Organized (`public/demo-apartment-85m2.json`):** Clean layout ready for editing and ceiling panel estimation.
- **BYOK (Bring Your Own Key) + Live Model Discovery:** Paste your own `GEMINI_API_KEY` directly in the browser (`localStorage` only — never sent to a custom backend). Queries `GET /v1beta/models` live, recommends lightweight fast models (`★ gemini-3.5-flash-lite`), and displays estimated per-1M token pricing.
- **Structured Outputs + Deterministic Geometry Sanitizer (`sanitizeLayout`):**
  - Sends rooms, doors/windows, and furniture dimensions to Gemini using `responseSchema`.
  - A deterministic post-AI validator accounts for Konva's center-pivot rotation, clamps every item strictly inside its assigned room (`0.10 m` wall clearance), and resolves any remaining overlaps.
- **Multimodal Input & JSON Portability:** Upload a floorplan image/PDF for AI extraction, or import/export full layouts as JSON.
- **Real-Time Ceiling Panel Calculator:** Calculates total area, waste-adjusted area (`0%`–`20%`), panels needed, and room-by-room breakdown.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, React Konva, Lucide Icons
- **AI Layer:** `@google/generative-ai` (Structured Outputs via JSON Schema + live `/v1beta/models` catalog)
- **Optional Local VLM:** FastAPI microservice (`floorplan_service/`) with Docker setup

---

## Quick Start

```bash
npm install
cp .env.example .env   # Optional — you can also enter your API key directly in the UI
npm run dev
```

Open [http://localhost:3000](http://localhost:3000):

1. Click **Desordenado** under **Planos de Prueba (85 m²)**.
2. Enter your `GEMINI_API_KEY` (if `.env` is empty) and click **Cargar** to list available Gemini models with pricing.
3. Click **Optimizar Espacio** to watch Gemini reorganize all 6 rooms in ~3–6 seconds.
4. Open the **Techo** tab (or click the `~130 láminas` pill in the header) to inspect the ceiling panel breakdown.

---

## Environment Variables (`.env.example`)

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Optional on local server. If omitted, users can supply their own key in the browser (BYOK). |
| `GEMINI_MODEL` | Default model (recommended: `gemini-3.5-flash-lite`). |
| `LOCAL_VLM_API_URL` | Optional local FloorplanVLM endpoint (`http://localhost:8082`). |

---

## Notes & License

- This repository is a **functional prototype** built for practical exploration and portfolio demonstration.
- Token prices shown in the model selector are **approximate USD estimates**; check [Google AI Pricing](https://ai.google.dev/pricing) for current rates.
- Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](./LICENSE).
