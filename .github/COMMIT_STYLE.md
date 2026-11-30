# Mensajes de commit

El asunto nombra **qué se entregó**, en forma nominal. No es una orden ni una lista de tareas.

## Reglas

1. Empieza por el sustantivo principal: `Integración`, `Corrección`, `Añadido`, `Migración`, `Documentación`.
2. Nada de imperativos: `Integra`, `Añade`, `Corrige`, `Sube`.
3. Sé concreto. Si hay varios elementos, sepáralos con comas y deja el más importante al inicio.
4. Solo la primera palabra en mayúscula. Conserva nombres propios y siglas: `i18n`, `QMaticFDM`, `PDF`, `IVA`.
5. Sin prefijos (`feat:`, `fix:`), sin punto final, máximo 72 caracteres.
6. Un commit = un cambio coherente y verificable.
7. Si hace falta contexto, deja una línea en blanco y escribe un cuerpo breve en viñetas: qué cambió y por qué.

## Ejemplos

Bien:

- `Integración i18n, migraciones y ajustes pendientes`
- `Nombre QMaticFDM definido y repositorio del proyecto enlazado`
- `Corrección de la edición de cotizaciones combinadas`
- `PDF de Impremática con ventas y fusión de cotizaciones`
- `Guía de mensajes de commit clarificada`

Mal:

- `Integra i18n y migraciones` → imperativo.
- `feat: add i18n` → prefijo y otro idioma.
- `Cambios varios` → no dice qué se entregó.
- `Integración i18n y migraciones.` → punto final.

## Prompt para agentes

> Escribe el asunto del commit en español como una frase nominal que nombre el resultado entregado, no una orden. Empieza por el sustantivo principal (Integración, Corrección, Añadido, Migración, Documentación) y evita imperativos como Integra, Añade o Corrige. Sé concreto y usa comas si hay varios elementos. Solo la primera palabra va en mayúscula; conserva nombres propios y siglas. Sin prefijos (feat:, fix:), sin punto final y máximo 72 caracteres. Un commit debe contener un cambio coherente. Si necesitas contexto, deja una línea en blanco y añade un cuerpo breve en viñetas con qué cambió y por qué. Ejemplo válido: Integración i18n, migraciones y ajustes pendientes.
