# ADR-0001: App estática de un solo archivo, sin backend

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

La app nació como artifact de claude.ai, con sincronización a la base de datos del artifact. El plan de pago del autor termina y no está garantizado que el artifact siga disponible o editable. Se necesita un hogar gratuito y bajo control propio.

## Decisión

Mantener un único `index.html` sin dependencias ni paso de build, desplegado como sitio estático (Vercel o GitHub Pages). La persistencia es local (localStorage + IndexedDB). La integración con `window.claude` se conserva como mejora opcional y se desactiva sola cuando no existe.

## Alternativas

| Opción | Ventajas | Desventajas |
|---|---|---|
| **Estático (elegida)** | Coste 0, despliegue inmediato, cero mantenimiento | Datos atados a un navegador; sin multi-dispositivo |
| Next.js + Supabase | Auth, sync, base para SaaS | Más tiempo y complejidad; prematuro antes de validar el uso |

## Consecuencias

- Los datos pueden perderse si se borra el navegador → se añade exportar/importar como copia de seguridad.
- Cuando la app esté validada con uso real, migrar a Next.js + Supabase reutilizando el modelo de registros append-only (mapea 1:1 a una tabla `records` con RLS por `user_id`).
