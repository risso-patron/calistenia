# Sprint 3 · Motor de gamificación económica

**Fecha:** 2026-12-29  
**Decisiones aprobadas:** Generoso en ganancias + Desafiante en precios  
**Narrativa:** Monedas como respeto de Sensei Ren; tienda del dojo curada por Ren  
**Estado:** Especificación de economía pura (sin UI aún)

---

## 0. Narrativa de Mi Dojo RPG

### El mundo
Mi Dojo es un espacio sagrado donde entrenas bajo la guía de Sensei Ren. No es un juego de ficción ajena: es **tu propio progreso reflejado en el mundo virtual**.

Cuando entrenas en casa, Ren ve tu disciplina. No mide dolor ni volumen: mide constancia.

### Las monedas: Respeto del Sensei
Sensei Ren te otorga **Dojo Coins** como reconocimiento de tu disciplina. No son dinero: son respeto acumulado.

- Cada día que vienes a entrenar, Ren te da 15 monedas: "Volviste. Eso importa."
- Cuando meditas, Ren ve que cuidas tu calma: 8 monedas: "La paciencia es poder."
- Al completar una semana, Ren te reconoce: 25 monedas: "Tu consistencia brilla."

### La tienda del Dojo
Sensei Ren cuida una tienda pequeña en la esquina del patio. Ahí guardas prendas, accesorios y objetos especiales que recolectaste en tu camino.

No es una tienda mercantilista. Es un espacio donde **tu respeto se convierte en belleza personal**.

- Vistes a Kai o Aki con lo que compraste
- Los personajes expresan tu estilo, no definen tu fuerza
- Cuando celebras una victoria, el objeto equipado brilla (aura, efecto visual)

### El flujo emocional
1. **Entrenas** → Ren anota tu constancia
2. **Ves monedas ganadas** → Reconocimiento visual
3. **Vas a Hoy** → Puedes ver la tienda del dojo
4. **Compras un objeto** → Sensei Ren te lo entrega
5. **Lo equipas** → Kai o Aki lo visten
6. **Entrenas de nuevo** → La próxima celebración brilla diferente

**Ningún paso te presiona.** Todo es reversible, opcional, visual. No hay castigos.

---

## 1. Decisión económica aprobada

### Recompensas diarias (una sola vez por día)

| Actividad | Monedas | Condición |
|---|---:|---|
| Movimiento **O** Movilidad | **15** | Primera sesión guardada ese día (no se acumulan ambas) |
| Meditación | **8** | Al alcanzar 3 minutos acumulados ese día |
| Misión semanal | **25** | Una vez por semana calendario (domingo-sábado) |
| Bonificador especial | **75** | Hito excepcional (ej: 7 días seguidos, primer logro) |

**Ritmo esperado:**
- Día promedio: 15 (movimiento/movilidad) = 15 monedas
- Día con meditación: 15 + 8 = 23 monedas
- Semana completa: 23 × 7 = 161 monedas (antes de misión semanal)
- Con misión: 161 + 25 = 186 monedas/semana

**Garantía:** constancia recompensada, no volumen ni intensidad.

### Catálogo inicial de objetos

| Objeto | Precio | Rareza | Efecto |
|---|---:|---|---|
| Cinta Asanoha | **35** | Común | Accesorio visual: patrón geométrico |
| Peinado Viento del Patio | **80** | Poco común | Peinado: movimiento suave |
| Gi de la Garza | **150** | Raro | Uniforme: diseño monocromático elegante |
| Aura de Tinta (especial) | **300** | Épico | Efecto visual: celebración con tinta |

**Curva de acceso:**
- Cinta: 2-3 días (acceso rápido a customización)
- Peinado: ~4-5 días (meta intermedia)
- Uniforme: ~10 días (comprometimiento de semana+)
- Aura: 4 semanas (hito extraordinario)

---

## 2. Reglas de persistencia de monedas

```json
{
  "f15-coins-v1": {
    "version": 1,
    "total": 0,
    "gains": [
      {
        "recordId": "actividad-de-entrenamiento-id",
        "activity": "movimiento|calma|mision_semanal|bonificador",
        "date": "2026-12-29",
        "amount": 15,
        "timestamp": 1735437600000
      }
    ],
    "spent": [
      {
        "itemId": "cinta-asanoha",
        "date": "2026-12-29",
        "amount": 35,
        "timestamp": 1735437601000
      }
    ]
  }
}
```

**Garantías:**
- **Sin duplicados:** `recordId` evita contar la misma sesión dos veces
- **Trazabilidad:** cada ganancia y gasto vinculado a su origen
- **Respaldo:** exportación incluye historial completo de monedas
- **Incompatibilidad nula:** versión v1 permite futuros cambios sin destruir datos

**Reglas de cálculo:**
- `total = sum(gains[].amount) - sum(spent[].amount)`
- Una sesión = máximo una moneda de movimiento/calma ese día (verificar por `date` + `activity`)
- Misión semanal = máximo 25 el domingo (semana de domingo-sábado)
- Importar respaldo: solo si `version: 1`, luego deduplicar por `recordId`

---

## 3. Sistema de misiones básico

### Misión diaria: Fuerza (movimiento+movilidad)
```
Objetivo: Completá una sesión de movimiento O movilidad
Progreso: 0/1
Recompensa: 0 monedas (ya ganadas al completar)
Reseteo: 00:00 cada día
```

### Misión diaria: Calma (meditación)
```
Objetivo: Acumulá 3 minutos de meditación
Progreso: 0/3 minutos
Recompensa: 0 monedas (ya ganadas al alcanzar)
Reseteo: 00:00 cada día
```

### Misión semanal: Disciplina
```
Objetivo: Completá 4 entrenamientos en la semana
Progreso: 0/4
Recompensa: 25 monedas (pago único semanal)
Reseteo: domingo 00:00
Pista: "Cuatro días de práctica. Los días de descanso también cuentan en tu camino."
```

**Lógica:** No penalizar descanso. Contador cuenta cualquier día con movimiento, movilidad, meditación o misión de logro.

---

## 4. Integración sin obligar

**En Hoy:**
- Mostrar saldo de monedas: pequeño número en la esquina
- Próxima misión: una línea debajo de Sensei Ren
- NO mostrar tienda hasta Sprint 4
- NO contar monedas en progreso hasta que se gaste una

**Comportamiento:**
- Usuario completa rutina → gana monedas automáticamente (silenciosamente)
- Usuario ve saldo en Hoy actualizado
- Tienda aparece cuando exista un objeto que pueda comprar (Sprint 4)

---

## 5. Funciones puras requeridas

```javascript
// Generador de IDs único y determinista
function coinRecordId(recordId, activity, date) → string

// Sumar monedas desde un registro guardado
function addCoins(storage, recordId, activity, date, amount) → { success, newBalance }

// Leer saldo actual
function playerBalance(storage) → number

// Verificar si ya se pagó hoy
function coinsPaidToday(storage, activity, date) → boolean

// Precio de un objeto
function itemPrice(itemId) → number

// Rareza de un objeto
function itemRarity(itemId) → "común"|"poco-común"|"raro"|"épico"

// Deducir compra (sin pagar dos veces el mismo objeto)
function buyItem(storage, itemId) → { success, reason, newBalance }
```

**Propiedades:**
- Deterministas: mismo input siempre da mismo output
- Sin efectos secundarios: retornan valores, no modifican directamente
- Testeable: usando datos ficticios de prueba

---

## 6. Próximos pasos (Sprint 4+)

- [ ] Renderizar tienda en UI
- [ ] Inventario de objetos comprados
- [ ] Equipar/cambiar cosmética
- [ ] Extender catálogo (10+ items)
- [ ] Bonificadores por racha (7, 30, 100 días)
- [ ] Leaderboard local (mi progreso semanal/mensual)

---

## Notas de decisión

**¿Por qué generoso en ganancias?**
- Mantiene la motivación de ver progreso
- Una semana de constancia = primer objeto cosmético
- Recompensa visible cada día

**¿Por qué desafiante en precios?**
- Cada compra es una victoria consciente
- No trivializa el cosmético
- Fuerza decisión: "¿qué objeto quiero más?"

**¿Por qué no pedir dinero real?**
- Frase del plan: "Sin mecanismos de apuestas ni compras con dinero real"
- Mantiene seguridad y acceso igualitario

---

## Especificación funcional cerrada

Ready for implementation: functions, tests, persistence schema approved.
