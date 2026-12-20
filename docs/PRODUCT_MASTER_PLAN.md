# Fuerza 15 — Plan maestro de producto
Fecha: 2026-12-19. Decisiones aprobadas por el propietario en conversación. Este documento define la visión y alcance; no autoriza por sí mismo cambios de producción ni sustituye ADR-0001.

## Registro de decisiones
| ID | Elección | Decisión |
|---|---|---|
| 01 | D | Uso personal, validación, lanzamiento público y comercialización progresiva. |
| 02 | D | Principiantes adultos, especialmente mayores de 40 y personas con limitaciones físicas. |
| 03 | D | Motor determinista personalizado por capacidad, edad, objetivos, equipo, tiempo, restricciones e historial; IA posterior. |
| 04 | D | Bienestar integral: fuerza, movilidad, flexibilidad, respiración, meditación, recuperación, hábitos y nutrición futura. |
| 05 | D | Casa, exterior, gimnasio, hoteles y viajes; con o sin equipo. Inicio en casa. |
| 06 | D | Sesiones de 5, 15, 30, 45 y 60 minutos; 15 como identidad principal. |
| 07 | D | Guía visual y sonora, temporizadores, descansos, postura educativa, respiración, motivación, pausa y alternativas seguras. |
| 08 | D | Historial, fuerza, resistencia, movilidad, objetivos, informes; peso, medidas, fotos privadas, sueño, ánimo, energía y molestias opcionales. |
| 09 | D+B | Recordatorios configurables, metas pequeñas, puntos, medallas, recompensas virtuales, desafíos personales, recuperación del hábito y modo concentración; sin penalizar descanso. |
| 10 | B+D | Coach IA que analiza progreso y recomienda rutinas; texto, voz, personalidad, memoria consentida, acompañamiento e informes en fases posteriores. |
| 11 | D | Freemium: entrenamiento básico, biblioteca, temporizador, historial y meditación básica gratuitos; IA, programas avanzados, informes y voz avanzada premium. Seguridad siempre gratuita; sin publicidad invasiva. |
| 12 | D | PWA primero, offline y sincronización posterior; Android/iOS, relojes, Apple Health, Health Connect y TV en fases futuras. |
| 13 | D | Minimalismo deportivo y bienestar, claro/oscuro, botones grandes, texto ajustable, animaciones opcionales, concentración y acceso rápido. |
| 14 | D | Evaluación inicial breve y progresiva: edad, altura/peso opcionales, actividad, objetivos, limitaciones, equipo, tiempo, preferencias, energía, descanso y evaluación funcional solo cuando sea seguro. |
| 15 | D | Pausa ante dolor, alternativas solo cuando procedan, control de intensidad, prevención de progresión prematura, descanso, interrupción ante señales de alarma y derivación profesional; reglas offline independientes de IA. |
| 16 | D | Biblioteca híbrida: ejercicios existentes, recursos con licencia verificada y originales; músculos, niveles, variantes, equipo, instrucciones, errores, precauciones y demostraciones. |
| 17 | D | GitHub, Next.js/TS, Supabase y Vercel como evolución propuesta; servicios gratuitos cuando basten, costos controlados, portabilidad y aprobación previa de gastos. |
| 18 | D | Uso sin cuenta, registro opcional para sincronizar, minimización, consentimiento, privacidad de fotos, exportación/eliminación, control de datos compartidos con IA y no venta de datos personales. |
| 19 | D | MVP incremental: evaluación, motor, biblioteca, sesiones guiadas, seguridad, historial, meditación, concentración, almacenamiento local/exportación y PWA. |
| 20 | D modificado | Luis es Product Owner; ChatGPT dirige y ejecuta desarrollo dentro de accesos disponibles. Gentle Shell no es obligatorio. Un objetivo, sprint y prioridad a la vez. |

## Entregas y prioridades
- Sprint 0: cerrar auditoría, caracterización, licencias y línea base; preservar aplicación existente. PR #1 en borrador.
- Sprint 1: integridad de datos, validación de importación, deduplicación, persistencia verificable y protección de historial.
- Sprint 2: extraer motor de entrenamiento y seguridad, pruebas deterministas y revisión profesional de reglas.
- MVP: implementar alcance de decisión 19 en entregas pequeñas; acceso sin cuenta y datos locales. Evaluar las cinco duraciones, comenzando por 15 minutos; no publicar rutinas no validadas.
- Después del MVP: sincronización opcional, gamificación avanzada, seguimiento ampliado, coach IA y freemium.
- Largo plazo: apps nativas, wearables, integraciones de salud, nutrición y TV.

## Resolución de diferencias con Foundation
La cuenta no es requisito del MVP; sincronización y autenticación quedan para una entrega posterior. La visión de cinco duraciones sustituye la propuesta inicial de tres. La arquitectura Next.js/Supabase sigue siendo una evolución propuesta, condicionada a validación de uso y revisión del ADR-0001 vigente. La voz básica de guía y la voz avanzada del coach son capacidades distintas; su implementación concreta queda por definir.

## Criterios de aceptación y puertas de salida
- Entrenar sin cuenta y sin conexión para contenido disponible; conservar y exportar historial; importación validada e idempotente.
- Pausar ante dolor y no progresar automáticamente cuando existan restricciones; revisión por profesional cualificado antes de lanzamiento público.
- Navegación accesible, modo concentración, controles de pausa y reanudación, pruebas de teclado y contraste; objetivo WCAG 2.2 AA.
- Pruebas de motor, persistencia, regresión y navegador; línea base de rendimiento pendiente de medición.
- No incorporar código, datos o medios externos sin verificar licencia específica y atribución.
- Antes de nube/IA: consentimiento, aislamiento de datos, eliminación/exportación, seguridad, revisión legal y costos.
- Antes de comercializar: validar utilidad, seguridad, accesibilidad y sostenibilidad. Precios, marca visual y proveedores de voz quedan pendientes.

## Gobernanza
Luis aprueba alcance estratégico, gastos, merge, migraciones y producción. ChatGPT prepara código, documentación, pruebas y PR según acceso real; comunica bloqueos y no afirma ejecución no comprobada. No se autorizan merge a main, migraciones Supabase, despliegues de producción ni servicios de pago en Sprint 0. Las decisiones de secuencia y criterios anteriores son planificación técnica, no autorización adicional.
