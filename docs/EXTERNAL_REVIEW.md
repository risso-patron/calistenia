# Revisión externa — alcance parcial
Referencia: guillermoscript/calistenia-app @ cbfc4a39ba5fec143bd006e61ddfd6f1e4721994.
Se inspeccionaron directorios y extractos de archivos; no se ejecutaron dependencias ni pruebas externas.
| Ruta | Evidencia | Decisión |
|---|---|---|
| packages/core/lib/autoProgression.ts | lógica pura, unidades reps/seconds, dosis completa y resolver de variante | referencia prioritaria; conservar reglas de dolor propias |
| packages/core/lib/countdown.ts | reloj inyectado, instante final y señales separadas | adaptar concepto |
| packages/core/lib/injuryMatch.ts | coincidencia por palabras del nombre | no usar como garantía clínica; preferir metadatos revisados |
| packages/core/lib/offlineQueue.ts | depende de plataforma y PocketBase; ID de deduplicación | referencia, no copiar directamente |
| programs/principiante-fundamentos.json | fases, semanas, días, ejercicios, descarga | referencia de esquema; no importar rutina sin revisión |
| seeds/exercises/ | schema, categorías, media e ID map | candidato a auditoría de procedencia |
| package.json | pnpm workspace, validación de catálogo, pruebas | referencia de controles |
La ruta packages/core/src no existe en la revisión consultada; los módulos están en lib, hooks, data y types.
## Licencias
LICENSE.md declara MIT y copyright 2022-present Gani Georgiev (no atribuir automáticamente a Guillermo). Verificar cadena de derechos, avisos por archivo, dependencias y procedencia/licencias de datos, imágenes y vídeos antes de copiar. Ningún código ni recurso externo incorporado en este PR. No se certifica compatibilidad comercial.
