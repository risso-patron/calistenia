# Sprint 8 · UI/UX Polish

**Branch:** `sprint/08-ui-ux-polish`  
**Base:** Sprint 7 completo (commit 5044e03)  
**Time budget:** 23 min (sprints cortos)
**Scope:** Visual refinement + accessibility + performance

---

## Specs

**S1.** Tab "Perfil" mejoras visuales:
- Expandir/contraer secciones (Programa, Nutrición, Tracker)
- Badge contador (programa, sesiones, nutrición estado)
- Hover effects en botones
- Responsive mobile (inputs full-width en móvil)

**S2.** Perfil summary consolidado:
- Tarjeta única con: Programa | Semana | Estado | Nutrición | Última sesión
- Color coding por estado (aprender/descarga/progresar)
- Icono programa (A/B/C/D/E)

**S3.** Meal tracker visual:
- Barra circular de proteína (% visual como en rest timer)
- Color verde si >=80%, amarillo si 60-80%, rojo si <60%
- Indicador "Falta X gramos" en rojo

**S4.** Recovery nudges UI:
- Badge toast mejorado (icono + color)
- Persist notificación en Perfil tab (badge "1 recovery nudge pending")
- Botón dismiss

**S5.** Performance:
- Lazy load renderNutritionPanel (solo si abre tab Perfil)
- Cache userProfile en memoria (no releer localStorage cada vez)

---

## Tasks (5 min cada)

**T1** | S1–S2 | 5 min | Tab Perfil: agregar expand/collapse + badges + color coding

**T2** | S3 | 5 min | Meal tracker: barra circular proteína (like rest timer countdown)

**T3** | S4 | 5 min | Recovery nudges: badge toast mejorado + dismiss

**T4** | S5 | 3 min | Performance: lazy load + cache (si tiempo)

**T5** | General | 5 min | Respons mobile + dark mode (si tiempo)

---

## Implementation (quick)

### T1: Expandir secciones Perfil
```javascript
// En renderNutritionPanel():
// Agregar <details><summary>Tu pauta nutricional</summary>...</details>
// Badge: programa + semana + nutrición status
```

### T2: Barra circular proteína
```javascript
// Reutilizar renderCountdownCircle() pero con:
// - Radianes según % proteína (0-360)
// - Color: verde (>=80%), amarillo (60-80%), rojo (<60%)
// - Texto: "X / Y gramos"
```

### T3: Toast mejorado
```javascript
// toast() -> toastAlert(text, icon, priority)
// Badge en Perfil tab si nudge pendiente
```

---

## Priority (time-limited)

🔴 **MUST** (10 min):
- T1: Expandir secciones Perfil
- T2: Barra circular proteína

🟡 **SHOULD** (8 min):
- T3: Toast mejorado
- Responsive mobile

🟢 **NICE** (5 min):
- T4: Performance cache
- Dark mode

---

## Done in time?

If <5 min remaining → Sprint 8 done.
If 5-15 min → T1 + T2 done.
If 15+ min → T1 + T2 + T3 done.

