# Panel del iPad · web_ipad_controlpanel

Panel de pared para el iPad viejo de la casa (iPad 4, modelo MD513TY/A, **iOS 10.3.3**, no se puede actualizar).
Dirección: <https://nachobaru.github.io/web_ipad_controlpanel/>

Enseña:

- **Reloj** y fecha.
- **El tiempo en Oviedo**: ahora, las próximas horas y cuatro días ([Open-Meteo](https://open-meteo.com), sin clave).
- **Liturgia del día**: la misma hoja que «Hoy» de Seminarium. Manda la que publica el encargado desde
  Liturgia → «Publicar»; si no hay, la de `../app_semiliturgy/hoy.json` (revisada o borrador, y lo avisa).
  Arriba a la derecha, un botón por día (lunes a sábado) para ver otro día de la semana; a los 2 minutos
  sin tocar vuelve a hoy.
- **Lavadoras**: libre, cuánto le queda y de quién es, terminada o «Ropa dentro». Mismas máquinas
  (`../app_seminarium/lavadoras-datos.js`) y misma hoja de Google que el módulo Lavadoras de Seminarium.
  **Tocando una lavadora** se pone una colada (se elige el nombre, de los de Tareas en
  `../app_seminarium/tareas-datos.js`, y cuánto dura) o se marca «Ya la he sacado». En marcha, como en
  Seminarium, solo quien la puso puede darla por acabada o corregirla (botones «Soy …»). El iPad no recuerda
  quién eres porque lo usa todo el mundo; sí recuerda la última duración. La ventana se cierra sola al minuto.

**Modo estudio** (botón del cronómetro, arriba a la derecha de la hora): temporizador pomodoro a pantalla completa.
25 min de estudio, 5 de descanso y uno largo de 15 cada 4 pomodoros, todo ajustable en «Ajustes». Al acabar cada
fase suena un aviso (no suena con el interruptor de silencio del iPad puesto), la pantalla destella y empieza sola
la siguiente. Se guarda en el iPad: si se recarga, sigue donde iba. «Salir» lo pausa.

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

- **En cada cambio, sube la versión** (`VERSION` en `panel.js`, `version.json` y los `?v=` de `index.html`). Las apps
  de la pantalla de inicio de iOS 10 guardan la página en caché; el panel mira `version.json` cada 5 minutos y al
  volver a la pantalla, y si hay versión nueva se recarga solo con otra dirección (`?v=…`).

- **Safari 10.** Nada de `=>`, `let`/`const`, plantillas `` ` ``, `...`, `??`, `?.`, `async`, módulos ni `fetch`
  en `panel.js`. Antes de subir: `npm install --no-save acorn && node scripts/probar_panel.js`.
- Las reglas de las lavadoras son una copia de `app_seminarium/lavadoras.js` (`estadoLavadora()`): si cambian
  allí, cambiarlas aquí también.
- No cambiar la dirección del panel: el icono del iPad apunta a ella.
