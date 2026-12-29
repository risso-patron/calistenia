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
