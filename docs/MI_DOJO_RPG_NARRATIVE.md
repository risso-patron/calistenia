# Mi Dojo RPG · Narrativa y contexto del juego

**Versión:** 0.1  
**Estado:** Especificación narrativa de Sprint 3+  
**Fecha:** 2026-12-29

---

## 1. Visión narrativa

Mi Dojo no es un juego de fantasía escapista.

Es un **espejo del mundo real donde tu progreso físico se refleja en la evolución de un mundo virtual**.

Cuando entrenas en tu casa, Kai y Aki entrenan contigo. Cuando descansas, ellos descansan. Cuando ganas fuerza, ellos ganan poder. Tu consistencia los hace más fuertes.

Sensei Ren es tu maestro constante, observando tu camino. No juzga. No presiona. Solo reconoce: *"Volviste. Eso importa."*

---

## 2. Personajes principales

### Sensei Ren · El maestro
- **Rol:** Guía, mentor, narrador, vendedor
- **Apariciones:** 
  - Hoy: te saluda y prepara la rutina
  - Durante la rutina: te da instrucciones, corrige postura
  - Resultados: celebra contigo, te da monedas
  - Tienda: te ofrece objetos
- **Voz:** Cálida, breve, sin dramatismo. Valida constancia.
- **Nunca:** presiona volumen, castiga descanso, exige perfección

### Kai · El discípulo guerrero
- **Aspecto:** Silueta atlética, postura firme, ojos concentrados
- **Evolución:** 
  - Día 1: Kai comienza, mirada de determinación
  - Semana 1: Kai se mueve con más soltura
  - Mes 1: Kai demuestra mayor control y fuerza
  - Uniforme comprado: Kai se viste y la celebración brilla
- **Personalidad:** Determinado pero no agresivo. Respeta el descanso.

### Aki · La discípula del equilibrio
- **Aspecto:** Silueta flexible, postura fluida, ojos serenos
- **Evolución:**
  - Día 1: Aki observa con curiosidad
  - Semana 1: Aki se mueve con más gracia
  - Mes 1: Aki domina la respiración y la calma
  - Peinado comprado: Aki se lo pone y la celebración brilla
- **Personalidad:** Equilibrada, inclusiva. Valida movimiento y calma por igual.

---

## 3. El dojo

### Descripción del espacio
El dojo es un patio tradicional japonés donde entrenas.

- **Patio de bambú (ubicación inicial):** zona de entrenamiento, Kai y Aki demuestran, Ren observa
- **Tienda del dojo (esquina):** Ren cuida los objetos que compraste
- **Faroles:** se encienden cada vez que completas un día (decorativo, narrativo)
- **Sakura virtual:** flores que caen según la estación del calendario real
- **Agua del estanque:** refleja tu silueta entreando, se anima cuando ganas

### Expansiones futuras (Sprint 8+)
- Jardín personalizable con objetos comprados
- Estanque de koi con animales propios
- Áreas desbloqueables por logros especiales
- Escenarios adicionales (templo, bosque, montaña)

---

## 4. Economía narrativa

### Dojo Coins: qué representan
Las monedas son **reconocimiento**, no premio mercantil.

- **Significado:** Sensei Ren ve tu disciplina y te lo agradece con monedas
- **Garantía:** no dependen de dolor, volumen ni perfección
- **Efecto:** acumular monedas se siente como ganar respeto
- **Gasto:** convertir monedas en belleza personal (uniforme, peinado, aura)

### Tabla de recompensas
| Actividad | Monedas | Narrativa de Ren |
|---|---:|---|
| Movimiento O Movilidad (1x/día) | 15 | "Volviste. Eso importa." |
| Meditación 3+ min (1x/día) | 8 | "La calma es también fuerza." |
| Misión semanal: 4 días activos | 25 | "Una semana de disciplina. Te lo dije." |
| Bonificador: 7 días seguidos | 75 | "Ahora ves lo que eres capaz." (futuro) |

### Tienda: objeto inicial
| Objeto | Precio | Narrativa | Tiempo típico |
|---|---:|---|---|
| Cinta Asanoha | 35 | Patrón geométrico que Ren tejió | 2-3 días |
| Peinado Viento del Patio | 80 | El viento del bambú, en tu pelo | 5-6 días |
| Gi de la Garza | 150 | Uniforme que Ren guarda desde hace años | 10 días |
| Aura de Tinta (especial) | 300 | Efecto que solo ganaste | 4+ semanas |

---

## 5. Flujo del usuario: primer día

### Hoy
*Sensei Ren, en la pantalla:*
> "Bienvenido a Mi Dojo. Soy Sensei Ren. Tu entrenamiento comienza ahora. ¿Qué traes hoy?"

Vés:
- Kai y Aki en blanco y negro (sin equipamiento)
- Botón principal: **Empezar**
- Pequeño número en la esquina: **0 Dojo Coins** (gris, sin resalte)
- Tienda (accesible pero no promocionada)

### Durante la rutina
Kai o Aki demuestran. No hay cosmética aún.

### Resultado
*Celebración:*
> "+15 Dojo Coins · Ren: 'Día uno en el dojo. Vuelve mañana.'"

Ahora ves: **15 Dojo Coins** (dorado, resaltado)

### Volver a Hoy
El número de monedas está ahí. No dice "compra". Solo muestra tu saldo.

---

## 6. Integración sin obligar (Sprint 4)

### Visibilidad
- **Hoy:** saldo de monedas, próxima meta (Cinta a 20 monedas)
- **Resultados:** monedas ganadas, nuevo saldo, dicho de Ren
- **Tienda:** accesible desde botón "Tienda" en Hoy
- **Inventario:** ropas compradas, equipar/cambiar desde Vestuario

### No presionar
- Tienda NO muestra urgencia ("¡Compra ahora!")
- Objetos NO desbloquean ejercicios
- Monedas NO se ganan por intensidad
- Descanso NO quita monedas

### Personalización visible
Cuando compras un objeto y lo equipas:
- Kai o Aki lo visten
- Siguiente celebración: brilla (efecto de tinta, aura, etc.)
- Sensei Ren: *"Elegante elección."*

---

## 7. Decisiones de diseño narrativo

### ¿Por qué Sensei Ren es el vendedor?
- Mantiene coherencia: un maestro guía todo
- Evita fricciones comerciales: no es "compra con dinero"
- Refuerza relación: Ren te da monedas y te vende lo que quieres
- Permite frases personales por objeto

### ¿Por qué no presionar compras?
- Tu meta es entrenar, no gastar
- Si no compras nunca, el juego sigue siendo completo
- La tienda es una recompensa opcional, no una necesidad

### ¿Por qué los efectos visuales en celebraciones?
- El brillo = tu estilo reflejado en la victoria
- No cambia la mecánica, solo la estética
- Celebración más bonita = motivación a volver

### ¿Por qué Kai y Aki evolucionen visual pero no mecánico?
- Representan tu progreso (silueta más definida)
- Uniforme comprado = cambio cosmetico, no poder
- Mecánica de ejercicio inmutable

---

## 8. Métricas narrativas

### Éxito de la narrativa
- El usuario se siente reconocido (Ren dice "volviste")
- Las monedas se sienten ganadas, no compradas
- Personalización es placentera, no obligatoria
- Descanso se valida igual que movimiento

### Frase-clave
> *"Constancia recompensada, no volumen ni intensidad."*

---

## 9. Roadmap narrativo (sprints 4-8)

### Sprint 4: Tienda + Inventario
- Interfaz limpia en Hoy
- Vestuario mejorado: equipar/cambiar
- Efectos visuales en celebración

### Sprint 5: Misiones visual
- Contador de misiones en Hoy
- Pistas de Ren para cada misión
- Narrativa de descanso: "El descanso también cuenta"

### Sprint 6: Capítulos de historia
- Cartas de Sensei Ren narrando progreso
- Encuentros con maestros en escenarios
- Misterio del dojo

### Sprint 7: Narrativa de aventura
- Viaje por regiones (ya existen en escenarios)
- Sensei Ren revela su propia historia
- Kai y Aki tienen arcos propios

### Sprint 8: Personalización del dojo
- Faroles que encienden con tus días
- Sakura que crece según consistencia
- Reflejo del estanque: tu silueta evolucionada

---

## 10. Notas finales

Esta narrativa **no compite con tu realidad física**.

Mi Dojo es el mundo donde tu disciplina cobra sentido. No es "logros ficticios": es reconocimiento de tu esfuerzo real.

Sensei Ren no es un personaje que presiona. Es la voz interna que todos necesitamos: alguien que nos vea, que valide nuestro regreso, que entienda que la constancia importa más que el perfeccionismo.

**El juego es un espejo, no una jaula.**
