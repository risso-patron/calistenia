# Audio y meditación — piloto Fuerza 15

## Incidencias observadas
- Salir durante el entrenamiento podía quedar reemplazado por una transición del temporizador. El aviso ahora es un estado explícito y el reloj se congela; hay acciones separadas de guardar, descartar y continuar.
- El sonido inicial anterior tenía frecuencia cero y volumen casi nulo. AudioContext se activa/reanuda por interacción explícita, con señal audible al iniciar o activar sonido; los temporizadores usan señales breves. Si el navegador rechaza el audio, se muestra aviso.
- Meditar incluye una sesión guiada de iniciación, guía escrita, voz española del navegador cuando esté disponible (fallback al texto y host legado), y ambiente suave sintetizado localmente. La guía y el ambiente se controlan por separado; se detienen al salir o terminar.
- El selector opcional de archivos permite reproducir música e introducción MP3 propias, sin subirlas a internet; se conservan durante la navegación actual, no tras recargar. Sin claves ni API remota en el HTML.

## Piloto ElevenLabs
Autorización del propietario: una narración breve y una pista instrumental de 60 segundos, con créditos existentes, sin contratación ni compra.
Flujo: zDrbEFnLJGDH871PM8xb. Voz Xavier (español latinoamericano), Eleven Multilingual v2, generación nlbeu7obJeIv5bTZ0npC (351 créditos). Música instrumental Eleven Music v2, generación ZJi4mMFBrIhTR184y8ts (900 créditos). Ambas completadas; total informado 1251 créditos. No se publica ningún MP3 ni URL firmada en el repositorio. Antes de distribución confirmar licencia del plan y derechos de uso de voz/música, escuchar y aprobar calidad, normalizar volúmenes y preparar archivos versionados. No generar más audios sin autorización.

## Pruebas
28 pruebas Node aprobadas en local. CI incluye recuperación, salida, activación Web Audio (creación de oscilador, no verificación de altavoz físico), controles de meditación con viewport escritorio/móvil. Verificar ejecución en GitHub Actions. La voz depende de disponibilidad de voces del navegador; el audio de ElevenLabs es un piloto privado y no está integrado por defecto. No implica tratamiento médico ni modifica programaciones de fuerza.
