# CLAUDE.md

Panel de pared para un iPad 4 con iOS 10.3.3 (Safari 10). Idioma del proyecto: español.

- `panel.js` tiene que ser ES5: `npm install --no-save acorn && node scripts/probar_panel.js` antes de cada commit.
- CSS: solo lo que entiende Safari 10 (flexbox con prefijo -webkit-, sin grid, gap en flex, clamp, color-mix).
- Datos de otras apps del mismo sitio: `../app_semiliturgy/hoy.json`, `../app_seminarium/lavadoras-datos.js` y
  `../app_seminarium/tareas-datos.js` (nombres para poner lavadoras). Se guarda en la hoja con el mismo POST que Seminarium.
  `estadoLavadora()` copia las reglas de `app_seminarium/lavadoras.js`.
