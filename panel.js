/* Panel de pared de Seminarium para el iPad 4 (iOS 10.3.3, Safari 10).
 *
 * OJO: este fichero es ES5 a propósito. Safari 10 no entiende «...» en objetos, «??», «?.», módulos, etc.
 * Por eso no se reutilizan app.js ni lavadoras.js (que sí los usan): sus reglas se copian aquí abajo.
 * Si cambian las reglas de las lavadoras en app_seminarium/lavadoras.js, cámbialas también en estadoLavadora().
 * Antes de subir un cambio: node scripts/probar_panel.js (comprueba que el fichero es ES5 y las reglas de las lavadoras).
 *
 * Qué enseña: reloj, el tiempo en Oviedo (Open-Meteo, sin clave), la liturgia del día (la misma de «Hoy»)
 * y las lavadoras (la misma hoja de Google que el módulo Lavadoras; ../app_seminarium/lavadoras-datos.js).
 * Tocando una lavadora se puede poner una colada o marcarla como sacada; en la liturgia, elegir otro día de la semana.
 */
(function () {
  "use strict";

  /* Versión del panel. Tiene que coincidir con version.json y con los ?v= de index.html (lo comprueba
     scripts/probar_panel.js). Las apps de la pantalla de inicio de iOS 10 guardan la página en su caché y no
     ven los cambios; por eso el panel mira version.json y, si hay una nueva, se abre otra vez con ?v=… (una
     dirección nueva que la caché no tiene). */
  var VERSION = "6";

  var CONFIG = {
    lugar: "Oviedo", latitud: 43.3619, longitud: -5.8494,
    hoyJson: "../app_semiliturgy/hoy.json",
    cadaLavadoras: 30 * 1000,      // pedir el estado de las lavadoras
    cadaTiempo: 15 * 60 * 1000,    // pedir el tiempo
    cadaLiturgia: 30 * 60 * 1000,  // pedir la hoja (y siempre al cambiar de día)
    noche: [23, 7],                // de 23:00 a 7:00 la pantalla se atenúa
    recargaHora: 4                 // a las 4:00 se recarga la página para coger mejoras
  };

  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var MIN = 60000;

  function $(id) { return document.getElementById(id); }
  function dos(n) { return n < 10 ? "0" + n : String(n); }
  function iso(d) { return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }
  function esc(t) {
    return String(t === undefined || t === null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function domingoDe(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); x.setDate(x.getDate() - x.getDay()); return iso(x); }
  function horaDe(ms) { var d = new Date(ms); return d.getHours() + ":" + dos(d.getMinutes()); }
  function duracion(min) { var h = Math.floor(min / 60), m = min % 60; return h ? h + " h" + (m ? " " + m + " min" : "") : m + " min"; }

  /* Fechas «AAAA-MM-DDTHH:MM» sin zona (Open-Meteo con timezone): Safari 10 las tomaría como UTC, así que a mano. */
  function fechaLocal(t) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(t || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
  }

  /* Copia local de lo último que llegó, para que el panel no se quede en blanco si se va la conexión. */
  function guardar(k, v) { try { localStorage.setItem("seminarium.v1.panel." + k, JSON.stringify(v)); } catch (e) { /* nada */ } }
  function leer(k) { try { return JSON.parse(localStorage.getItem("seminarium.v1.panel." + k)); } catch (e) { return null; } }

  function pedir(url, ok, mal) {
    var x = new XMLHttpRequest();
    x.open("GET", url, true);
    x.timeout = 20000;
    x.onload = function () {
      if (x.status < 200 || x.status >= 300) { if (mal) mal(); return; }
      var j; try { j = JSON.parse(x.responseText); } catch (e) { if (mal) mal(); return; }
      ok(j);
    };
    x.onerror = x.ontimeout = function () { if (mal) mal(); };
    x.send();
  }

  /* ---------------- reloj ---------------- */
  var diaPintado = "", arranque = Date.now();
  function pintarReloj() {
    var d = new Date();
    $("hora").innerHTML = d.getHours() + ":" + dos(d.getMinutes()) + '<span class="seg">' + dos(d.getSeconds()) + "</span>";
    var hoy = iso(d);
    if (hoy !== diaPintado) {
      $("fecha").textContent = DIAS[d.getDay()].charAt(0).toUpperCase() + DIAS[d.getDay()].slice(1) + ", " + d.getDate() + " de " + MESES[d.getMonth()] + " de " + d.getFullYear();
      if (diaPintado) { lit.elegido = null; cargarLiturgia(); }   // ha cambiado el día
      diaPintado = hoy;
    }
    var h = d.getHours(), n = CONFIG.noche;
    var noche = h >= n[0] || h < n[1];
    if (noche !== document.body.classList.contains("noche")) document.body.classList.toggle("noche");
    if (h === CONFIG.recargaHora && d.getMinutes() === 0 && d.getSeconds() < 2 && Date.now() - arranque > 2 * MIN) recargar(VERSION);
  }

  /* ---------------- actualizaciones ---------------- */
  function recargar(v) { location.replace(location.pathname + "?v=" + encodeURIComponent(v) + "&t=" + Date.now()); }
  function mirarVersion() {
    if (ficha && ficha.id) return;   // no cortar a quien está poniendo una lavadora
    if (pomo && pomo.activo) return; // ni a quien está estudiando (al recargar, el sonido necesitaría otro toque)
    pedir("version.json?t=" + Date.now(), function (j) {
      if (j && j.version && String(j.version) !== VERSION && Date.now() - arranque > 20000) recargar(j.version);
    });
  }

  /* ---------------- modo claro / oscuro ---------------- */
  // Se guarda en «seminarium.tema» («claro»/«oscuro»), la misma clave que Seminarium y Liturgia. Sin elegir: oscuro.
  function tema() { try { return localStorage.getItem("seminarium.tema") === "claro" ? "claro" : "oscuro"; } catch (e) { return "oscuro"; } }
  function aplicarTema(t) {
    if ((t === "claro") !== document.body.classList.contains("claro")) document.body.classList.toggle("claro");
    $("btn-tema").setAttribute("aria-label", t === "claro" ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
  }
  function cambiarTema() {
    var t = tema() === "claro" ? "oscuro" : "claro";
    try { localStorage.setItem("seminarium.tema", t); } catch (e) { /* nada */ }
    aplicarTema(t);
  }

  /* ---------------- tiempo (Open-Meteo) ---------------- */
  // Código WMO -> [icono, texto]. Algunos cambian de noche.
  function wmo(c, dia) {
    if (c === 0) return dia ? ["☀️", "Despejado"] : ["🌙", "Despejado"];
    if (c === 1) return dia ? ["🌤", "Casi despejado"] : ["🌙", "Casi despejado"];
    if (c === 2) return dia ? ["⛅️", "Nubes y claros"] : ["☁️", "Nubes y claros"];
    if (c === 3) return ["☁️", "Nublado"];
    if (c === 45 || c === 48) return ["🌫", "Niebla"];
    if (c >= 51 && c <= 57) return ["🌦", "Llovizna"];
    if (c === 61 || c === 80) return ["🌦", "Lluvia débil"];
    if (c === 63 || c === 81) return ["🌧", "Lluvia"];
    if (c === 65 || c === 82) return ["🌧", "Lluvia fuerte"];
    if (c === 66 || c === 67) return ["🌧", "Lluvia helada"];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["🌨", "Nieve"];
    if (c >= 95) return ["⛈", "Tormenta"];
    return ["🌡", ""];
  }

  function cargarTiempo() {
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + CONFIG.latitud + "&longitude=" + CONFIG.longitud
      + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m"
      + "&hourly=temperature_2m,weather_code,precipitation_probability,is_day"
      + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
      + "&timezone=Europe%2FMadrid&forecast_days=4";
    pedir(url, function (j) { guardar("tiempo", j); pintarTiempo(j, false); },
      function () { var c = leer("tiempo"); if (c) pintarTiempo(c, true); else $("tiempo").innerHTML = '<p class="vacio">No se ha podido cargar el tiempo.</p>'; });
  }

  function pintarTiempo(j, viejo) {
    var c = j.current, h = j.hourly, dd = j.daily, i, html;
    if (!c || !h || !dd) return;
    var ic = wmo(c.weather_code, c.is_day);
    html = '<div class="etq">El tiempo en ' + esc(CONFIG.lugar) + (viejo ? " · sin conexión" : "") + "</div>"
      + '<div class="ahora"><span class="ico">' + ic[0] + '</span><span class="temp">' + Math.round(c.temperature_2m) + "°</span>"
      + '<span class="desc"><b>' + esc(ic[1]) + "</b>Sensación " + Math.round(c.apparent_temperature) + "° · Viento "
      + Math.round(c.wind_speed_10m) + " km/h<br>Humedad " + Math.round(c.relative_humidity_2m) + " %</span></div>";

    // Próximas horas, de 3 en 3, desde la hora actual.
    var ahora = Date.now(), primera = 0;
    for (i = 0; i < h.time.length; i++) { if (fechaLocal(h.time[i]).getTime() + 60 * MIN > ahora) { primera = i + 1; break; } }
    html += '<div class="horas">';
    for (var k = 0; k < 5 && primera + k * 3 < h.time.length; k++) {
      i = primera + k * 3;
      var p = h.precipitation_probability ? h.precipitation_probability[i] : null;
      html += "<div><small>" + fechaLocal(h.time[i]).getHours() + ":00</small><span>" + wmo(h.weather_code[i], h.is_day ? h.is_day[i] : 1)[0]
        + "</span><b>" + Math.round(h.temperature_2m[i]) + "°</b>" + (p >= 20 ? "<em>💧" + p + " %</em>" : "<em>&nbsp;</em>") + "</div>";
    }
    html += '</div><div class="dias">';
    for (i = 0; i < dd.time.length && i < 4; i++) {
      var f = fechaLocal(dd.time[i]), nom = i === 0 ? "Hoy" : i === 1 ? "Mañana" : DIAS[f.getDay()].charAt(0).toUpperCase() + DIAS[f.getDay()].slice(1);
      var pp = dd.precipitation_probability_max ? dd.precipitation_probability_max[i] : null;
      html += '<div><span class="i">' + wmo(dd.weather_code[i], 1)[0] + '</span><span class="d">' + nom + '</span><span class="t">'
        + Math.round(dd.temperature_2m_max[i]) + "°<i>" + Math.round(dd.temperature_2m_min[i]) + "°</i></span><em>"
        + (pp >= 20 ? pp + " %" : "") + "</em></div>";
    }
    $("tiempo").innerHTML = html + "</div>";
  }

  /* ---------------- liturgia (la misma hoja que «Hoy» de Seminarium) ---------------- */
  // lit: la hoja de la semana y el día elegido en el selector (null = hoy). A los 2 min sin tocar vuelve a hoy.
  var lit = { hoja: null, origen: "", viejo: false, elegido: null, vuelta: null };

  // Manda la hoja publicada por el encargado (hoja de Google); si no hay, la de hoy.json (revisada o borrador).
  function cargarLiturgia() {
    var semana = domingoDe(new Date());
    pedir(CONFIG.hoyJson + "?t=" + Date.now(), function (base) {
      var deBase = base && base.semanas && base.semanas[semana];
      if (!base || !base.publicacion_url) { usarHoja(deBase, deBase && deBase.revisada ? "revisada" : "borrador"); return; }
      pedir(base.publicacion_url + "?semana=" + encodeURIComponent(semana), function (p) {
        if (p && p.hoja && p.hoja.dias) usarHoja(p.hoja, "publicada"); else usarHoja(deBase, deBase && deBase.revisada ? "revisada" : "borrador");
      }, function () { usarHoja(deBase, deBase && deBase.revisada ? "revisada" : "borrador"); });
    }, function () {
      var c = leer("liturgia");
      if (c && c.semana === semana) { lit.hoja = c.hoja; lit.origen = c.origen; lit.viejo = true; pintarLiturgia(); }
      else if (!lit.hoja) $("liturgia").innerHTML = '<p class="vacio">No se ha podido cargar la liturgia.</p>';
    });
    function usarHoja(hoja, origen) {
      if (hoja) guardar("liturgia", { semana: semana, hoja: hoja, origen: origen });
      lit.hoja = hoja; lit.origen = origen; lit.viejo = false;
      pintarLiturgia();
    }
  }

  function sinNumero(t) {
    var m = /^\s*(\d{1,3})\s*·\s*/.exec(t || "");
    return m ? esc(t.slice(m[0].length)) + ' <span class="n">(n.º ' + m[1] + ")</span>" : esc(t);
  }
  function fila(k, v, html) { return v ? "<p><span>" + k + ":</span> " + (html ? v : esc(v)) + "</p>" : ""; }

  /* Botones de los días de la hoja (lunes a sábado). */
  function selectorDias(hoja, elegido, hoy) {
    var h = '<div class="dias-sel">';
    for (var i = 0; i < hoja.dias.length; i++) {
      var f = hoja.dias[i].fecha, d = fechaLocal(f);
      h += '<button type="button" data-fecha="' + esc(f) + '" class="' + (f === elegido ? "sel" : "") + (f === hoy ? " hoy" : "") + '">'
        + "<small>" + DIAS[d.getDay()].slice(0, 3).toUpperCase() + "</small><b>" + d.getDate() + "</b></button>";
    }
    return h + "</div>";
  }

  function pintarLiturgia() {
    var caja = $("liturgia"), hoja = lit.hoja, hoy = iso(new Date()), elegido = lit.elegido || hoy, d = null, i;
    if (hoja && hoja.dias) for (i = 0; i < hoja.dias.length; i++) if (hoja.dias[i].fecha === elegido) d = hoja.dias[i];
    if (!hoja || !hoja.dias || !hoja.dias.length) {
      caja.className = "liturgia caja";
      caja.innerHTML = '<div class="etq">Liturgia del día</div><p class="vacio">Aún no hay hoja para esta semana.</p>';
      return;
    }
    var tp = hoja.tiempo ? (hoja.tiempo === "Ordinario" ? "Tiempo ordinario" : "Tiempo de " + hoja.tiempo) : "";
    var df = fechaLocal(elegido);
    var titulo = elegido === hoy ? "Liturgia de hoy" : "Liturgia del " + DIAS[df.getDay()] + " " + df.getDate();
    var html = '<div class="lit-cab"><div class="etq">' + titulo + (tp ? " · " + esc(tp) : "") + (hoja.salterio ? " · Salterio " + esc(hoja.salterio) : "")
      + "</div>" + selectorDias(hoja, elegido, hoy) + "</div>";
    if (!d) {
      caja.className = "liturgia caja";
      caja.innerHTML = html + '<p class="vacio">Hoy es domingo: la hoja de la semana empieza mañana. Toca un día para verlo.</p>';
      return;
    }
    html += "<h2>" + esc(d.celebracion) + "</h2>"
      + '<div class="sub"><span class="punto"></span>Color ' + esc(d.color || "—") + "</div><div class=\"lbloques\">";
    if (d.laudes) {
      html += '<div class="lb"><h3>' + (d.laudes_con_eucaristia && d.eucaristia ? "Laudes y Eucaristía" : "Laudes") + "</h3>"
        + fila("Himno", d.laudes.himno) + fila("Salmodia", d.laudes.salmodia) + fila("Benedictus", d.laudes.benedictus) + "</div>";
    }
    if (d.eucaristia) {
      html += '<div class="lb"><h3>Eucaristía</h3>' + fila("Formulario", d.eucaristia.formulario) + fila("Prefacio", d.eucaristia.prefacio) + "</div>";
    }
    if (d.cantos && (d.cantos.entrada || d.cantos.ofertorio || d.cantos.comunion)) {
      html += '<div class="lb"><h3>Cantos</h3>' + fila("Entrada", d.cantos.entrada && sinNumero(d.cantos.entrada), 1)
        + fila("Ofertorio", d.cantos.ofertorio && sinNumero(d.cantos.ofertorio), 1) + fila("Comunión", d.cantos.comunion && sinNumero(d.cantos.comunion), 1) + "</div>";
    }
    if (d.visperas) {
      html += '<div class="lb"><h3>' + (d.visperas.de ? "I Vísperas" : "Vísperas") + "</h3>" + fila("De", d.visperas.de)
        + fila("Himno", d.visperas.himno) + fila("Salmodia", d.visperas.salmodia) + fila("Magnificat", d.visperas.magnificat) + "</div>";
    }
    html += "</div>";
    var aviso = lit.origen === "borrador" ? "Borrador: el encargado aún no ha publicado la hoja de esta semana." : "";
    if (lit.viejo) aviso += (aviso ? " " : "") + "Sin conexión: última copia guardada.";
    if (aviso) html += '<div class="aviso">' + aviso + "</div>";
    caja.className = "liturgia caja c-" + (d.color || "");
    caja.innerHTML = html;
    var punto = caja.querySelector(".punto");
    var colores = { verde: "#4f8a5b", rojo: "#b3322f", morado: "#70448f", rosa: "#d78aa6", blanco: "#e8dfc6", azul: "#4a6fa5" };
    if (punto && colores[d.color]) punto.style.background = colores[d.color];
    encajar(caja);
  }

  function elegirDia(ev) {
    var b = cercano(ev.target, "button");
    if (!b || !b.getAttribute("data-fecha")) return;
    var f = b.getAttribute("data-fecha");
    lit.elegido = f === iso(new Date()) ? null : f;
    clearTimeout(lit.vuelta);
    if (lit.elegido) lit.vuelta = setTimeout(function () { lit.elegido = null; pintarLiturgia(); }, 2 * MIN);
    pintarLiturgia();
  }

  /* closest() no existe en Safari 10. */
  function cercano(el, etiqueta) {
    while (el && el.nodeType === 1) { if (el.tagName.toLowerCase() === etiqueta) return el; el = el.parentNode; }
    return null;
  }

  /* Si la hoja de un día no cabe (solemnidades con mucho texto), se reduce un poco la letra. */
  function encajar(caja) {
    var t = 1, tit = caja.querySelector("h2");
    caja.style.fontSize = "";
    for (var n = 0; n < 8 && caja.scrollHeight > caja.clientHeight + 1; n++) {
      t -= 0.06;
      var ps = caja.querySelectorAll(".lb p");
      for (var i = 0; i < ps.length; i++) ps[i].style.fontSize = Math.round(18 * t) + "px";
      if (tit) tit.style.fontSize = Math.round(38 * t) + "px";
    }
  }

  /* ---------------- lavadoras (misma hoja de Google que el módulo Lavadoras) ---------------- */
  // Lo carga index.html desde ../app_seminarium/lavadoras-datos.js (la misma lista de máquinas que Seminarium).
  var LD = typeof LAVADORAS_DATOS !== "undefined" ? LAVADORAS_DATOS : null;
  var lav = { maquinas: null, desfase: 0, viejo: false, enviando: false };

  // Copia en ES5 de Lavadoras.estado() (lavadoras.js): mismas reglas.
  function estadoLavadora(reg, ahora) {
    if (!reg || !reg.fin || reg.sacada) return { estado: "libre" };
    var fin = Date.parse(reg.fin), inicio = Date.parse(reg.inicio);
    if (isNaN(fin)) return { estado: "libre" };
    var e = { quien: reg.quien || "", programa: reg.programa || "", inicio: inicio, fin: fin };
    if (ahora < fin) {
      var total = fin - (isNaN(inicio) ? fin : inicio);
      e.estado = "en_marcha";
      e.faltan = Math.ceil((fin - ahora) / MIN);
      e.progreso = total > 0 ? Math.min(1, Math.max(0, (ahora - inicio) / total)) : 0;
      return e;
    }
    var desde = Math.floor((ahora - fin) / MIN);
    if (desde >= (LD.libre_tras_horas || 6) * 60) return { estado: "libre" };
    var aviso = LD.aviso_ropa_dentro === undefined || LD.aviso_ropa_dentro === null ? 15 : LD.aviso_ropa_dentro;
    e.estado = desde >= aviso ? "ropa_dentro" : "terminada";
    e.desde = desde;
    e.progreso = 1;
    return e;
  }

  function recibirLav(j) {
    if (!j || !j.maquinas) return false;
    var server = Date.parse(j.ahora);
    lav.desfase = isNaN(server) ? 0 : server - Date.now();   // la cuenta atrás va con la hora del servidor
    lav.maquinas = j.maquinas; lav.viejo = false;
    guardar("lavadoras", j);
    return true;
  }

  function cargarLavadoras() {
    if (!LD || !LD.script_url || lav.enviando) return;
    pedir(LD.script_url + "?t=" + Date.now(), function (j) {
      if (lav.enviando) return;   // llegó tarde: manda lo que devuelva el envío
      if (recibirLav(j)) { pintarLavadoras(); if (ficha.id && !ficha.paso) pintarFicha(); }
    }, function () {
      if (!lav.maquinas) { var c = leer("lavadoras"); if (c && c.maquinas) lav.maquinas = c.maquinas; }
      lav.viejo = true;
      pintarLavadoras();
    });
  }

  /* Guardar en la hoja de Google. Como Seminarium: POST con texto plano (sin CORS previo); el script
     contesta con el estado nuevo de todas las máquinas. */
  function enviarLav(cuerpo, ok) {
    var x = new XMLHttpRequest();
    lav.enviando = true; ficha.error = ""; pintarFicha();
    x.open("POST", LD.script_url, true);
    x.setRequestHeader("Content-Type", "text/plain;charset=utf-8");
    x.timeout = 30000;
    function mal(texto) { lav.enviando = false; ficha.error = texto || "No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo."; pintarFicha(); }
    x.onload = function () {
      var r; try { r = JSON.parse(x.responseText); } catch (e) { mal(); return; }
      if (r && r.error) { mal("No se ha podido guardar (" + r.error + ")."); return; }
      lav.enviando = false;
      if (!recibirLav(r)) { mal(); return; }
      pintarLavadoras(); ok();
    };
    x.onerror = x.ontimeout = function () { mal(); };
    x.send(JSON.stringify(cuerpo));
  }

  function tambor(progreso) {
    var r = 27, l = 2 * Math.PI * r, p = Math.max(0, Math.min(1, progreso || 0));
    return '<svg class="tambor" viewBox="0 0 62 62"><circle class="anillo-fondo" cx="31" cy="31" r="' + r + '"/>'
      + (p > 0 ? '<circle class="anillo" cx="31" cy="31" r="' + r + '" stroke-dasharray="' + (l * p).toFixed(1) + " " + l.toFixed(1)
      + '" transform="rotate(-90 31 31)"/>' : "") + '<g class="gira"><circle class="tambor-ico" cx="31" cy="31" r="14"/>'
      + '<circle cx="25" cy="27" r="2.2" fill="#b3a493"/><circle cx="36" cy="34" r="1.6" fill="#b3a493"/></g></svg>';
  }

  function ahoraLav() { return Date.now() + lav.desfase; }
  function horaLav(ms) { return horaDe(ms - lav.desfase); }   // hora del servidor pasada al reloj del iPad
  function maquina(id) { for (var i = 0; i < LD.maquinas.length; i++) if (LD.maquinas[i].id === id) return LD.maquinas[i]; return null; }
  function estadoDe(id) { return lav.maquinas ? estadoLavadora(lav.maquinas[id], ahoraLav()) : { estado: "cargando" }; }

  function pintarLavadoras() {
    var caja = $("lavadoras");
    if (!LD || !LD.script_url) { caja.innerHTML = ""; return; }
    var html = "";
    for (var i = 0; i < LD.maquinas.length; i++) {
      var m = LD.maquinas[i], e = estadoDe(m.id);
      var est, det;
      if (e.estado === "cargando") { est = "…"; det = "Cargando"; }
      else if (e.estado === "libre") { est = "Libre"; det = "Toca para poner una colada"; }
      else if (e.estado === "en_marcha") { est = "Acaba " + horaLav(e.fin); det = esc(e.quien) + " · quedan " + duracion(e.faltan); }
      else if (e.estado === "terminada") { est = "Terminada"; det = "Ropa de " + esc(e.quien) + (e.desde ? " · hace " + duracion(e.desde) : ""); }
      else { est = "Ropa dentro"; det = esc(e.quien) + " · acabó a las " + horaLav(e.fin); }
      html += '<div class="lav caja ' + e.estado + '" data-maquina="' + esc(m.id) + '">' + tambor(e.estado === "libre" ? 0 : e.progreso)
        + '<div class="info"><div class="nombre">' + esc(m.nombre) + '</div><div class="estado">' + est + '</div><div class="det">' + det + "</div></div></div>";
    }
    caja.innerHTML = html;
    $("pie").textContent = lav.viejo ? "Lavadoras sin conexión: último estado conocido." : "";
  }

  /* ---- ficha de una lavadora (ventana encima del panel): poner colada, «Ya la he sacado», corregir ----
     El iPad lo usa todo el mundo, así que no recuerda quién eres: al poner una colada se elige el nombre
     (los de Tareas, ../app_seminarium/tareas-datos.js). En marcha, solo quien la puso puede darla por
     acabada o corregirla, como en Seminarium: el botón dice «Soy …». A los 60 s sin tocar se cierra. */
  var ficha = { id: null, paso: "", quien: "", minutos: 60, error: "", cierre: null };
  var PERSONAS = (typeof TAREAS_DATOS !== "undefined" && TAREAS_DATOS.personas ? TAREAS_DATOS.personas.slice() : [])
    .sort(function (a, b) { return a.localeCompare(b, "es"); });

  function abrirFicha(id) {
    var d = leer("duracion");
    ficha = { id: id, paso: "", quien: "", minutos: d >= 1 && d <= 600 ? d : 60, error: "", cierre: null };
    pintarFicha();
  }
  function cerrarFicha() { clearTimeout(ficha.cierre); ficha.id = null; pintarFicha(); }
  function vigilarCierre() { clearTimeout(ficha.cierre); ficha.cierre = setTimeout(function () { if (!lav.enviando) cerrarFicha(); }, MIN); }

  function pintarFicha() {
    var capa = $("ficha");
    if (!ficha.id) { capa.style.display = "none"; capa.innerHTML = ""; return; }
    var m = maquina(ficha.id), e = estadoDe(ficha.id), h = "", q = esc(e.quien);
    h += '<div class="ficha caja ' + e.estado + '"><button type="button" class="cerrar" data-accion="cerrar" aria-label="Cerrar">×</button>'
      + "<h2>" + esc(m.nombre) + "</h2>";
    if (e.estado === "libre") h += '<p class="fest">Libre ahora mismo.</p>';
    else if (e.estado === "en_marcha") h += '<p class="fest">La ha puesto <b>' + q + "</b> · acaba a las <b>" + horaLav(e.fin) + "</b>, quedan " + duracion(e.faltan) + ".</p>";
    else if (e.estado === "terminada" || e.estado === "ropa_dentro") h += '<p class="fest">Ropa de <b>' + q + "</b> · acabó a las " + horaLav(e.fin) + (e.desde ? ", hace " + duracion(e.desde) : "") + ".</p>";
    if (ficha.error) h += '<p class="ferror">' + esc(ficha.error) + "</p>";

    if (ficha.paso === "poner") h += htmlPoner(e);
    else {
      var b = [];
      if (e.estado === "en_marcha") {
        b.push('<button type="button" class="btn" data-accion="sacar">Soy ' + q + ": ya ha acabado</button>");
        b.push('<button type="button" class="btn" data-accion="corregir">Soy ' + q + ": corregir</button>");
        h += '<p class="suave">Solo ' + q + " puede darla por acabada o corregirla.</p>";
      } else {
        if (e.estado !== "libre") b.push('<button type="button" class="btn" data-accion="sacar">Ya la he sacado</button>');
        b.push('<button type="button" class="btn primario" data-accion="poner">Poner colada</button>');
      }
      h += '<div class="botones">' + b.join("") + "</div>";
    }
    capa.innerHTML = h + "</div>";
    capa.style.display = "block";
    vigilarCierre();
  }

  function htmlPoner(e) {
    var h = '<h3>¿Quién eres?</h3><div class="nombres">';
    var fija = ficha.corrige ? e.quien : "";   // al corregir, la colada sigue siendo de quien la puso
    for (var i = 0; i < PERSONAS.length; i++) {
      var n = PERSONAS[i];
      if (fija && n !== fija) continue;
      h += '<button type="button" data-quien="' + esc(n) + '" class="' + (ficha.quien === n ? "sel" : "") + '">' + esc(n) + "</button>";
    }
    h += '</div><h3>' + (ficha.corrige ? "¿Cuánto le queda?" : "¿Cuánto dura el programa?") + "</h3>"
      + '<div class="dur">'
      + '<button type="button" data-mas="-10">−10</button><button type="button" data-mas="-1">−1</button>'
      + '<span class="dur-val">' + duracion(ficha.minutos) + "</span>"
      + '<button type="button" data-mas="1">+1</button><button type="button" data-mas="10">+10</button></div>'
      + '<div class="rapidos">';
    var r = [30, 45, 60, 90, 120];
    for (i = 0; i < r.length; i++) h += '<button type="button" data-min="' + r[i] + '" class="' + (ficha.minutos === r[i] ? "sel" : "") + '">' + duracion(r[i]) + "</button>";
    h += '</div><p class="acaba">Acabará a las <b>' + horaLav(ahoraLav() + ficha.minutos * MIN) + "</b></p>"
      + '<div class="botones"><button type="button" class="btn primario" data-accion="empezar"' + (lav.enviando || !ficha.quien ? " disabled" : "") + ">"
      + (lav.enviando ? "Guardando…" : !ficha.quien ? "Elige tu nombre" : ficha.corrige ? "Guardar" : "Empezar") + "</button>"
      + '<button type="button" class="btn" data-accion="volver">Cancelar</button></div>';
    return h;
  }

  function tocarFicha(ev) {
    if (ev.target === $("ficha")) { cerrarFicha(); return; }   // tocar fuera de la ventana la cierra
    var b = cercano(ev.target, "button");
    if (!b || lav.enviando) return;
    var e = estadoDe(ficha.id), acc = b.getAttribute("data-accion");
    if (acc === "cerrar") { cerrarFicha(); return; }
    if (acc === "poner") { ficha.paso = "poner"; ficha.corrige = false; ficha.quien = ""; ficha.error = ""; }
    else if (acc === "corregir") { ficha.paso = "poner"; ficha.corrige = true; ficha.quien = e.quien; ficha.minutos = Math.max(1, e.faltan || 1); ficha.error = ""; }
    else if (acc === "volver") { ficha.paso = ""; ficha.error = ""; }
    else if (acc === "sacar") {
      enviarLav({ accion: "sacar", maquina: ficha.id, quien: e.quien || "" }, cerrarFicha);
      return;
    } else if (acc === "empezar") {
      if (!ficha.quien) return;
      // Si mientras tanto la ha puesto otro, no se le pisa.
      if (e.estado === "en_marcha" && e.quien !== ficha.quien) { ficha.paso = ""; ficha.error = "La acaba de poner " + e.quien + "."; pintarFicha(); return; }
      guardar("duracion", ficha.minutos);
      enviarLav({ accion: "poner", maquina: ficha.id, quien: ficha.quien, programa: "", minutos: ficha.minutos }, cerrarFicha);
      return;
    } else if (b.getAttribute("data-quien")) ficha.quien = b.getAttribute("data-quien");
    else if (b.getAttribute("data-mas")) ficha.minutos = Math.max(1, Math.min(600, ficha.minutos + Number(b.getAttribute("data-mas"))));
    else if (b.getAttribute("data-min")) ficha.minutos = Number(b.getAttribute("data-min"));
    pintarFicha();
  }


  /* ---------------- modo estudio (pomodoro) ----------------
     Botón del reloj (arriba a la derecha de la columna izquierda). Estudio 25 min, descanso 5, y cada 4
     pomodoros un descanso largo de 15; todo ajustable. Al acabar cada fase suena un aviso, la pantalla
     destella y empieza sola la siguiente. Se guarda en el iPad (si se recarga, sigue donde iba). */
  var POMO_DEF = { estudio: 25, corto: 5, largo: 15, cada: 4 };
  var FASES = { estudio: "Estudio", corto: "Descanso", largo: "Descanso largo" };

  // Pura (se prueba en Node): el estado después de que pasen las fases que hayan acabado hasta «ahora».
  // est: { fase, hechos (pomodoros terminados), fin (ms, si corre), resto (ms, si está en pausa) }
  function avanzarPomodoro(est, cfg, ahora) {
    var e = { fase: est.fase, hechos: est.hechos, fin: est.fin, resto: est.resto }, cambios = 0;
    while (e.fin && e.fin <= ahora && cambios < 50) {
      var antes = e.fin;
      if (e.fase === "estudio") { e.hechos++; e.fase = e.hechos % cfg.cada === 0 ? "largo" : "corto"; }
      else e.fase = "estudio";
      e.fin = antes + cfg[e.fase] * MIN;
      cambios++;
    }
    e.cambios = cambios;
    return e;
  }

  var pomo = null;
  function cargarPomo() {
    var p = leer("estudio") || {};
    var cfg = p.cfg || {};
    pomo = {
      activo: !!p.activo,
      cfg: { estudio: cfg.estudio || POMO_DEF.estudio, corto: cfg.corto || POMO_DEF.corto, largo: cfg.largo || POMO_DEF.largo, cada: cfg.cada || POMO_DEF.cada },
      fase: p.fase || "estudio", hechos: p.hechos || 0, fin: p.fin || null,
      resto: p.resto || null, ajustes: false, destello: 0
    };
    if (!pomo.fin && !pomo.resto) pomo.resto = pomo.cfg[pomo.fase] * MIN;
  }
  function guardarPomo() {
    guardar("estudio", { activo: pomo.activo, cfg: pomo.cfg, fase: pomo.fase, hechos: pomo.hechos, fin: pomo.fin, resto: pomo.resto });
  }

  /* Sonido: Safari de iOS solo deja sonar audio después de un toque, así que se «desbloquea» al tocar
     cualquier botón del modo estudio. Con el interruptor de silencio del iPad puesto no suena. */
  var audio = null;
  function desbloquearAudio() {
    if (audio) return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      audio = new Ctx();
      var b = audio.createBuffer(1, 1, 22050), s = audio.createBufferSource();
      s.buffer = b; s.connect(audio.destination); s.start ? s.start(0) : s.noteOn(0);
    } catch (e) { audio = null; }
  }
  function pitar(fase) {
    if (!audio) return;
    // Tres notas: subiendo al empezar a estudiar, bajando al empezar el descanso.
    var notas = fase === "estudio" ? [523, 659, 784] : [784, 659, 523];
    for (var i = 0; i < notas.length; i++) {
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.32;
      o.type = "sine"; o.frequency.value = notas[i];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); g.connect(audio.destination);
      if (o.start) { o.start(t); o.stop(t + 0.3); } else { o.noteOn(t); o.noteOff(t + 0.3); }
    }
  }

  function restante() { return pomo.fin ? Math.max(0, pomo.fin - Date.now()) : pomo.resto; }
  function mmss(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m + ":" + dos(s % 60); }

  function tickPomo() {
    if (!pomo || !pomo.activo) return;
    if (pomo.fin) {
      var e = avanzarPomodoro(pomo, pomo.cfg, Date.now());
      if (e.cambios) {
        pomo.fase = e.fase; pomo.hechos = e.hechos; pomo.fin = e.fin;
        guardarPomo(); pitar(pomo.fase); pomo.destello = Date.now();
        pintarEstudio(); return;
      }
    }
    var t = $("pomo-t");
    if (!t) { pintarEstudio(); return; }
    var r = restante(), total = pomo.cfg[pomo.fase] * MIN;
    t.textContent = mmss(r);
    var an = $("pomo-anillo");
    if (an) an.setAttribute("stroke-dasharray", (ANILLO * (1 - r / total)).toFixed(1) + " " + ANILLO.toFixed(1));
    $("pomo-hora").textContent = new Date().getHours() + ":" + dos(new Date().getMinutes());
    var cuerpo = $("estudio");
    var dest = pomo.destello && Date.now() - pomo.destello < 4000;
    if (dest !== /destello/.test(cuerpo.className)) cuerpo.className = "estudio f-" + pomo.fase + (dest ? " destello" : "");
  }
  var ANILLO = 2 * Math.PI * 140;

  function pintarEstudio() {
    var caja = $("estudio");
    if (!pomo.activo) { caja.style.display = "none"; caja.innerHTML = ""; return; }
    var c = pomo.cfg, r = restante(), total = c[pomo.fase] * MIN, corre = !!pomo.fin, i;
    var dest = pomo.destello && Date.now() - pomo.destello < 4000;
    var puntos = "", enCiclo = pomo.hechos % c.cada;
    for (i = 0; i < c.cada; i++) puntos += '<i class="' + (i < enCiclo ? "hecho" : i === enCiclo && pomo.fase === "estudio" ? "ahora" : "") + '"></i>';
    var h = '<div class="est-cab"><span class="est-titulo">Modo estudio</span><span class="est-hora" id="pomo-hora"></span>'
      + '<button type="button" class="btn" data-p="salir">Salir</button></div>'
      + '<div class="est-cuerpo"><div class="est-reloj"><svg viewBox="0 0 320 320" aria-hidden="true">'
      + '<circle class="pf" cx="160" cy="160" r="140"/><circle class="pa" id="pomo-anillo" cx="160" cy="160" r="140" transform="rotate(-90 160 160)"'
      + ' stroke-dasharray="' + (ANILLO * (1 - r / total)).toFixed(1) + " " + ANILLO.toFixed(1) + '"/></svg>'
      + '<div class="est-dentro"><div class="est-fase">' + FASES[pomo.fase] + '</div><div class="est-t" id="pomo-t">' + mmss(r) + "</div>"
      + '<div class="est-estado">' + (corre ? "Acaba a las " + horaDe(pomo.fin) : "En pausa") + "</div></div></div>"
      + '<div class="est-lado"><div class="est-puntos">' + puntos + '</div><p class="est-cuenta">' + pomo.hechos
      + (pomo.hechos === 1 ? " pomodoro hecho" : " pomodoros hechos") + "</p>"
      + '<div class="botones"><button type="button" class="btn primario grande" data-p="marcha">' + (corre ? "Pausa" : r < total ? "Seguir" : "Empezar") + "</button></div>"
      + '<div class="botones"><button type="button" class="btn" data-p="saltar">Saltar fase</button><button type="button" class="btn" data-p="reiniciar">Reiniciar</button>'
      + '<button type="button" class="btn" data-p="ajustes">' + (pomo.ajustes ? "Cerrar ajustes" : "Ajustes") + "</button></div>";
    if (pomo.ajustes) {
      h += '<div class="est-ajustes">' + filaAjuste("estudio", "Estudio", "min") + filaAjuste("corto", "Descanso", "min")
        + filaAjuste("largo", "Descanso largo", "min") + filaAjuste("cada", "Descanso largo cada", "") + "</div>";
    } else {
      h += '<p class="est-nota">' + c.estudio + " min de estudio, " + c.corto + " de descanso y " + c.largo + " de descanso largo cada " + c.cada
        + ". Al acabar cada fase suena un aviso y empieza la siguiente.</p>";
    }
    h += "</div></div>";
    caja.className = "estudio f-" + pomo.fase + (dest ? " destello" : "");
    caja.innerHTML = h;
    caja.style.display = "block";
    $("pomo-hora").textContent = new Date().getHours() + ":" + dos(new Date().getMinutes());
  }
  function filaAjuste(k, txt, ud) {
    return '<div class="aj"><span>' + txt + '</span><button type="button" data-aj="' + k + '" data-d="-1">−</button><b>' + pomo.cfg[k]
      + (ud ? " " + ud : "") + '</b><button type="button" data-aj="' + k + '" data-d="1">+</button></div>';
  }

  function tocarEstudio(ev) {
    var b = cercano(ev.target, "button");
    if (!b) return;
    desbloquearAudio();
    var p = b.getAttribute("data-p"), aj = b.getAttribute("data-aj"), c = pomo.cfg;
    if (p === "salir") {   // salir pausa el temporizador; al volver sigue donde iba
      if (pomo.fin) pomo.resto = restante();
      pomo.fin = null; pomo.activo = false;
    }
    else if (p === "marcha") {
      if (pomo.fin) { pomo.resto = restante(); pomo.fin = null; }
      else { pomo.fin = Date.now() + (pomo.resto || c[pomo.fase] * MIN); pomo.resto = null; }
    } else if (p === "saltar") {
      var corria = !!pomo.fin;
      if (pomo.fase === "estudio") { pomo.hechos++; pomo.fase = pomo.hechos % c.cada === 0 ? "largo" : "corto"; } else pomo.fase = "estudio";
      if (corria) { pomo.fin = Date.now() + c[pomo.fase] * MIN; pomo.resto = null; } else pomo.resto = c[pomo.fase] * MIN;
    } else if (p === "reiniciar") { pomo.fase = "estudio"; pomo.hechos = 0; pomo.fin = null; pomo.resto = c.estudio * MIN; }
    else if (p === "ajustes") pomo.ajustes = !pomo.ajustes;
    else if (aj) {
      var lim = { estudio: [5, 90], corto: [1, 30], largo: [5, 60], cada: [2, 8] }[aj], paso = aj === "cada" ? 1 : aj === "corto" ? 1 : 5;
      c[aj] = Math.max(lim[0], Math.min(lim[1], c[aj] + Number(b.getAttribute("data-d")) * paso));
      if (!pomo.fin && aj === pomo.fase) pomo.resto = c[pomo.fase] * MIN;   // en pausa, la fase actual empieza con la duración nueva
    }
    guardarPomo(); pintarEstudio();
  }
  function abrirEstudio() { desbloquearAudio(); pomo.activo = true; guardarPomo(); pintarEstudio(); }

  /* En Node (scripts/probar_panel.js) solo se exportan las funciones, sin pantalla. */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { avanzarPomodoro: avanzarPomodoro, estadoLavadora: estadoLavadora, fechaLocal: fechaLocal, domingoDe: domingoDe, wmo: wmo, duracion: duracion };
    return;
  }

  /* ---------------- arranque ---------------- */
  aplicarTema(tema());
  $("btn-tema").addEventListener("click", cambiarTema);
  cargarPomo();
  $("btn-estudio").addEventListener("click", abrirEstudio);
  $("estudio").addEventListener("click", tocarEstudio);
  pintarEstudio();
  setInterval(tickPomo, 250);
  pintarReloj();
  setInterval(pintarReloj, 1000);
  cargarTiempo(); setInterval(cargarTiempo, CONFIG.cadaTiempo);
  cargarLiturgia(); setInterval(cargarLiturgia, CONFIG.cadaLiturgia);
  $("liturgia").addEventListener("click", elegirDia);
  $("lavadoras").addEventListener("click", function (ev) {
    var el = ev.target;
    while (el && el !== this && !(el.getAttribute && el.getAttribute("data-maquina"))) el = el.parentNode;
    if (el && el !== this && lav.maquinas) abrirFicha(el.getAttribute("data-maquina"));
  });
  $("ficha").addEventListener("click", tocarFicha);
  pintarLavadoras(); cargarLavadoras();
  setInterval(cargarLavadoras, CONFIG.cadaLavadoras);
  setInterval(function () { pintarLavadoras(); if (ficha.id && !ficha.paso) pintarFicha(); }, 15000);   // la cuenta atrás avanza sola
  // Al volver a la pantalla (p. ej. tras bloquear el iPad), todo al día de inmediato.
  setTimeout(mirarVersion, 25000); setInterval(mirarVersion, 5 * MIN);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) mirarVersion();
    if (!document.hidden) { cargarLavadoras(); cargarTiempo(); cargarLiturgia(); }
  });
})();
