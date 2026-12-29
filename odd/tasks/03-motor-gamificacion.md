# Sprint 3: economy and optional cosmetics
Branch: sprint/03-motor-gamificacion. Delivery: reviewed local work-unit commits; no publishing.
Checks: Node tests with fictional fixtures; browser checks for later UI integration.

## Specs
S1. User selected "Generoso" and "Desafiante": approved docs/SPRINT_3_GAMIFICATION.md records movement OR mobility 15 once daily, meditation 8 after 3 accumulated minutes daily, weekly 25, special 75; prices 35/80/150/300.
S2. User: "me gustan tus recomendaciones. A, A, A + B, A y A". Narrative choices are documented in docs/MI_DOJO_RPG_NARRATIVE.md: recognition from Ren, Ren shopkeeper, cosmetic personality/celebrations, shop from Hoy, no total earning cap (daily limits remain).
S3. User: "aprobados los 2 sprint"; "ya tenemos cuota, inicia".
S4. Preserve existing XP, recovery and records. No retrospective coin payouts; activation forward only, as previously approved. Pure model first; integration/persistence/UI follow after checks. No real data or paid services.

## Tasks
T1 | S1,S3-S4 | worker (parallel independent pure-model unit) | done | RED 11 behavioral assertions after corrected stub; GREEN 11 model tests; full suite 112/112, parent rerun exit 0; native assess medium, reviewDue false. Local work-unit commit follows.
T2 | S1,S3-S4 | parent | pending | Integrate confirmed-save rewards, versioned persistence and backup recovery after model checks.
T3 | S1-S4 | parent | pending | Optional store/inventory, equip cosmetics and celebration effects with browser checks.
T4 | S1,S3-S4 | parent | pending | Missions and final regression/review.

## Log
L1. "aprobados los 2 sprint"
L2. "ya tenemos cuota, inicia"
L3. Resume: pure-model first slice avoids competing edits to app; no change to approved scope. Special reward triggers are deferred, not inferred as mandatory streaks. Week convention and import reconciliation must be resolved before integration; no automatic payout or production changes in T1.
L4. T1 verified: immutable pure model, daily caps and confirmed-source idempotency, activation and catalog purchases. No storage/UI/XP integration. Parent rerun node --test tests/*.test.cjs: 112 passed, 0 failed, exit 0. Risk: none for this isolated model slice. No shared existing helper changed. Slice boundary: T1 model/tests/docs (~400 authored lines); integration is a separate unit.
L5. T2 read-only integration mapping launched; implementation pending mapping. Historical task preserved below.

### Previous task record (superseded routing, retained evidence)
# odd/tasks/03-motor-gamificacion.md

**Sprint:** 3 · Motor de gamificación económica  
**Estado:** Especificación narrativa y económica lista, implementación pendiente (cuota de ChatGPT)  
**Branch:** `sprint/03-motor-gamificacion`  
**Commits:** 6d51c4b (spec completa)

---

## Especificación

Lee primero: 
- `docs/SPRINT_3_GAMIFICATION.md` (sección ## 1. Decisión económica aprobada)
- `docs/MI_DOJO_RPG_NARRATIVE.md` (sección ## 1. Visión narrativa)

---

## Tareas

**T1:** Implementar funciones puras de economía
- Función `uniqueId(recordId, activity, date)` → string determinista
- Función `addCoins(storage, recordId, activity, date, amount)` → {success, newBalance}
- Función `playerBalance(storage)` → number
- Función `coinsPaidToday(storage, activity, date)` → boolean
- Función `itemPrice(itemId)` → number
- Función `itemRarity(itemId)` → "común"|"poco-común"|"raro"|"épico"
- Función `buyItem(storage, itemId)` → {success, reason, newBalance}
- Almacenamiento bajo clave `f15-coins-v1` con schema v1

**T2:** Escribir tests TDD
- RED: 15 tests fallando (duplicado de recordId, cálculo diario, deducción)
- GREEN: implementar hasta pasar
- REFACTOR: limpiar funciones
- Regresión: 9 tests (respaldos, importación, compatibilidad)
- Archivo: `tests/coins-economy.test.cjs`

**T3:** Renderizar tienda en Hoy
- Botón "Tienda" en Hoy (accesible, no promocionado)
- Modal/sección con 3-4 objetos iniciales
- Diálogos de Sensei Ren por objeto
- Botón "Comprar" que deduce monedas y persiste

**T4:** Inventario y Vestuario
- Guardar objetos comprados en `f15-inventory-v1`
- Vestuario: equipar/cambiar objeto
- UI: mostrar objeto equipado en Kai o Aki

**T5:** Misiones básicas sin UI aún
- Contador diario de Fuerza (movimiento+movilidad)
- Contador diario de Calma (3+ min meditación)
- Contador semanal de Disciplina (4 días activos)
- Lógica almacenada, no renderizada
- Archivo: `tests/missions.test.cjs`

**T6:** Integración sin obligar
- Mostrar saldo de monedas en Hoy (pequeño número, dorado)
- Próxima misión (una línea descriptiva)
- Tienda accesible pero NO en portada
- NO contadores forzados
- NO celebraciones con presión de compra

---

## Commits grabados

```
6d51c4b docs: especificación de Sprint 3 · Motor de gamificación
```

Límite de slice (~400 líneas): este commit.
Próximo commit inicia implementación (T1).

---

## Notas

- Sprint 2 y Sprint 3 corren en paralelo
- Sprint 2 medición está en branch sprint/02-rendimiento-movil
- Cuando cuota ChatGPT se recupere:
  - T1-T2: worker implementa
  - T3-T6: continúa worker
- Decisiones económicas congeladas (aprobadas por usuario)
- Narrativa congelada (aprobada por usuario)
