# Sprint 6 · Programas Estructurados A-E

**Branch:** `sprint/06-programas-estructurados`  
**Base:** Esperar Sprint 5 completo (commit 339c079)  
**Decisions approved:** 5 programas A-E con sesiones, variantes por semana, progresión automática

---

## Specs

**S1.** Programas A-E como blueprints estructurados:
- Programa A (Inicio): 3 días/semana, 2 sesiones (sentadilla silla, puente, flexión pared, press, remo, jalón, dead bug, plancha)
- Programa B (Fuerza): 4 días/semana, 2 sesiones (sentadilla banda, zancada, flexión, press, remo, jalón, plancha, plancha lateral)
- Programa C (Habilidades): 4 días/semana, 2 sesiones (sentadilla 1 pierna, zancada búlgara, flexión, pike push-up, remo pausa, jalón, hollow, plancha lateral)
- Programa D (Activo 60+): 3 días/semana, 2 sesiones (sentadilla silla, elevación talones, flexión pared, press pecho, remo sentado, jalón, equilibrio 1 pierna, marcha apoyo)
- Programa E (Bajo impacto): 3 días/semana, 2 sesiones (sentadilla silla, puente, flexión pared, press pecho, remo sentado, jalón, marcha, plancha inclinada)

**S2.** Progresión 12 semanas:
- S1-3: 2 vueltas (aprender técnica, parte baja reps)
- S4: 2 vueltas (descarga, esfuerzo suave)
- S5-7: 3 vueltas (construir, sube reps)
- S8: 2 vueltas (descarga, recuperar)
- S9-11: 3 vueltas (progresar, variante difícil o banda fuerte)
- S12: 2 vueltas (evaluar, repite test inicial)

**S3.** Progresión automática:
- Detectar cuando usuario hace "todas vueltas al tope de reps" en 2 sesiones seguidas
- Avisar: "Subes de nivel. La próxima semana variante más difícil"
- Cambiar ejercicio a versión más compleja (ejemplo: flexión pared → flexión inclinada → flexión suelo)

**S4.** Integración con misiones:
- Movimiento = cualquier sesión completada (independiente del programa)
- Weekly = 4 días únicos en semana ISO (lunes-domingo)
- Respetar userProfile.program para mostrar rutina correcta

**S5.** Offline / PWA:
- Programas guardan en localStorage como `mi-dojo-programs-v1`
- Variantes y progresión funcionan sin sync
- Detecta programa desde userProfile.program

---

## Tasks

**T1** | S1–S2 | inline | pending | Programas como data structure: Crear blueprint Programs[A/B/C/D/E] con sesiones, ejercicios, rangos reps, variantes por semana. Estructura: `{program, daysPerWeek, sessions: [{id, blocks: [{exercise, reps, variant}]}], progressionTable: [{week, rounds, focus}]}`

**T2** | S3 | inline | pending | Progresión automática: Detectar "tope de reps" en 2 sesiones seguidas. Trigger variante más difícil. Event handler para confirmar subida nivel. Avisar en UI.

**T3** | S2–S4 | inline | pending | Descarga + evaluación: S4 descarga (menos intensidad). S8 descarga. S12 evaluar (repite test, compara). Integrar en buildSteps() para mostrar variante correcta por semana.

**T4** | S4 | inline | pending | Integración misiones: Movimiento = sesión cualquiera. Weekly = 4 días ISO. Respetar userProfile.program. Mostrar programa correcto en Rutina tab.

---

## Implementation anchors

### UI Structure

- Current: DAYS[A/B/C/D] hardcoded
- **New:** Programs[A/B/C/D/E] data + buildSteps() usa userProfile.program
- Rutina tab: muestra circuito según programa + semana + variante

### Storage

- Key: `mi-dojo-programs-v1`
- Structure:
```javascript
Programs = {
  A: {
    id: 'A',
    name: 'Inicio',
    daysPerWeek: 3,
    sessions: [
      { id: 'session1', blocks: [
        {exercise: 'sentadilla-silla', reps: '8-12', variant: 'base'},
        {exercise: 'flexion-pared', reps: '8-12', variant: 'base'},
        ...
      ]},
      { id: 'session2', blocks: [...]}
    ],
    progressionTable: [
      {week: '1-3', rounds: 2, focus: 'aprender', variant: 'base'},
      {week: '4', rounds: 2, focus: 'descarga', variant: 'base'},
      ...
    ]
  },
  B: {...},
  C: {...},
  D: {...},
  E: {...}
}
```

### Logic

- **buildSteps():** 
  - Leer userProfile.program
  - Leer weeks_training (sesiones completadas / 3)
  - Buscar Programs[program].progressionTable[week].variant
  - Renderizar ejercicios con variante correcta
- **Progresión:**
  - Tracking: `userProfile.lastTopRepsDate` (fecha última sesión al tope)
  - Si hoy es sesión 2 consecutiva al tope → Avisar + registrar level_up
  - Próxima semana: variant = "hard"

---

## Rough estimates

- **T1 (blueprints Programs):** ~40 min
- **T2 (progresión automática):** ~30 min
- **T3 (descarga + S12):** ~20 min
- **T4 (integración misiones):** ~15 min

**Total:** ~105 min

---

## Log

**L1.** Sprint 5 completado (commit 339c079). Test questionnaire + clasificación A-E OK.

**L2.** Spec escrita. Ready para T1-T4 inline implementation.

---

## Próximas decisiones (usuario)

1. **Variantes ejercicios:** ¿Hardcoded en Programs o input usuario?
2. **Progresión:** ¿Auto-confirmar subida nivel o pedir confirmación?
3. **Descarga S4/S8:** ¿Mismo circuito menos reps o ejercicio diferente?
4. **Importancia semanal:** ¿Bloquear si no hace 3+ sesiones/semana?
