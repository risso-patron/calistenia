# Sprint 4 · Rest timer con countdown visual

**Branch:** `sprint/04-rest-timer`  
**Base:** `9f9066a` (T4 completo, Sprint 3 cierre)  
**Decisions approved:** Rest timer 15-45 seg default + countdown visual

---

## Specs

**S1.** Display rest countdown cuando paso es `{k:'rest'}`:
- Mostrar segundos restantes: "Descanso · 0:45"
- Countdown visual (ej: barra que se depleta, o números grandes)
- Cambiar a siguiente paso automático cuando llegue a 0

**S2.** Rest times actuales (ya en buildSteps):
- Prep inicial: 15 seg "Prepárate"
- Cambio de lado: 8 seg "Cambia de lado"
- Entre ejercicios: 45 seg "Descanso entre rondas" O plan.rest (default 30 seg)
- Entre ejercicios dentro ronda: plan.rest (default 30 seg)

Mapeo actual:
```
buildSteps() genera steps con {k:'rest', secs: N, lab: 'texto'}
Cada step se renderiza pero NO hay countdown visual
```

**S3.** Countdown mechanic:
- JavaScript: setInterval/requestAnimationFrame cada 100ms
- Mostrar segundos: Math.ceil(timeLeft / 1000)
- Al llegar a 0: audio/haptic optional + auto-next step
- Cancelable: botón "Continuar" si quiere terminar antes

**S4.** Customización (future):
- Modal settings: "Cambiar tiempos de descanso"
- Ajustar por día o globalmente
- Guardar prefs en `sessionOptions` o `preparation`

**S5.** Offline/PWA:
- Countdown funciona con sw.js v5 cache
- No requiere sync ni backend

---

## Tasks

**T1** | S1–S3 | inline | pending | Render rest countdown: agregar `<div class="rest-timer">` cuando step.k==='rest', setInterval countdown, auto-advance al 0

**T2** | S4 | inline | pending | Settings rest times: modal para ajustar timers globalmente, guardar en localStorage

**T3** | S3 | inline | pending | Optional audio + haptic: sonido al terminar descanso, vibración en mobile

**T4** | S2 | tests | pending | Test rest flow: verificar progression steps, timing correcto, auto-advance

---

## Implementation anchors

### Current rest flow (index.html)

- **buildSteps()** line 3146: genera array de steps, incluye `{k:'rest', secs: N}`
- **run()** function (renderer sesión): renderiza steps progresivamente
- **step display** (line ~3500+): muestra exercise o rest, botón "done"

### Where to integrate

```
renderStep(step):
  if (step.k === 'rest') {
    // NEW: renderRestCountdown(step)
    return `<div class="rest-timer" data-secs="${step.secs}">
              ${step.lab} · <span class="countdown">0:${step.secs}</span>
            </div>`
  }
  // existing logic for 'set', 'end', 'mob'
```

### Storage

- Prefs: `sessionOptions.restTimes = {prep: 15, sideTrans: 8, between: 45}`
- Persist: localStorage `mi-dojo-session-prefs`

---

## Decisiones pendientes (usuario)

1. **Rest time default:** ¿Mantener actuales (15/8/45) o cambiar?
2. **Countdown visual:** ¿Barra de depleción, números grandes, o ambos?
3. **Audio + haptic:** ¿Incluir en T1 o T3 (future)?
4. **Customizable día 1:** ¿T1 inline o T2 (future feature)?

---

## Rough estimates

- **T1 (countdown render + auto-advance):** ~30 min
- **T2 (settings modal):** ~20 min
- **T3 (audio + haptic):** ~15 min
- **T4 (tests):** ~25 min

**Total:** ~90 min (si hacemos T1-T4; ~50 min si T1 solo para MVP)

---

## Log

**L1.** Usuario observó: "15 segundos entre ejercicios es poco para descanso real, pero suficiente para transición."  
Investigación gym.guille.tech: Calistenia App tiene rest timer automático con countdown visual.  
Decisión: Agregar countdown UI a rest steps existentes.

**L2.** Spec escrita. Awaiting usuario decisions (L1 items).
