# Fuerza 15 — Sprint 0 (2026-12-19)
## Línea base
- Fuerza 15: e16f0c530c8ecea835a90a2a8c07d8b38af4e6fa.
- Referencia guillermoscript/calistenia-app: cbfc4a39ba5fec143bd006e61ddfd6f1e4721994.
- ADR-0001 existente y aceptado: HTML estático, sin backend. Se mantiene vigente; Next.js/Supabase son propuestas condicionadas a validar uso y migración.
## Producto y requisitos
V1: conservar ciclo ABCD, tres rondas, variantes, temporizador, historial, meditación, exportación/importación y protección de muñecas. Prioridad inmediata: integridad, recuperación y seguridad. Después: catálogo estructurado, personalización, accesibilidad, offline y sincronización autenticada. IA y nutrición fuera del alcance inicial.
## Arquitectura propuesta
Motor puro independiente de UI y almacenamiento; adaptadores de persistencia y reloj; validación en límites. TypeScript estricto y Next.js/Supabase solo tras revisión del ADR. Modelo conceptual: perfil, ejercicios/variantes, programas/días, sesiones/series, eventos de progresión y meditación. Preservar registros originales e identificadores de importación; RLS por propietario si se adopta backend. No almacenar datos físicos en analítica.
## Auditoría propia (index.html)
- 361–362: errores de lectura/escritura silenciosos; validar estructura y mostrar fallo (P0).
- 383–388: niveles fraccionarios posibles (P0).
- 431–437: validación superficial y conjunto de IDs no actualizado durante importación (P0).
- 443 y 679–685: recuperación de sesión depende del host Claude; no persistencia autónoma del borrador (P1).
- 511–526: progresión basada en todas las series y sesión previa del mismo nivel; dolor de muñeca bloquea o reduce nivel, pero evaluación tardía (P0). Revisar con profesional; no recomendar entrenar con dolor.
- 391–392: racha combinada meditación/entrenamiento, conservar hasta decidir separación.
- 526, 623, 645: IDs basados en milisegundos; riesgo de colisión.
## Formato histórico v1
Clave localStorage f15-recs: array JSON. Exportación {app:"fuerza15",v:1,recs:[...]}; importación admite también array. Campos comunes id (s/m/a + dígitos), kind, ts (ms), date (fecha local). train: day A/B/C/D, mins, ex [{tr,lv,sets}], pain, levels. med: type, mins. adj: levels. f15-sound es preferencia separada. No asumir que exportación incluye multimedia IndexedDB. Migración futura debe validar, deduplicar, conservar datos originales y probar ida/vuelta con datos sintéticos.
## Backlog y puertas
Sprint 0: pruebas de caracterización y auditoría; pendientes ejecución en navegador, rendimiento, revisión exhaustiva externa y licencias de recursos. Sprint 1: persistencia, importación idempotente, validación y errores. Sprint 2: extraer motor con paridad. Sprint 3: TypeScript. Después revisar ADR y decidir migración. Criterio de salida: pruebas reproducibles, evidencia, revisión de PR y autorización independiente de merge.
