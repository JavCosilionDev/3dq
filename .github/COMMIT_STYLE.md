# Mensajes de commit

Este repositorio usa mensajes en **resultado**, no en imperativo.

## Formato

```
<Objeto> <Participio> y <objeto> <participio>
```

- Primera palabra en mayúscula; el participio principal también (ej. `Definido`).
- Participios secundarios en minúscula (ej. `enlazado`).
- Sin prefijos (`feat:`, `fix:`, `chore:`), sin punto final.
- Máximo 72 caracteres en el asunto.
- Un commit = un resultado verificable.
- Si hace falta contexto, línea en blanco y cuerpo breve en viñetas: qué cambió y por qué.

## Ejemplos

- `Nombre QMaticFDM Definido y repositorio del proyecto enlazado`
- `Edición de cotizaciones combinadas Corregida`
- `Endpoint de duplicado de cotizaciones Añadido y dependencias actualizadas`
- `Ejecución con Docker Compose Configurada y descarga de PDF añadida`

## Prompt para agentes

Copia y pega esto en el agente que redacte commits:

> Redacta cada mensaje de commit en español con la forma `<Objeto> <Participio> y <objeto> <participio>`.
> Describe el resultado ya logrado, nunca la orden: escribe `Añadido`, no `Añadir`.
> El participio principal va con mayúscula inicial; los secundarios, en minúscula.
> No uses prefijos como `feat:` o `fix:`, no termines con punto y no superes 72 caracteres.
> Un commit debe contener un solo resultado verificable.
> Si necesitas contexto, deja una línea en blanco y escribe un cuerpo breve en viñetas con qué cambió y por qué.
> Ejemplo válido: `Nombre QMaticFDM Definido y repositorio del proyecto enlazado`.
