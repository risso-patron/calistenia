# Mi Dojo · Auditoría del entrenamiento móvil

Revisión del 20 de diciembre de 2026 sobre `9bc5482`, tras el PR #23. Se revisaron la interfaz, los eventos, la medición del tiempo y el paso de una serie a la siguiente.

## Hallazgos y cambios

| Situación | Comportamiento anterior | Corrección |
|---|---|---|
| Saltar durante una pausa | La siguiente cuenta atrás quedaba detenida. | El nuevo paso recibe un reloj independiente. |
| Paré aquí durante una plancha pausada | El tiempo detenido podía sumarse al esfuerzo registrado. | Se calcula con el tiempo restante congelado. |
| Descanso pausado | Añadir 15 segundos no actualizaba la pantalla al instante. | Se actualiza el valor sin reanudar la cuenta. |
| Cambiar sonido al anotar una serie | El formulario se reconstruía y reemplazaba el número escrito. | Solo se actualiza el botón. |
| Guardar tras una pausa o cancelar la salida | La duración incluía las pausas y el tiempo del diálogo. | Se descuentan las pausas explícitas. Se conservan los descansos programados y el redondeo a minutos. |
| Pantalla horizontal corta | El reloj podía quedar fuera del área visible. | El tiempo acompaña a los controles superiores. En horizontal se distribuyen figura y texto en dos columnas. |
| Pantalla en reposo o segundo plano | Podían seguir redibujándose las figuras de Hoy detrás de la rutina. El bloqueo de pantalla podía perderse al volver. | Se excluye la vista de fondo y se vuelve a solicitar mantener la pantalla encendida cuando el navegador lo permite. |

## Verificación

- `node --test tests/characterization.test.cjs` prueba la lógica con tiempos determinados, incluidas las pausas anidadas.
- `tests/audio.py` en el trabajo audio de GitHub Actions ejecuta Chrome con un perfil temporal. Incluye tamaños desde 320 × 568 hasta 1280 × 800, controles en horizontal y vertical, registro de repeticiones, salida, movilidad y tres rondas del día B. Se adelantan pasos mediante los controles de la app.
- [Medición inicial del PR #23](https://github.com/risso-patron/calistenia/actions/runs/50691540318/job/156419733628) con Lighthouse móvil 12.8.2 sobre la portada local. Rendimiento 85/100, accesibilidad 95/100, buenas prácticas 96/100 y SEO 91/100. FCP 3,03 s y LCP 3,45 s. Se retiró la hoja de fuentes externa de la ruta de bloqueo inicial. El trabajo baseline del PR registra la nueva medición.

## Límites

Las mediciones son de laboratorio. Quedan por verificar en dispositivos físicos el teclado en pantalla, los recortes de pantalla, el modo de ahorro de energía y el retorno después de bloquear el teléfono. El navegador puede denegar el bloqueo de pantalla. Una recarga completa durante la sesión sigue sin garantizar la recuperación de una rutina sin guardar.
