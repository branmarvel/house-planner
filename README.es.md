<div align="center">

# HomePlanner AI

**Editor interactivo de planos 2D, distribuidor automático de muebles con IA y calculador de láminas de techo**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-0ea5e9?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript)
![Gemini API](https://img.shields.io/badge/Gemini_API-BYOK-f59e0b?style=flat-square&logo=google)
![License](https://img.shields.io/badge/License-AGPL--3.0-22c55e?style=flat-square)

<br/>

<a href="README.md"><img src="https://flagcdn.com/h20/us.png" alt="English" height="18" /> <img src="https://img.shields.io/badge/English-Read_in_English-1e293b?style=for-the-badge" alt="English" /></a>
&nbsp;&nbsp;
<a href="README.es.md"><img src="https://flagcdn.com/h20/es.png" alt="Español" height="18" /> <img src="https://img.shields.io/badge/Español-Activo-0ea5e9?style=for-the-badge" alt="Español" /></a>

<br/><br/>

> **Prototipo Funcional** — Nacido de una necesidad real en casa y con vecinos: calcular con exactitud cuántas láminas de techo (*anime* / cielo raso) se necesitaban (incluyendo desperdicio) y probar distribuciones de habitaciones y muebles antes de comprar o remodelar.

[Ver video demo (`demo-house-planner.mp4`)](./demo-house-planner.mp4)

</div>

---

## Características principales

- **Editor 2D estilo Blueprint CAD (React Konva):** dibuja, arrastra, rota, edita y mide habitaciones, puertas, ventanas y muebles a escala real en metros.
- **Planos de demostración en 1 clic (85 m²):**
  - **Desordenado (`public/demo-apartment-85m2-messy.json`):** 6 habitaciones y 16 muebles mezclados para comprobar la optimización con IA en vivo (*antes → después*).
  - **Armado (`public/demo-apartment-85m2.json`):** apartamento distribuido listo para editar y calcular techo.
- **Modo BYOK (Bring Your Own Key) + descubrimiento de modelos:** pega tu propia `GEMINI_API_KEY` en la interfaz (se guarda solo en `localStorage`, nunca en un servidor propio). Consulta `GET /v1beta/models` en vivo, recomienda modelos ligeros (`★ gemini-3.5-flash-lite`) y muestra tarifas orientativas por millón de tokens.
- **Structured Outputs + Saneamiento Geométrico (`sanitizeLayout`):**
  - Envía habitaciones, puertas/ventanas y dimensiones de muebles a Gemini con `responseSchema`.
  - Un validador determinista post-IA respeta el pivote de rotación desde el centro en Konva, acota cada mueble dentro de su habitación (`0.10 m` de margen) y elimina solapamientos.
- **Entrada multimodal y portabilidad JSON:** sube una imagen o PDF para extraer medidas, o importa/exporta planos en formato JSON.
- **Calculador de Techo en tiempo real:** calcula área total, área con desperdicio (`0%`–`20%`), láminas necesarias y desglose por habitación.

---

## Stack técnico

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, React Konva, Lucide Icons
- **IA:** `@google/generative-ai` (Structured Outputs con JSON Schema + catálogo en vivo vía `/v1beta/models`)
- **VLM Local (opcional):** microservicio FastAPI (`floorplan_service/`) con soporte Docker

---

## Inicio rápido

```bash
npm install
cp .env.example .env   # Opcional: también puedes poner tu API key directo en la UI
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000):

1. Pulsa **Desordenado** en **Planos de Prueba (85 m²)**.
2. Ingresa tu `GEMINI_API_KEY` (si `.env` está vacío) y pulsa **Cargar** para listar tus modelos disponibles con tarifas.
3. Pulsa **Optimizar Espacio** y observa cómo Gemini reorganiza las 6 habitaciones en ~3–6 segundos.
4. Abre la pestaña **Techo** (o pulsa la píldora `~130 láminas` en la barra superior) para ver el desglose por habitación.

---

## Variables de entorno (`.env.example`)

| Variable | Uso |
| --- | --- |
| `GEMINI_API_KEY` | Opcional en servidor local. Si se omite, el usuario puede ingresar su propia key en la UI (BYOK). |
| `GEMINI_MODEL` | Modelo por defecto (recomendado: `gemini-3.5-flash-lite`). |
| `LOCAL_VLM_API_URL` | Opcional: endpoint del microservicio local FloorplanVLM (`http://localhost:8082`). |

---

## Notas y Licencia

- Este repositorio es un **prototipo funcional** de uso práctico y demostración de portafolio.
- Las tarifas por millón de tokens mostradas en el selector son **estimaciones orientativas en USD**; consulta [Google AI Pricing](https://ai.google.dev/pricing) para precios vigentes.
- Licenciado bajo **GNU Affero General Public License v3.0 (AGPL-3.0)** — ver [LICENSE](./LICENSE).
