# Sprint 7 · Nutrición Integrada

**Branch:** `sprint/07-nutricion-integrada`  
**Base:** Sprint 6 completo (commit d17e01c)  
**Decisions approved:** Pauta nutricional + meal tracker simple + recovery nudges

---

## Specs

**S1.** Pauta nutricional dinámica por objetivo:
- Mostrar en Perfil tab después de test completado
- Plato base diagrama: 1/2 vegetales, 1/4 proteína, 1/4 carbohidrato
- Proteína orientativa: 1,4-2 g/kg si entrena; 1-1,2 g/kg si >60
- Tips específicos por objetivo (salud, deficit, bulk)
- Actualizar en tiempo real si usuario cambia objetivo

**S2.** Meal tracker simple (opcional):
- Log diario: breakfast, lunch, dinner + proteína grams
- Guardar en localStorage como `mi-dojo-meals-v1`
- Avisar si proteína < recomendada
- Integrar con training (si deficit + muchos entrenamientos → avisar aumentar)
- No require macros avanzados, solo proteína

**S3.** Recovery nudges:
- Post-entreno (después de recordPractice): "Merienda con proteína + carbs"
- Si falta sesión de recuperación (descanso): "Hidrataté + come algo"
- Alert si deficit pero pocas sesiones (indica sobre-entrenamiento)
- Integrar con misiones (opcional: "merienda post-entreno" como achievement)

**S4.** Offline / PWA:
- Pauta nutricional: guardada en userProfile
- Meal tracker: localStorage persistente
- Nudges: funcionan offline (toast local)

**S5.** Integration con Perfil tab:
- Nueva sección "Nutrición" (desplegar/contraer)
- Mostrar pauta actual + tips + tracker
- Botón "Cambiar objetivo nutricional" (vuelve a P4 questionnaire)

---

## Tasks

**T1** | S1–S5 | inline | pending | Pauta nutricional dinámica: renderNutritionPanel() muestra pauta + plato base diagrama + proteína orientativa. Integrado en Perfil tab. Actualiza si usuario cambia objetivo. Guardar en userProfile.

**T2** | S2 | inline | pending | Meal tracker simple: renderMealTracker() con inputs breakfast/lunch/dinner + proteína. saveMealEntry() localStorage mi-dojo-meals-v1. checkProteinIntake() avisa si < recomendada. Event handler para agregar/editar.

**T3** | S3 | inline | pending | Recovery nudges: postTrainNudge() avisa "proteína + carbs". recoveryDayNudge() si falta descanso. overtrainingAlert() si deficit + pocas sesiones. Integrar en recordPractice() + tick() (descansa).

**T4** | S2–S3 | inline | pending | Integration: Integrar T2 tracker en Perfil tab. Integrar T3 nudges en flujo sesión. Event handlers para guardar meals. Toast alerts para recovery.

---

## Implementation anchors

### UI Structure

- Perfil tab: agregar sección "Nutrición" (desplegar/contraer)
- Mostrar pauta actual (health/deficit/bulk)
- Tracker meals: inputs breakfast/lunch/dinner
- Buttons: "Cambiar objetivo", "Guardar meal"

### Storage

- userProfile.nutritionGoal: 'health|deficit|bulk' (ya existe)
- localStorage key: `mi-dojo-meals-v1`
- Structure:
```javascript
meals = {
  '2026-12-30': {
    breakfast: {date: '2026-12-30', protein: 25, notes: ''},
    lunch: {date: '2026-12-30', protein: 35, notes: ''},
    dinner: {date: '2026-12-30', protein: 40, notes: ''}
  }
}
```

### Logic

- **Proteína recomendada:**
  - Si entrena fuerza: 1,4-2 g/kg peso corporal
  - Si >60 años sano: 1-1,2 g/kg
  - Entrada en test: edad + peso (nuevo campo si falta)

- **Meal tracking:**
  - Cargar meals hoy
  - Calcular total proteína
  - Comparar vs recomendada
  - Avisar si < 80% recomendada

- **Nudges:**
  - Post-entreno: "Dentro de 2h, proteína + carbs"
  - Descanso: "Día de recuperación. Hidratate + come bien"
  - Sobre-entrenamiento: "Muchos entrenamientos + deficit. Come más"

---

## Rough estimates

- **T1 (pauta nutricional):** ~30 min
- **T2 (meal tracker):** ~25 min
- **T3 (recovery nudges):** ~20 min
- **T4 (integration):** ~15 min

**Total:** ~90 min

---

## Log

**L1.** Sprint 6 completado (commit d17e01c). Programas A-E estructurados OK.

**L2.** Spec escrita. Ready para T1-T4 inline implementation.

---

## Próximas decisiones (usuario)

1. **Peso corporal:** ¿Pedir en test o asumir default?
2. **Meal tracker:** ¿Obligatorio o opcional (desactivable)?
3. **Nudges intensidad:** ¿Toast, badge o notificación push?
4. **Merienda post-entreno:** ¿Reward achievement en misiones?
