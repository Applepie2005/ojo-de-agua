# AI Development Log

Registro de lo que hizo un agente en este repositorio. No reconstruye sesiones anteriores: antes del 14 de diciembre de 2026 el prototipo vivía en la carpeta de trabajo y no tenía commits propios.

## 2026-12-14 — agente

Cuenta de GitHub usada para publicar: `Applepie2005`. El autor de Git de estos commits es `Agente Cursor`, con el prefijo `[agente]`.

### Hecho

- Se confirmó que `gh` estaba en `Applepie2005` y que la carpeta del proyecto no era un repositorio. El Git de la carpeta personal no se usó.
- Se inició el repositorio solo dentro del proyecto. `.env` sigue fuera de Git.
- Commit de línea base con el prototipo que ya estaba escrito: API, dashboard, MCP, flujos n8n, pruebas y docs de contratos y pruebas.
- Nombre de producto: **Ojo de Agua**. Se cambió el texto visible del panel, los títulos de la API y del MCP, el identificador del servidor MCP, el paquete del frontend, la clave del token en el navegador, el prompt del agente climático y el nombre de los flujos. La base PostgreSQL y el volumen de n8n siguen con el nombre anterior. El arranque de n8n acepta los dos nombres de flujo.
- Se escribieron las specs de esta carpeta, el modelo de datos, el diagrama de arquitectura, el historial de cambios y la definición de `pytest` en `docs/ci/pruebas.yml`. GitHub rechazó subir `.github/workflows/pruebas.yml` porque el token de `Applepie2005` no tiene el scope `workflow`.
- Se abrió la rama `entrega/documentacion-ojo-de-agua` y un pull request hacia `main`, para que el cambio del agente quede en un PR y no solo en un commit directo.

### No hecho en esta sesión

- No se volvió a diseñar el balance ni los flujos. Esas reglas ya estaban en `water_balance.py`, `catalog.py` y `docs/PRUEBAS.md`.
- No se ejecutó la demo en el navegador en esta pasada. Las pruebas unitarias sí se pueden correr con `pytest` en `backend/`.
- No hay commits `[humano]` todavía. Esa identidad queda reservada para la persona que commitee con su cuenta.

### Cómo seguir el rastro

```bash
git log --format="%h %an %s"
```

Un commit del agente muestra `Agente Cursor` y empieza con `[agente]`. Un commit de persona debe empezar con `[humano]` y usar el nombre real de Git.
