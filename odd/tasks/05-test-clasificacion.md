# Sprint 5 · Test de Evaluación e Clasificación

**Branch:** `sprint/05-test-clasificacion`  
**Base:** Esperar Sprint 4 tests PASS (env Playwright)  
**Decisions approved:** Test questionnaire → Programa A/B/C/D/E + objetivo nutricional

---

## Specs

**S1.** Questionnaire de seguridad (Paso 1):
- 6 preguntas médicas (corazón, diabetes, dolor pecho, lesión, embarazo, medicación)
- Si Sí en 1-5: bloquer con "consulta médico antes de entrenar"
- Si Sí en 6 (menor de 18): bloquer con "este test no es para ti"

**S2.** Clasificación por perfil (Paso 2):
- Pregunta: ¿Edad >60?
  - Sí → Programa D (salta a Paso 4)
- Pregunta: ¿Sobrepeso/articulaciones sensibles?
  - Sí → Programa E (salta a Paso 4)
- No en ambos → continúa a Paso 3

**S3.** Test de nivel (Paso 3):
- 5 preguntas de capacidad:
  - ¿Entrena 2+ veces/semana últimos 3 meses?
  - ¿10 sentadillas controladas?
  - ¿8 flexiones inclinadas?
  - ¿12 flexiones suelo + plancha 45s?
  - ¿Interés en habilidades (pike, sentadilla 1 pierna)?
- Mapeo resultado:
  - No en 10 u 11 → Programa A
  - Sí en 10 y 11, pero sin C → Programa B
  - Sí en 9, 10, 11, 12 y 13 → Programa C

**S4.** Objetivo nutricional (Paso 4):
- Pregunta: ¿Condición especial (diabetes, embarazo, TCA)?
  - Sí → "Acude a nutricionista" (bloquer)
  - No → 3 opciones:
    - Salud y energía → Plato base + horarios regulares
    - Perder grasa → Plato base; reduce carb/grasa sin extremos
    - Ganar músculo → Plato base + merienda proteína/carb
- Proteína orientativa: 1,4-2 g/kg si entrena; 1-1,2 g/kg si >60

**S5.** Record inicial + retesting:
- Guardar: fecha test, respuestas, programa asignado, objetivo nutricional
- Alertar en Semana 12: "Repite test, compara resultados"
- Comparativa: chair_lifts, pushups, plancha_secs (semana 1 vs 12)

**S6.** Offline / PWA:
- Test questionnaire funciona sin sync
- Guardas en localStorage como `mi-dojo-user-profile`
- Retesting prompt no requiere backend

---

## Tasks

**T1** | S1–S2 | inline | pending | Questionnaire UI: implementar Paso 1 (seguridad) + Paso 2 (perfil). Modal o form con 6 preguntas médicas, lógica bloquer, edad >60 → D, sobrepeso → E.

**T2** | S3 | inline | pending | Test de nivel: Paso 3 con 5 preguntas de capacidad. Mapeo a Programa A/B/C. Output: "Tu programa: X" + UI confirmación.

**T3** | S4 | inline | pending | Objetivo nutricional: Paso 4 con 3 opciones + pautas. Guardar objetivo en userProfile. Blockers para condiciones especiales.

**T4** | S5–S6 | inline | pending | Record + retesting: Guardar test inicial (fecha, respuestas, programa, objetivo). Avisar en Semana 12. Integrar con localStorage mi-dojo-user-profile.

---

## Implementation anchors

### UI Structure (Hoy view + new "Perfil" tab)

- Current tabs: routine, missions, stats, shop
- **New tab:** `data-today="perfil"` with #todayProfile
- Test questionnaire: 4 pasos (Paso 1 → 2 → 3 → 4)
- Flow:
  - Paso 1: Blocker si Sí en 1-5 o Sí en 6
  - Paso 2: Ruta A/B/C/D/E
  - Paso 3: (si no D ni E) test capacidad
  - Paso 4: Objetivo nutricional

### Storage

- Key: `mi-dojo-user-profile`
- Structure:
```javascript
{
  program: 'A|B|C|D|E',
  nutritionGoal: 'health|deficit|bulk',
  testDate: '2026-12-30',
  testResults: {
    week1: {
      chair_lifts_30s: 15,
      pushups_correct: 8,
      plancha_secs: 45
    },
    week12: null  // Populated on retesting
  },
  medicalClearing: true|false,
  age: number,
  responseRaw: {...}  // All 14 questions for reference
}
```

### Logic

- **Blocker 1 (Paso 1):** `if (medical_condition || minor) return blocked`
- **Blocker 2 (Paso 2):** `if (age > 60) return program_D; if (overweight) return program_E`
- **Mapping (Paso 3):**
  ```
  if (!q10 || !q11) return A
  else if (q10 && q11 && !(q9 && q12)) return B
  else if (q9 && q10 && q11 && q12 && q13) return C
  ```
- **Retesting (Semana 12):** `if (weeks_training >= 12 && userProfile.testDate) alert("Repite test")`

---

## Rough estimates

- **T1 (questionnaire UI):** ~25 min
- **T2 (test nivel + mapeo):** ~20 min
- **T3 (objetivo nutricional):** ~20 min
- **T4 (record + retesting):** ~25 min

**Total:** ~90 min

---

## Log

**L1.** User aprobó análisis de PDFs + roadmap Sprint 5-7.  
Decisión: Comenzar Sprint 5 después de Sprint 4 tests PASS.

**L2.** Spec escrita. Ready para T1-T4 inline implementation.

---

## Próximas decisiones (usuario)

1. **UI:** ¿Questionnaire como modal popup o como tab en Hoy?
2. **Retesting:** ¿Auto-popup en S12 o soft reminder en "Perfil" tab?
3. **Nutrición UI:** ¿Mostrar pautas en mismo modal o en nueva sección?
4. **Programa asignado:** ¿Guardar automáticamente o pedir confirmación?
