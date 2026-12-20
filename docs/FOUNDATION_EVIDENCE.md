# Foundation — Evidencias y cierre técnico
Fecha local (Panamá): 2026-12-20.

## Estado
PR #1 fusionado en main (76a31aa622525d604f75ea9e1a9784f72f4a77eb). Los dos commits posteriores de docs/foundation no quedaron incluidos en esa fusión; se recuperan mediante este PR complementario. No se modifica index.html.

## CI verificada
Commit 8c2a6eae605af6123a7130748b75a19d5ce93da4: runs 50547119534 y 50547123505 exitosos; 4 pruebas aprobadas, 1 TODO fallido (duplicados en una importación, actual 2, esperado 1), 0 fallos contabilizados.
Commit 3036105e111e9a31238bfb7637031204c46a5e92: [run 50567308653](https://github.com/risso-patron/calistenia/actions/runs/50567308653), jobs characterization 156030996363 y baseline 156030996683 exitosos.

## Línea base móvil
Lighthouse 12.8.2, servidor local efímero, job 156030996683:
- Rendimiento 93/100; accesibilidad 94/100; buenas prácticas 96/100; SEO 90/100.
- FCP 2604 ms, LCP 2604 ms, TBT 0 ms, CLS 0.000858, Speed Index 2604 ms.
Resultado de laboratorio, una ejecución; no es dato real de usuarios ni certificación de accesibilidad. No sustituye pruebas funcionales de navegador.

## Reutilización externa
Referencia guillermoscript/calistenia-app, commit cbfc4a39ba5fec143bd006e61ddfd6f1e4721994. LICENSE.md declara MIT con copyright Gani Georgiev, 2022-present. Auditoría parcial; no se ha confirmado procedencia ni licencia individual de medios, catálogo, programas o dependencias. Ningún recurso externo se importa. Antes de cualquier reutilización se exige inventario por archivo, licencia, titular, atribución y compatibilidad.

## Decisión de cierre
Foundation cerrada técnicamente en el alcance verificable: arquitectura vigente, requisitos, auditoría parcial, caracterización reproducible y línea base. Quedan explícitamente diferidas las pruebas funcionales de navegador y auditoría individual de recursos externos hasta seleccionar aquellos que se usarán. Sprint 1: integridad de datos, empezando por eliminar duplicados en una importación y convertir el TODO en prueba obligatoria. Cierre documental sujeto a revisión del PR complementario; ninguna fusión adicional, migración ni despliegue autorizados.
