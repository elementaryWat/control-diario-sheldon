# Control Diario Sheldon 🐱

PWA mobile-first para el seguimiento clínico, nutricional y de medicación de Sheldon,
sincronizada en tiempo real entre dos celulares.

Stack: React + Vite + Tailwind CSS v4. Tres modos de datos:

| Modo | Dónde | Base de datos | Tiempo real |
|---|---|---|---|
| **Railway** (recomendado) | Railway | PostgreSQL de Railway | Servidor Node propio (eventos SSE) |
| Supabase | Vercel | Supabase (PostgreSQL) | Supabase Realtime |
| Local | cualquier lado | `localStorage` | entre pestañas del mismo navegador |

## Deploy en Railway (app + PostgreSQL)

1. En <https://railway.com> → **New Project → Deploy from GitHub repo** → elegí `control-diario-sheldon`.
2. En el mismo proyecto: **+ Create → Database → PostgreSQL**.
3. En el servicio de la app → **Variables → + New Variable → Add Reference** → `DATABASE_URL` del servicio Postgres
   (queda como `${{Postgres.DATABASE_URL}}`).
4. En **Settings → Networking → Generate Domain**. Ese es el enlace para compartir.
5. Railway usa `railway.json`: compila con `npm run build:railway` y arranca con `npm start`.
   El servidor crea la tabla `daily_logs` solo al arrancar (referencia en [`db/railway.sql`](db/railway.sql)).
   El health check es `/api/health` (responde `{"db":"postgres"}`).

No hace falta configurar nada más: el indicador debe decir **🟢 Sincronizado en vivo**.

> Usá **una sola réplica** del servicio: los eventos en vivo se reparten dentro del mismo proceso.

Probar el modo servidor en tu compu:

```bash
npm install
npm run build:railway && npm start            # http://localhost:3000, guarda en data/daily_logs.json
# o con Postgres: DATABASE_URL=postgres://... npm start
# desarrollo con recarga: `npm run server` en una terminal y `npm run dev:api` en otra
```

## Probar al instante (sin Supabase)

```bash
npm install
npm run dev
```

Abrí la URL que muestra la terminal (también funciona desde el celular en la misma red Wi-Fi).
Sin variables de entorno la app guarda todo en `localStorage` (indicador «Modo local»).

## Alternativa: Supabase + Vercel

1. Creá un proyecto gratis en <https://supabase.com>.
2. **SQL Editor → New query**: pegá el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecutalo.
   Crea la tabla `daily_logs` (`date` PK + `payload` JSONB), habilita RLS con acceso público para la anon key y activa Realtime.
3. **Project Settings → API**: copiá la *Project URL* y la *anon public key*.
4. Localmente: `cp .env.example .env.local` y completá:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   (Vite está configurado para leer variables `NEXT_PUBLIC_*`.)

## Deploy en Vercel

1. Subí esta carpeta a un repo de GitHub.
2. En Vercel: **Add New → Project →** importá el repo (detecta Vite automáticamente).
3. En **Environment Variables** agregá `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. **Deploy**. Compartí el enlace con tu novia y en cada celular: *Compartir → Agregar a pantalla de inicio* (iPhone) o *⋮ → Instalar app* (Android).

Alternativa por CLI: `npx vercel` y luego `npx vercel env add NEXT_PUBLIC_SUPABASE_URL` (y la anon key), y `npx vercel --prod`.

> ⚠️ Seguridad: en ambos modos, cualquiera con el enlace puede leer y escribir los datos. Es lo pedido (acceso por enlace); no guardes nada sensible.

## Cómo funciona

- **Día clínico:** cada fecha `YYYY-MM-DD` es una fila. El día cambia a las **04:00**, así la toma de 00:30 queda en el día correcto.
- **Día nuevo:** hereda del último día registrado el peso (con historial), el agua de dilución y el día de Azitromicina (+1 si el día anterior se dio la dosis).
- **Sincronización:** cada cambio se aplica al instante y se guarda (debounce 250 ms). Los otros celulares lo reciben en vivo (SSE del servidor en Railway, o Supabase Realtime). Si llega un cambio remoto mientras hay uno local sin enviar, se re-aplica el cambio local encima (no se pisan).
- **Offline:** siempre hay copia en `localStorage`; al volver la conexión se refresca.
- **Nutrición:** mezcla de 92 ml/día con W ml de agua (default 20) ⇒ `(92 − W)` g de Recovery puro × 1,25 kcal/g. Con 20 ml: 72 g = 90 kcal = 0,978 kcal/ml. Meta total = 90 + 3 × 7 (Nutri-Vet a las 12:30, 13:30 con la Azitromicina y 00:30) = **111 kcal**.
- **Respaldo (💾):** Exportar/Importar JSON. El import acepta los backups de esta app, volcados de `localStorage` con claves que contengan la fecha, o un día suelto.
- **📋 Parte WhatsApp:** copia al portapapeles un resumen clínico del día.
