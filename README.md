# HomePlanner AI (Prototipo)

Planificador interactivo de planos 2D, distribuidor automático de muebles con **Google Gemini** y calculador de láminas de techo (*anime* / cielo raso).

> **Origen del proyecto:** Nació como un prototipo funcional para resolver una necesidad real en casa y con vecinos: calcular con exactitud cuántas láminas de techo se necesitaban (incluyendo porcentaje de desperdicio) y probar distribuciones de habitaciones y muebles antes de comprar o remodelar.

---

## Características principales

- **Editor 2D interactivo (React Konva):** arrastra, rota, selecciona, edita y mide habitaciones, puertas, ventanas y muebles a escala real en metros.
- **Planos de demostración en 1 clic:**
  - **Desordenado** (`public/demo-apartment-85m2-messy.json`): apartamento de 85 m² con 16 muebles mezclados para comprobar la optimización con IA en vivo (*antes → después*).
  - **Armado** (`public/demo-apartment-85m2.json`): apartamento de 85 m² listo para editar y calcular techo.
- **Modo BYOK (Bring Your Own Key):** puedes pegar tu propia `GEMINI_API_KEY` directamente en la interfaz. Se guarda únicamente en tu navegador (`localStorage`) y consulta en vivo los modelos compatibles de Gemini con su **nivel recomendado** y **tarifa orientativa por millón de tokens**.
- **Optimización espacial con Structured Outputs + Saneamiento Geométrico (`sanitizeLayout`):**
  - Envía habitaciones, puertas/ventanas y dimensiones de muebles a Gemini (`gemini-3.5-flash-lite` recomendado por defecto, ~5–7 s).
  - Un validador determinista post-IA respeta el pivote de rotación desde el centro, acota cada mueble dentro de su habitación y elimina solapamientos.
- **Análisis multimodal (Imagen / PDF) + JSON externo:** sube un plano para extraer medidas o importa/exporta planos en formato JSON.
- **Calculador de Techo en tiempo real:** calcula área total, área con desperdicio (0%–20%), láminas necesarias y desglose por habitación.

---

## Stack técnico

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, React Konva, Lucide Icons
- **IA:** `@google/generative-ai` (Structured Outputs con `responseSchema`, descubrimiento dinámico de modelos vía `/v1beta/models`)

---

## Inicio rápido

```bash
npm install
cp .env.example .env   # Opcional: también puedes poner tu API key directo en la UI
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000):

1. Pulsa **Desordenado** en **Planos de Prueba (85 m²)**.
2. Ingresa tu `GEMINI_API_KEY` (si no configuraste `.env`) y pulsa **Cargar** para listar tus modelos disponibles con costo orientativo por 1M de tokens.
3. Pulsa **Optimizar Espacio** y observa cómo Gemini reorganiza las 6 habitaciones en ~5–7 segundos.
4. Cambia a la pestaña **Techo** (o pulsa la píldora `~130 láminas` en la barra superior) para ver el cálculo de láminas y el desglose por habitación.

---

## Variables de entorno (`.env.example`)

| Variable | Uso |
| --- | --- |
| `GEMINI_API_KEY` | Opcional en servidor local. Si se omite, el usuario puede ingresar su propia key en la UI (modo BYOK). |
| `GEMINI_MODEL` | Modelo por defecto (recomendado: `gemini-3.5-flash-lite`). |
| `LOCAL_VLM_API_URL` | Opcional: microservicio local de visión (`http://localhost:8082`). |

---

## Estado y notas

- Este repositorio es un **prototipo funcional** de portafolio/uso práctico.
- Las tarifas por millón de tokens mostradas en el selector son **estimaciones orientativas** en USD para ayudarte a elegir modelos ligeros; consulta siempre [Google AI Pricing](https://ai.google.dev/pricing) para precios vigentes.
