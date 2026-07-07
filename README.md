# SEIN SaaS — Fase 1 (Fundación)

Sistema operativo interno de **SEIN: Seguridad e Innovación**. Este repo contiene la fundación de la Fase 1 con el núcleo de negocio **implementado y probado** (33/33 tests).

## Qué está listo y verificado

| Módulo | Archivo | Estado |
|---|---|---|
| Catálogo: loader + validador | `src/modules/catalog/loader.ts` | ✅ 154 productos, 13 archivos, SKUs únicos, 0 errores |
| Regla de precios D10 (55%) | `src/modules/catalog/pricing.ts` | ✅ Catálogo 100% consistente |
| Decodificador de modelos Dahua | `src/modules/catalog/model-decoder.ts` | ✅ Sufijos, series, WizColor |
| Árbol jerárquico de cableado D4 | `src/modules/cabling/tree.ts` | ✅ Sub-convergencias, validación de ciclos |
| Calculador: cable + canalización + HDD | `src/modules/cabling/calculator.ts` | ✅ Casos del plan §4.1 y Apéndice B exactos |
| Reglas del cotizador (A6, A7, A9) | `src/modules/quoting/rules.ts` | ✅ Sort por categoría, HDD por tier, TiOC |
| Validación TiOC ↔ DVR (crítica) | `validateDvrCompatibility()` | ✅ Bloquea DVR sin -I2/-I3 |
| Schema PostgreSQL + RLS | `supabase/migrations/0001_initial_schema.sql` | ✅ Listo para ejecutar |
| WhatsApp Meta Cloud API + guardia D6 | `src/modules/whatsapp/client.ts` | ✅ Rechaza mensajes con precios |
| PWA manifest + scaffolding Next.js | `src/app/`, `public/manifest.json` | ⬜ Base creada, UI pendiente |

## Setup

```bash
npm install
cp .env.local.example .env.local   # llenar valores
npm test                            # 33 pruebas del núcleo
npm run dev
```

### Supabase
1. Crear proyecto en supabase.com (free tier)
2. SQL Editor → pegar y ejecutar `supabase/migrations/0001_initial_schema.sql`
3. Authentication → habilitar Email/Password
4. Copiar URL y keys a `.env.local`
5. Crear el primer usuario owner en Auth y luego insertar su fila en `users` con `role='owner'`

### Vercel
Conectar el repo de GitHub → agregar las variables de entorno → deploy.

## Reglas inamovibles implementadas en código
- **D3**: catálogo solo en `catalog/*.json` — el loader los carga en runtime; archivos nuevos (cercas, videoporteros...) se detectan solos
- **D4**: árbol auto-referenciado con sub-convergencias (imposible en modelo plano)
- **D6**: `assertNoPrices()` bloquea cualquier WhatsApp con precios
- **D10**: `calculatePrice()` es el ÚNICO lugar con la fórmula `ceil(cost × 1.55)`
- **TiOC**: `validateDvrCompatibility()` bloquea la cotización si hay cámara `-PV` con DVR sin `-I2/-I3`

## Siguiente (orden de trabajo Fase 1 restante)
1. Auth UI + middleware de sesión Supabase
2. UI de captura del árbol de cableado (móvil, offline con IndexedDB + Service Worker)
3. Cotizador interactivo de 8 pasos (usa los módulos ya probados de `src/modules/`)
4. Vista comparativa 3 columnas + PDF
5. Lenguaje de venta vía Claude API (`claude-sonnet-4-6`, max 500 tokens)
