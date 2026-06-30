/**
 * Optimus CUPS — Rellenar "Fecha Finalización" (col J) de la hoja OFERTAS
 * consultando cada CUPS (col E) en el SIPS de optimusenergia.app.
 *
 * Fuente: API de tu propio CRM (api.iberdesa.app). Devuelve directamente
 * "fechaultimocambiocomercializador". SIN código 2FA, SIN portal monitorizado.
 *
 * INSTALACIÓN (una vez):
 *   1. Abre la Google Sheet -> Extensiones -> Apps Script.
 *   2. Pega este archivo (o crea un archivo nuevo y pégalo). Guarda.
 *   3. Recarga la hoja. Aparece el menú "Optimus CUPS" arriba.
 *   4. Menú -> "Configurar token" y pega el token:
 *        - En el CRM (optimusenergia.app), F12 -> Application -> Local Storage
 *          -> clave "it" -> copia su valor.
 *        - Ese token no caduca; solo cámbialo si algún día deja de funcionar.
 *   5. Menú -> "Probar conexión" (comprueba que Google llega a la API).
 *   6. Menú -> "Rellenar Fechas Finalización".
 *
 * Regla de fecha: si el año es anterior al actual, se mantiene día/mes y se
 * pone el año actual (p. ej. 31/05/2021 -> 31/05/2026).
 */

// ===== Ajustes (cámbialos solo si la hoja es distinta) =====
var SHEET_NAME     = 'OFERTAS';
var COL_CUPS       = 5;    // E
var COL_FECHA      = 10;   // J
var FIRST_DATA_ROW = 2;    // fila 1 = cabecera
var API_URL        = 'https://api.iberdesa.app/rpc/budget.get_sips_by_cups?batch=1';
var BATCH          = 60;   // CUPS por llamada
var MARK_NO_DATA   = 'SIN DATO';
var BUMP_PAST_YEAR = true; // año pasado -> año actual

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Optimus CUPS')
    .addItem('Rellenar Fechas Finalización', 'rellenarFechas')
    .addItem('Probar conexión', 'probarConexion')
    .addItem('Configurar token', 'configurarToken')
    .addToUi();
}

function configurarToken() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt(
    'Token Optimus',
    'Pega el token (CRM optimusenergia.app -> F12 -> Application -> Local Storage -> clave "it"):',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var t = (r.getResponseText() || '').trim();
  if (!t) { ui.alert('Token vacío.'); return; }
  PropertiesService.getScriptProperties().setProperty('IBERDESA_TOKEN', t);
  ui.alert('Token guardado.');
}

function getToken_() {
  var t = PropertiesService.getScriptProperties().getProperty('IBERDESA_TOKEN');
  if (!t) throw new Error('No hay token. Usa "Configurar token" primero.');
  return t;
}

function normCups_(c) {
  c = (c == null ? '' : c).toString().trim().toUpperCase();
  return c.length === 22 ? c.slice(0, 20) : c;
}
function looksCups_(c) { return /^ES\d{16}[A-Z]{2}[0-9A-Z]{0,2}$/.test(c); }

/** Consulta un lote de CUPS. Devuelve { cups20: 'YYYY-MM-DD' | null }. */
function fetchSips_(cupsList) {
  var res = UrlFetchApp.fetch(API_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'authorization': 'Bearer ' + getToken_(),
      // Imitar al navegador por si la API mira el origen (no usa cookies).
      'origin': 'https://optimusenergia.app',
      'referer': 'https://optimusenergia.app/'
    },
    payload: JSON.stringify({ '0': { cups: cupsList } }),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code === 401 || code === 403)
    throw new Error('Token inválido o sin permiso (' + code + '). Vuelve a "Configurar token".');
  if (code !== 200)
    throw new Error('La API respondió ' + code + ': ' + res.getContentText().slice(0, 200));
  var j = JSON.parse(res.getContentText());
  var data = j && j[0] && j[0].result && j[0].result.data;
  var map = {};
  if (data) {
    for (var k in data) {
      var v = data[k];
      if (v && typeof v === 'object' && v.cups20)
        map[normCups_(v.cups20)] = v.fechaultimocambiocomercializador || null;
    }
  }
  return map;
}

/** 'YYYY-MM-DD' -> 'DD/MM/YYYY' aplicando la regla del año. null si vacío. */
function fmtFecha_(iso) {
  if (!iso) return null;
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  var y = parseInt(m[1], 10), mo = m[2], d = m[3];
  var cur = new Date().getFullYear();
  if (BUMP_PAST_YEAR && y < cur) y = cur;
  return d + '/' + mo + '/' + y;
}

function probarConexion() {
  var ui = SpreadsheetApp.getUi();
  try {
    var map = fetchSips_(['ES0031102434985001NJ']);
    ui.alert('Conexión OK ✅', 'La API responde desde Google.\n\n' + JSON.stringify(map), ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('No conecta ❌', String(e) +
      '\n\nSi es un bloqueo de red (no de token), tocará un mini-programa en tu PC en vez del botón.',
      ui.ButtonSet.OK);
  }
}

function rellenarFechas() {
  var ui = SpreadsheetApp.getUi();
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sh) { ui.alert('No encuentro la hoja "' + SHEET_NAME + '".'); return; }
  var last = sh.getLastRow();
  if (last < FIRST_DATA_ROW) { ui.alert('La hoja no tiene datos.'); return; }

  var n = last - FIRST_DATA_ROW + 1;
  var cupsCol  = sh.getRange(FIRST_DATA_ROW, COL_CUPS, n, 1).getValues();
  var fechaCol = sh.getRange(FIRST_DATA_ROW, COL_FECHA, n, 1).getValues();

  var pending = [];  // { idx, cups }
  for (var i = 0; i < n; i++) {
    var cups  = normCups_(cupsCol[i][0]);
    var fecha = (fechaCol[i][0] == null ? '' : fechaCol[i][0]).toString().trim();
    if (cups && !fecha && looksCups_(cups)) pending.push({ idx: i, cups: cups });
  }
  if (!pending.length) { ui.alert('Nada pendiente: todas las filas con CUPS ya tienen fecha.'); return; }

  var go = ui.alert('Rellenar fechas',
    'Hay ' + pending.length + ' filas con CUPS y sin fecha. ¿Las relleno ahora?',
    ui.ButtonSet.YES_NO);
  if (go !== ui.Button.YES) return;

  var done = 0, nodata = 0;
  var startMs = Date.now();
  for (var b = 0; b < pending.length; b += BATCH) {
    if (Date.now() - startMs > 5 * 60 * 1000) {  // margen bajo el límite de 6 min
      sh.getRange(FIRST_DATA_ROW, COL_FECHA, n, 1).setValues(fechaCol);
      ui.alert('Pausa por tiempo', 'Rellenadas ' + done + ' (sin dato ' + nodata +
        '). Vuelve a pulsar "Rellenar" para continuar con el resto.', ui.ButtonSet.OK);
      return;
    }
    var chunk = pending.slice(b, b + BATCH);
    var map;
    try { map = fetchSips_(chunk.map(function (x) { return x.cups; })); }
    catch (e) {
      sh.getRange(FIRST_DATA_ROW, COL_FECHA, n, 1).setValues(fechaCol);
      ui.alert('Error', String(e) + '\n\n(Lo escrito hasta ahora queda guardado.)', ui.ButtonSet.OK);
      return;
    }
    for (var c = 0; c < chunk.length; c++) {
      var it = chunk[c];
      var val = fmtFecha_(map[it.cups]);  // null si no hay dato
      if (val) { fechaCol[it.idx][0] = val; done++; }
      else     { fechaCol[it.idx][0] = MARK_NO_DATA; nodata++; }
    }
    Utilities.sleep(200);  // suave con la API
  }
  // Una sola escritura de toda la columna (rápido).
  sh.getRange(FIRST_DATA_ROW, COL_FECHA, n, 1).setValues(fechaCol);
  ui.alert('Listo ✅', 'Rellenadas ' + done + ', sin dato ' + nodata +
    ', de ' + pending.length + ' pendientes.', ui.ButtonSet.OK);
}
