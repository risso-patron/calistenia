# Mi Dojo

App web de calistenia diaria de 15 minutos, pensada para entrenar en casa con bandas elásticas y peso corporal, **sin cargar las muñecas en extensión**.

## Qué hace

| Área | Detalle |
|---|---|
| Programa | Ciclo A (Empuje + core) → B (Tirón + plancha) → C (Piernas + core) → D (Movilidad + respiración) |
| Sesión | Calentamiento · 3 ejercicios × 3 rondas con descansos guiados · vuelta a la calma |
| Progresión | Sube de nivel tras completar el máximo de repeticiones en las 3 series **dos sesiones seguidas** |
| Seguridad | Pregunta por las muñecas al terminar: con molestia no sube niveles de ejercicios con manos; con dolor baja uno |
| Demos | Figuras SVG animadas con vista de costado y de frente (o desde arriba) |
| Progreso | Racha, calendario de 28 días, volumen por sesión, niveles e historial. Sin entrenamientos: niveles «Sin evaluar» y barras vacías; la dificultad inicial de la rutina se conserva. El nivel RPG comienza en 1 y la meditación también otorga XP. |
| Meditación | Respiración cuadrada, 4-6 y escaneo corporal (3/5/10 min) |

## Arquitectura

```
index.html  ← HTML + CSS + JS sin dependencias ni build
   │
   ├─ localStorage  → sesiones y niveles (registros inmutables)
   ├─ IndexedDB     → videos/fotos propios por ejercicio
   └─ window.claude (opcional) → sincronización en claude.ai cuando existe
```

Todo el estado se deriva de una lista **append-only** de registros (`train`, `med`, `adj`). Los niveles actuales son los del último registro que los incluye. Ver [ADR-0001](docs/adr/0001-app-estatica-sin-backend.md).

## Ejecutar en local

```bash
npx serve .
# o
python3 -m http.server 8000
```

## Desplegar gratis

**Vercel:** New Project → importar `risso-patron/calistenia` → Framework *Other* → Deploy. No necesita configuración.

**GitHub Pages:** Settings → Pages → Source: *Deploy from a branch* → `main` / `root`.

## Migrar datos desde la versión de claude.ai

1. En la versión de claude.ai: **Progreso → Copia de seguridad → Copiar mis datos**.
2. En la versión desplegada: **Progreso → Importar una copia** → pegar → Importar.


## Roadmap

- [ ] Demos realistas (IA o videos propios) para todos los ejercicios
- [ ] Progresión de dominadas cuando haya barra
- [ ] PWA instalable con modo offline
- [ ] Migración a Next.js + Supabase (auth, sincronización entre dispositivos)

> No sustituye la valoración de un fisioterapeuta.
