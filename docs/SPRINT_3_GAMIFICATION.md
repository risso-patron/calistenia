# Sprint 3 · Motor de gamificación económica

**Fecha:** 2026-12-29  
**Decisiones aprobadas:** Generoso en ganancias + Desafiante en precios  
**Narrativa:** Monedas como respeto de Sensei Ren; tienda del dojo curada por Ren  
**Estado:** Modelo puro aislado implementado y probado; sin integración, persistencia ni UI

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
| Misión semanal | **25** | Tarifa aprobada; disparador exacto pendiente de decisión de integración |
| Bonificador especial | **75** | Tarifa aprobada; disparador exacto pendiente, sin rachas implementadas |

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

## 2. Estado explícito del modelo puro (T1)

`src/coins-economy.js` recibe y devuelve estado sin leer ni escribir almacenamiento.
Su `version: 1` es la forma del modelo, **no una migración ni una clave persistida**:

```javascript
const state = {
  version: 1,
  activationDate: '2026-12-29',
  ledger: []
};
```

El ledger conserva eventos `activity` y `purchase` en orden de aceptación. No guarda
`total` ni cantidades aportadas por quien llama: el saldo se deriva al reproducir
las reglas de recompensas y precios del catálogo. Cada lectura y transición valida
el ledger completo; rechaza duplicados, cargos imposibles y eventos mal formados.
La propiedad de objetos se deriva de las compras, sin tocar el Vestuario existente.

- Una fuente `id` solo se acepta una vez, incluso si se cambia su fecha o actividad.
- Las sesiones aceptadas después del pago diario se registran con premio cero para
  conservar la deduplicación. Los segundos de meditación se acumulan por fecha local.
- No hay límite total de ganancias; sí límites diarios independientes (15 + 8).
- Sin estado de monedas (`undefined` o `null`), el saldo inicial es cero. No se leen
  sesiones antiguas ni se calculan pagos retrospectivos.
- La activación es una fecha local inclusiva: entradas anteriores se rechazan sin
  registrar ni acumular. El timestamp no determina el día ni se convierte a UTC.

**Límite de confianza:** la futura integración debe entregar únicamente sesiones
realmente guardadas y confirmadas, su ID estable, segundos confirmados y fecha local
correcta. El modelo valida la forma, no autentica datos ni comprueba el guardado.
Tampoco consulta el reloj: admite fechas explícitas posteriores a la activación,
incluso entregadas fuera de orden. La integración deberá evitar entradas futuras.

Persistencia versionada, respaldos, importación, reconciliación y coordinación entre
pestañas están pendientes; los respaldos y helpers actuales siguen sin cambios.

---

## 3. Propuesta de misiones (pendiente, no implementada)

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

### Misión semanal: Disciplina (borrador, no es disparador aprobado)

La propuesta siguiente y las referencias narrativas a cuatro días o siete días
seguidos no autorizan pagos automáticos. Antes de integrar hay que decidir el
criterio exacto semanal/especial y la convención de semana. T1 no expone funciones
para pagar estas tarifas ni implementa rachas.

```
Objetivo: Completá 4 entrenamientos en la semana
Progreso: 0/4
Recompensa: 25 monedas (pago único semanal)
Reseteo: domingo 00:00
Pista: "Cuatro días de práctica. Los días de descanso también cuentan en tu camino."
```

**Lógica:** No penalizar descanso. Contador cuenta cualquier día con movimiento, movilidad, meditación o misión de logro.

---

## 4. Integración sin obligar (futura; T1 no modifica la aplicación)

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

## 5. API pública implementada y comprobación

Carga como script clásico mediante `globalThis.CoinsEconomy`, o en Node con
`require('../src/coins-economy.js')`. No está incluido en `index.html` todavía.

| Exportación | Contrato |
|---|---|
| `CATALOG` | Lista inmutable de `{id, name, price, rarity}` con los cuatro objetos aprobados |
| `createState(activationDate, coinsState?)` | Crea saldo cero si falta estado; si existe, valida y copia; la activación debe coincidir |
| `getBalance(state)` | Valida el estado y devuelve `{ok: true, balance}` |
| `confirmActivity(state, record)` | Acepta fuente única confirmada; devuelve `{ok: true, state, balance, awarded}` |
| `buyItem(state, purchase)` | Valida catálogo, propiedad y saldo; devuelve `{ok: true, state, balance, spent}` |

```javascript
const {state} = CoinsEconomy.createState('2026-12-29');
const result = CoinsEconomy.confirmActivity(state, {
  id: 'sesion-ficticia-1', activity: 'meditation',
  date: '2026-12-29', timestamp: 1798545600000,
  confirmed: true, seconds: 180
}); // result.awarded === 8; state original intacto
```

`record` admite exactamente `id`, `activity`, `date`, `timestamp`, `confirmed` y,
solo en meditación, `seconds`. Actividades: `movement`, `mobility`, `meditation`.
`seconds` debe ser entero positivo seguro; el umbral es 180 segundos acumulados.
`purchase` admite exactamente `{itemId, date, timestamp}`. No se acepta `amount`.
IDs de catálogo: `cinta-asanoha`, `peinado-viento-del-patio`, `gi-de-la-garza`,
`aura-de-tinta`. Las fechas son cadenas locales gregorianas `AAAA-MM-DD` válidas
(años 0001–9999); timestamps enteros no negativos en ms hasta 8640000000000000.

Las transiciones rechazadas devuelven `{ok: false, error, state}` con **la misma
referencia de estado** y sin modificar ledger, saldo ni acumuladores. Creación y
consulta rechazadas devuelven `{ok: false, error}`. Códigos estables:
`INVALID_DATE`, `INVALID_STATE`, `INVALID_RECORD`, `INVALID_PURCHASE`,
`BEFORE_ACTIVATION`, `DUPLICATE_SOURCE`, `UNKNOWN_ITEM`, `ALREADY_OWNED`,
`INSUFFICIENT_FUNDS`. Se valida primero estado, luego forma de entrada, activación
y duplicados/compra. El saldo insuficiente nunca genera un cargo.

Comprobación con datos ficticios, sin navegador ni almacenamiento:

```bash
node --test tests/coins-economy.test.cjs
node --test tests/*.test.cjs
```

S1 cubre tarifas diarias y catálogo; S3–S4 se limitan aquí al modelo puro y la
activación sin retrospectiva. `addRec`, `recordPractice`, `finishRun`, XP,
recuperación, registros y Vestuario no se modifican. No hay integración compartida
ni cambios a `index.html`, service worker o CI.

---

## 6. Próximos pasos (Sprint 4+)

- [ ] Renderizar tienda en UI
- [ ] Inventario de objetos comprados
- [ ] Equipar/cambiar cosmética
- [ ] Extender catálogo (10+ items)
- [ ] Resolver disparadores semanal/especial antes de integrar pagos (sin asumir rachas)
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

## Alcance verificado y siguiente paso

T1 entrega solo el modelo puro y sus pruebas. Las tarifas diarias y precios siguen
aprobados; las tarifas semanal 25/especial 75 quedan sin mecanismo de pago.
Siguiente slice: decidir disparadores y política de integración/importación antes
de conectar guardados confirmados, persistencia, tienda, inventario o misiones.
