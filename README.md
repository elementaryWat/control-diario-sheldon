# Control Diario — Gatito Gris 🐱

PWA mobile-first para el seguimiento clínico, nutricional y de medicación del gatito gris,
sincronizada en tiempo real entre dos celulares con Supabase (o `localStorage` si no hay Supabase).

Stack: React + Vite + Tailwind CSS v4 + Supabase Realtime.

## Probar al instante (sin Supabase)

```bash
npm install
npm run dev
```

Abrí la URL que muestra la terminal (también funciona desde el celular en la misma red Wi-Fi).
Sin variables de entorno la app guarda todo en `localStorage` (indicador «Modo local»).

## Sincronización en vivo con Supabase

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

> ⚠️ Seguridad: cualquiera con el enlace y la anon key puede leer/escribir la tabla. Es lo pedido (acceso por enlace); no guardes nada sensible.

## Cómo funciona

- **Día clínico:** cada fecha `YYYY-MM-DD` es una fila. El día cambia a las **04:00**, así la toma de 00:30 queda en el día correcto.
- **Día nuevo:** hereda del último día registrado el peso (con historial), el agua de dilución y el día de Azitromicina (+1 si el día anterior se dio la dosis).
- **Sincronización:** cada cambio se aplica al instante y se guarda (debounce 250 ms). Los otros celulares lo reciben por Supabase Realtime. Si llega un cambio remoto mientras hay uno local sin enviar, se re-aplica el cambio local encima (no se pisan).
- **Offline:** siempre hay copia en `localStorage`; al volver la conexión se refresca.
- **Nutrición:** mezcla de 92 ml/día con W ml de agua (default 20) ⇒ `(92 − W)` g de Recovery puro × 1,25 kcal/g. Con 20 ml: 72 g = 90 kcal = 0,978 kcal/ml. Meta total = 90 + 2 × 7 (Nutri-Vet) = **104 kcal**.
- **Respaldo (💾):** Exportar/Importar JSON. El import acepta los backups de esta app, volcados de `localStorage` con claves que contengan la fecha, o un día suelto.
- **📋 Parte WhatsApp:** copia al portapapeles un resumen clínico del día.
