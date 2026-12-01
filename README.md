# Panel del iPad · web_ipad_controlpanel

Panel de pared para el iPad viejo de la casa (iPad 4, modelo MD513TY/A, **iOS 10.3.3**, no se puede actualizar).
Dirección: <https://nachobaru.github.io/web_ipad_controlpanel/>

Enseña, sin tocar nada:

- **Reloj** y fecha.
- **El tiempo en Oviedo**: ahora, las próximas horas y cuatro días ([Open-Meteo](https://open-meteo.com), sin clave).
- **Liturgia del día**: la misma hoja que «Hoy» de Seminarium. Manda la que publica el encargado desde
  Liturgia → «Publicar»; si no hay, la de `../app_semiliturgy/hoy.json` (revisada o borrador, y lo avisa).
- **Lavadoras**: libre, cuánto le queda y de quién es, terminada o «Ropa dentro». Mismas máquinas
  (`../app_seminarium/lavadoras-datos.js`) y misma hoja de Google que el módulo Lavadoras de Seminarium.

El botón de arriba a la izquierda (sol/luna) cambia entre modo oscuro y claro; se recuerda en el iPad
(clave `seminarium.tema`, la misma que Seminarium y Liturgia).

Se actualiza solo (lavadoras cada 30 s, tiempo cada 15 min, liturgia cada 30 min y al cambiar de día), de
23:00 a 7:00 se atenúa, y a las 4:00 se recarga para coger mejoras. Sin conexión enseña lo último que recibió.

## Ponerlo en el iPad

1. En el iPad, abre Safari y entra en <https://nachobaru.github.io/web_ipad_controlpanel/>.
2. Botón Compartir → **Añadir a pantalla de inicio**. Abierto desde ese icono sale a pantalla completa.
3. Ajustes → Pantalla y brillo → **Bloqueo automático: Nunca**, y déjalo enchufado.
4. Opcional, para que nadie salga del panel: Ajustes → General → Accesibilidad → **Acceso guiado**;
   abre el panel y pulsa tres veces el botón de inicio.

## Cómo está hecho

HTML, CSS y JavaScript sin dependencias ni compilación; GitHub Pages publica `main` tal cual.
Vive en `nachobaru.github.io`, como Seminarium y Liturgia, y por eso puede leer sus ficheros con rutas relativas.

| Fichero | Qué es |
|---|---|
| `index.html` | La página |
| `panel.css` | Estilos (solo flexbox; nada de grid, `gap`, `clamp()` ni `color-mix()`) |
| `panel.js` | Todo lo demás, en **ES5**. Arriba, `CONFIG`: lugar del tiempo, frecuencias, horario de noche |
| `scripts/probar_panel.js` | Pruebas: que `panel.js` es ES5 y las reglas de las lavadoras |
| `fuentes/` | EB Garamond (licencia OFL), la misma letra de Seminarium |

## Reglas

- **Safari 10.** Nada de `=>`, `let`/`const`, plantillas `` ` ``, `...`, `??`, `?.`, `async`, módulos ni `fetch`
  en `panel.js`. Antes de subir: `npm install --no-save acorn && node scripts/probar_panel.js`.
- Las reglas de las lavadoras son una copia de `app_seminarium/lavadoras.js` (`estadoLavadora()`): si cambian
  allí, cambiarlas aquí también.
- No cambiar la dirección del panel: el icono del iPad apunta a ella.
