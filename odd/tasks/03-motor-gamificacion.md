# Sprint 3: economy and optional cosmetics
Branch: sprint/03-motor-gamificacion. Delivery: reviewed local work-unit commits; no publishing.
Checks: Node tests with fictional fixtures; browser checks for later UI integration.

## Specs
S1. User selected "Generoso" and "Desafiante": approved docs/SPRINT_3_GAMIFICATION.md records movement OR mobility 15 once daily, meditation 8 after 3 accumulated minutes daily, weekly 25, special 75; prices 35/80/150/300.
S2. User: "me gustan tus recomendaciones. A, A, A + B, A y A". Narrative choices are documented in docs/MI_DOJO_RPG_NARRATIVE.md: recognition from Ren, Ren shopkeeper, cosmetic personality/celebrations, shop from Hoy, no total earning cap (daily limits remain).
S3. User: "aprobados los 2 sprint"; "ya tenemos cuota, inicia".
S4. Preserve existing XP, recovery and records. No retrospective coin payouts; activation forward only, as previously approved. Pure model first; integration/persistence/UI follow after checks. No real data or paid services.
S5. Additional approval: "Sí: restaurar con una sola pestaña" (`restore_single_active_tab`). Submitted form values: "coin_failure":"history_first", "backup_conflict":"preserve_conflict", "short_meditation":"recorded_only". Approved labels: "Guardar la sesión y avisar que las monedas quedaron sin guardar; su recuperación podría requerir intervención."; "No mezclar ni reemplazar automáticamente: conservar el saldo local y ofrecer conservar el respaldo para resolverlo aparte."; "Solo sesiones que la app registra, con segundos reales; conservar el criterio actual para descartar intentos breves."
S6. User selected "Rediseñar dónde se guardan las monedas" (`separate_coin_storage_design`): "Exigir que las monedas no ocupen la cuota de localStorage del historial. Requiere diseñar y autorizar una migración separada, con sus pruebas; la persistencia actual seguirá sin aprobarse." Earlier user selected "Dejarlo solo en diseño" (`design_only`): "No implementar ni migrar todavía. Conservar la propuesta y mantener pendiente la revisión de persistencia." That earlier implementation pause is superseded by S7; its evidence remains historical.
S7. User: "vamos con tu recomendacion." Authorizes the previously recommended local native IndexedDB migration with verified cleanup, persistence/recovery only and fictional data; no publishing. User separately selected "Sí, solicitar el abandono de la revisión anterior". Native abandonment of review-28297760adf68054 was committed, not an approval; replacement scope and checks are tracked in odd/tasks/03a-indexeddb-coins.md.

## Tasks
T1 | S1,S3-S4 | worker (parallel independent pure-model unit) | done | RED 11 behavioral assertions after corrected stub; GREEN 11 model tests; full suite 112/112, parent rerun exit 0; native assess medium, reviewDue false. Local work-unit commit: bebb861.
T2 | S1,S3-S4,S5,S7 | parent | pending | Persistence closure now depends on the authorized T6 migration; no native approval.  Original implementation and bounded correction bf6831e passed independent verification. Native review review-37f04f8222b18aa4 rejected the remaining storeless-tab presence gap and is terminal escalated, not approved. Changed commit 36b473e passed bounded independent recheck (18 tests and four-mode Chrome). Review review-28297760adf68054 found raw-backup and shared-quota blockers and accepted a 200-line correction plan; it was later explicitly abandoned under S7, not approved. Both findings remain requirements for the replacement delivery. Risk: item 3 (shared history save/export/import helpers), item 4 (multi-tab economy updates). Local commit 5cdb6b1; native review selector for this unit: base bebb861, committedOnly true. Slice boundary: persistence/recovery/tests/docs together (~488 authored added lines); do not accumulate future store changes into this candidate.
T3 | S1-S4 | parent | pending | Optional store/inventory, equip cosmetics and celebration effects with browser checks.
T4 | S1,S3-S4 | parent | pending | Missions and final regression/review.
T5 | S6,S4-S5 | parent + read-only explorer | done | Read-only proposal presented in coin-storage-design diagram; native IndexedDB singleton, whole-envelope migration, async backups and verified cleanup. The initial design_only choice is historical and superseded by S7. Existing earned-ledger quota isolation remains unverified until safe legacy cleanup and checks are performed.
T6 | S4-S7 | parent | blocked | Follow odd/tasks/03a-indexeddb-coins.md. Backend commits437dbe9,f899c6c,b88b44d; correction83/160 lines, parent25 Chrome/132 Node GREEN. Native backend review review-3b3c78cb443c1b8a approved/acknowledged, authority burned. Independent correction recheck PARTIAL: completion log/receipt unavailable; earlier independent PASS applies only to437dbe9. Wait for repaired verification evidence and explicit new bounded-attempt authorization; no automatic retry or completed-unit claim. App integration and old raw-backup patch remain pending.

## Log
L17. Backend-only storage/migration code is local and not loaded by the app. Native review3b3c78cb443c1b8a approved/acknowledged b88b44d correction, but independent targeted recheck lost its completion evidence (ENOENT; unknown exit/count), so T6 remains incomplete/blocked. Parent25 Chrome/132 Node GREEN does not replace independent proof. Details/limits in odd/tasks/03a-indexeddb-coins.md. No automatic retry, new implementation, app migration or publication.
L16. User: "vamos con tu recomendacion." Then selected "Sí, solicitar el abandono de la revisión anterior". Local IndexedDB migration with verified cleanup is now authorized; no real-data operations or publishing. Native abandonment of review-28297760adf68054 committed with operator_disposition, followed by fresh inspect; prior blockers remain unresolved requirements, not approval. Work plan: odd/tasks/03a-indexeddb-coins.md. Existing raw-backup patch remains local and partial.
L15. User selected "Dejarlo solo en diseño" (`design_only`). Proposed native IndexedDB: one database/store/record, unchanged envelope plus exact legacy-source provenance, existing mutation/presence locks, transactional commit then independent re-read, preserve both on conflicts, async complete/manual recovery backups. Retained legacy bytes still occupy history quota; no cleanup without separate permission. Diagram coin-storage-design shows planned components, not implemented code. No migration/deletion/publication; review-28297760adf68054 remains unresolved correction_required with accepted 200-line plan. Prior raw-backup source/test patch remains local and partial (20 focused tests passed), not a completed quota correction. Resume only after human changes the design-only disposition and native authority is resolved via offered continuation.
L14. User selected "Rediseñar dónde se guardan las monedas" (`separate_coin_storage_design`). Reject weakening history-first to accept shared localStorage capacity competition. Design only; migration implementation and any deletion need separate authorization. Current review review-28297760adf68054 remains correction_required with accepted 200-line plan, not submitted/approved; do not invent authority disposition. Raw-ledger export one-line fix now passes 20 focused tests after both missing-module RED cases, but quota remains unresolved. Read-only design task my9egci7-i-7k50 active. Source changes stay local and partial; no publishing.
L13. Native fresh review review-28297760adf68054 found R1-001/R2-001/R3-001/R4-001: missing-module export loses existing ledger bytes; both missing modules reproduced RED. R3-002/R4-002 concern shared localStorage quota displacing history. Read-only exploration my9eai1q-h-egl9 must identify a safe fix/tradeoff without evicting stored coins/history. Accepted correction plan maximum 200 diff lines, no submission or approval. 36b473e is the separate 39-line storeless-presence work unit; its independent verification passed in isolated state, with prior failed native history retained. No publishing.
L12. Native validator rejected bf6831e: storeless tabs retain rewards but hold no presence lease. Original failed-write, activation-date and export criteria passed; no correction-caused regression found. Old lineage review-37f04f8222b18aa4 is terminal; never reuse its correction. New hypothesis: the existing missing-module startup path must itself hold the same lifetime shared presence lock. RED reproduced for both missing model and missing persistence, replacing economy bytes in the other tab. Preserve prior proof; recheck this class and direct neighbors only, then fresh review of changed bytes. Slice bf6831e: 174 diff lines, committed separately; no publishing.
L11. Bounded correction self-check: all three reported root causes observed RED, then 128/128 Node tests GREEN. Chrome job-20 passed actual meditation seconds, history-first/retry, reload, offline modules, two-tab conflict and single-tab unused restore. Jobs 18/19 failed in new test setup (private helper access, then desktop-hidden mobile tabs); corrected to actual UI and the existing mobile viewport. Independent verification of this correction and native targeted validation remain pending.
L10. User selected "Sí: restaurar con una sola pestaña" (`restore_single_active_tab`). Native review groups R1-001/R2-001/R3-001/R4-001, R1-002/R2-002/R3-002/R4-002 and R4-003 require preservation across tabs, a valid date boundary before writing, and recovery export with absent coin modules. Two date/module regressions observed RED; correction and independent recheck pending. Original 125-test/verification results remain historical, not proof of this changed candidate.
L1. "aprobados los 2 sprint"
L2. "ya tenemos cuota, inicia"
L3. Resume: pure-model first slice avoids competing edits to app; no change to approved scope. Special reward triggers are deferred, not inferred as mandatory streaks. Week convention and import reconciliation must be resolved before integration; no automatic payout or production changes in T1.
L4. T1 verified: immutable pure model, daily caps and confirmed-source idempotency, activation and catalog purchases. No storage/UI/XP integration. Parent rerun node --test tests/*.test.cjs: 112 passed, 0 failed, exit 0. Risk: none for this isolated model slice. No shared existing helper changed. Slice boundary: T1 model/tests/docs (~400 authored lines); integration is a separate unit.
L5. Integration mapping completed: guarded history save, stable pendingRecord, direct save retry, actual meditation seconds, optional backup extension and Web Locks for coin writes. No historical scans for awards.
L9. Independent bounded recheck my93q4es-d-8m24 resolved S5: original failing sequence passes with 15 local coins (not merged30); lock acquisition checks false-to-true and true-to-false intentions; actual Chrome preserves exact foreign recovery text, retries/reloads local-only and still permits empty economy restore. No residual findings within recheck. Parent suite 125/125; native review remains due, not approved. Human-only profile activation blocks review; no model configuration was written. Local T2 unit retained separately from T1; no push/PR/merge.
L8. Independent verifier found S5 blocker: backup restore ignored coinUnjournaled and could replace an empty persisted economy, then merge local memory reward into imported ledger (30 coins). Parent reproduced bytes-replacement RED and queued-lock-guard RED. Added hasUnjournaled predicate checked inside restore lock, wired current tab map; GREEN 125/125. Bounded independent recheck active my93q4es-d-8m24, no approval claimed. Native review configuration write was refused by tool as human-controlled; awaiting /gentle:profiles human activation. No alternate write attempted.
L7. T2 implementation evidence (not yet independently verified): adapter RED 7 failures after correcting missing-method stub; GREEN 7/7. App integration RED 4/4 assertions; GREEN full suite 123/123. Differential scratch comparison against bebb861 preserved addRec, recordPractice, saveLocal, exportData and legacy/invalid importData results/writes/messages. Chrome job-15 failed offline root-fragment navigation; fixed SW fragment normalization; job-16 passed actual-seconds, history-first/retry, reload and cached modules. Risk items 3 and 4 require independent verify plus due native review. Store/equipment remain pending.
L6. User submitted {"coin_failure":"history_first","backup_conflict":"preserve_conflict","short_meditation":"recorded_only"}. Implement history-first with explicit separate coin failure notice; never block existing history completion. Empty economy restoration allowed; conflicts preserve local and supplied backup. No sub-minute history criteria changes. Historical task preserved below.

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
