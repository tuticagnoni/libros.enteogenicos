/* ==========================================================
   Libros Enteogénicos — fichero, pedidos, menú y suscripción
   ========================================================== */

/* De dónde salen los libros.
   - Si FUENTE_PLANILLA tiene un link, se lee la planilla de Google Sheets
     "Catálogo Libros Enteogénicos", hoja Libros (Archivo › Compartir ›
     Publicar en la web › hoja Libros › CSV). El precio sale de la letra de
     categoriaPrecio y la hoja Precios; para un aumento se cambia solo esa hoja.
   - Si está vacío o falla, se usa libros.json del repo. */
const FUENTE_PLANILLA = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTrNjhoy_NuLpo_ZLDgasx2WWXVC4w0HtNpV8_mZJXPCMYqqhKBy1niKWw6tfpe-MayfrZASg8m2TWU/pub?gid=2129630582&single=true&output=csv';
const FUENTE_JSON = 'libros.json';

const ESCRITORIO = window.matchMedia('(min-width: 900px)');

// en el inicio se muestran solo los destacados; en catalogo.html, todos
const PAGINA = document.body.dataset.pagina || 'catalogo';
const CANTIDAD_DESTACADOS = 6;

/* WhatsApp para pedidos: número con código de país, sin + ni espacios
   (ej.: 5493415551234). Si queda vacío, no se muestra el botón. */
const WHATSAPP = '';

const SIN_MOVIMIENTO = window.matchMedia('(prefers-reduced-motion: reduce)');

const estado = {
  libros: [],
  filtro: 'Todos',
  busqueda: '',
  abierto: null,   // id del libro abierto
  reverso: false   // si la ficha abierta muestra la reseña
};

/* ---------- utilidades ---------- */
const $ = (sel) => document.querySelector(sel);

function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// los títulos del JSON traen "֍ " adelante; acá lo sacamos sin tocar los datos
function limpiarTitulo(t) {
  return String(t || '').replace(/^\s*֍\s*/, '').trim();
}

function normalizar(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// la reseña puede traer <br> y <b>; dejamos solo esas etiquetas
function resenaSegura(html) {
  const permitido = escapar(html)
    .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
    .replace(/&lt;(\/?)(b|strong|i|em)&gt;/gi, '<$1$2>');
  return permitido
    .split(/(?:<br>\s*){2,}/)
    .map((p) => `<p>${p.trim()}</p>`)
    .join('');
}

/* ---------- lectura de datos ---------- */
function parsearCSV(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  const [cabecera, ...resto] = filas.filter((f) => f.some((v) => v.trim() !== ''));
  return resto.map((f) => Object.fromEntries(cabecera.map((k, i) => [k.trim(), (f[i] ?? '').trim()])));
}

function normalizarLibro(b) {
  const tags = Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  const marcado = (v) => v === true || /^(si|sí|true|1|x)$/i.test(String(v || '').trim());
  const nuevo = marcado(b.nuevo);
  const destacado = marcado(b.destacado);
  return {
    id: String(b.id || '').trim(),
    titulo: limpiarTitulo(b.titulo),
    autor: b.autor || '',
    paginas: b.paginas || '',
    anio: b.añoPublicacion || b.anio || '',
    // sin categoría (o "Otros") el libro no lleva etiqueta ni filtro
    categoria: /^otros$/i.test(String(b.categoria || '').trim()) ? '' : String(b.categoria || '').trim(),
    resumenCorto: b.resumenCorto || '',
    resumenCompleto: b.resumenCompleto || b.resumenCorto || '',
    tags,
    imagen: b.imagen || '',
    // precio: viene de la planilla ya calculado por categoría ("$35.000"); nos quedamos con el número
    precio: Number(String(b.precio ?? '').replace(/[^\d]/g, '')) || null,
    nuevo,
    destacado
  };
}

async function cargarLibros() {
  if (FUENTE_PLANILLA) {
    try {
      const r = await fetch(FUENTE_PLANILLA, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      return parsearCSV(await r.text()).map(normalizarLibro).filter((b) => b.id && b.titulo);
    } catch (e) {
      console.warn('No se pudo leer la planilla, uso libros.json', e);
    }
  }
  const r = await fetch(FUENTE_JSON);
  const datos = await r.json();
  return datos.map(normalizarLibro).filter((b) => b.id && b.titulo);
}

function precioTexto(n) {
  return n ? `$${n.toLocaleString('es-AR')}` : '';
}

/* ---------- filtros ---------- */
function categorias() {
  const vistas = [];
  estado.libros.forEach((b) => { if (b.categoria && !vistas.includes(b.categoria)) vistas.push(b.categoria); });
  return ['Todos', ...vistas];
}

function librosVisibles() {
  if (PAGINA === 'inicio') {
    // los marcados como "destacado"; si no hay ninguno, los primeros del catálogo
    const marcados = estado.libros.filter((b) => b.destacado);
    return (marcados.length ? marcados : estado.libros).slice(0, CANTIDAD_DESTACADOS);
  }
  const q = normalizar(estado.busqueda);
  return estado.libros.filter((b) => {
    if (estado.filtro !== 'Todos' && b.categoria !== estado.filtro) return false;
    if (!q) return true;
    return normalizar([b.titulo, b.autor, b.categoria, b.tags.join(' ')].join(' ')).includes(q);
  });
}

function pintarFiltros() {
  if (!$('#filtros')) return;
  $('#filtros').innerHTML = categorias().map((c) =>
    `<button type="button" class="filtro" data-filtro="${escapar(c)}" aria-pressed="${c === estado.filtro}">${escapar(c)}</button>`
  ).join('');
}

/* ---------- ficha ---------- */
function tapaHTML(b) {
  return b.imagen
    ? `<img src="${escapar(b.imagen)}" alt="Tapa de ${escapar(b.titulo)}" loading="lazy">`
    : `<span class="ficha__sin-tapa">Tapa en preparación</span>`;
}

function fichaHTML(b, conTitulo) {
  const titulo = conTitulo ? `<h3 class="titulo-medio ficha__titulo"><a href="libro.html?id=${encodeURIComponent(b.id)}">${escapar(b.titulo)}</a></h3>` : '';
  // girar la ficha: "+ Reseña" en el frente, "× Volver" en el reverso (el + gira hasta quedar ×)
  const acciones = (reverso) => `
    <div class="ficha__acciones">
      <button type="button" class="boton boton--cta boton--chico" data-accion="pedir" data-id="${escapar(b.id)}">Pedir</button>
      <button type="button" class="ficha__girar${reverso ? ' ficha__girar--reverso' : ''}" data-accion="voltear" aria-label="${reverso ? 'Volver al frente de la ficha' : 'Leer la reseña'}">
        <span class="ficha__girar-signo" aria-hidden="true">+</span><span>${reverso ? 'Volver' : 'Reseña'}</span>
      </button>
    </div>`;

  if (estado.reverso) {
    return `
      ${conTitulo ? `<p class="etiqueta-ui" style="margin:0">Reseña</p>${titulo}` : ''}
      <div class="ficha__resena" style="margin-top:${conTitulo ? '16px' : '0'}">${resenaSegura(b.resumenCompleto)}</div>
      <a class="ficha__mas" href="libro.html?id=${encodeURIComponent(b.id)}">Ver la página del libro <span aria-hidden="true">→</span></a>
      ${acciones(true)}`;
  }

  return `
    <div class="ficha__frente">
      <a class="ficha__tapa" href="libro.html?id=${encodeURIComponent(b.id)}" aria-label="Ver la página de ${escapar(b.titulo)}">${tapaHTML(b)}</a>
      <div style="min-width:0">
        ${conTitulo ? `${b.categoria || b.nuevo ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${b.categoria ? `<span class="ficha__tema">${escapar(b.categoria)}</span>` : ''}${b.nuevo ? '<span class="sello-nuevo" style="margin:0">Nuevo</span>' : ''}</div>` : ''}${titulo}` : ''}
        <dl class="ficha__datos">
          <dt>AUTOR</dt><dd>${escapar(b.autor)}</dd>
          <dt>AÑO</dt><dd>${escapar(b.anio) || '—'}</dd>
          <dt>PÁGINAS</dt><dd>${b.paginas ? escapar(b.paginas) + ', A5' : 'A5'}</dd>
          ${b.precio ? `<dt>PRECIO</dt><dd>${precioTexto(b.precio)}</dd>` : ''}
        </dl>
        ${conTitulo || !b.categoria ? '' : `<span class="ficha__tema">${escapar(b.categoria)}</span>`}
        <a class="ficha__mas ficha__ver" href="libro.html?id=${encodeURIComponent(b.id)}">Ver el libro <span aria-hidden="true">→</span></a>
      </div>
    </div>
    ${acciones(false)}`;
}

/* ---------- mazo ---------- */
function pintarMazo() {
  if (!$('#mazo')) return;
  const lista = librosVisibles();
  const escritorio = ESCRITORIO.matches;

  // en escritorio siempre hay una ficha abierta: la primera de la lista si no hay otra
  if (escritorio && !lista.some((b) => b.id === estado.abierto)) {
    estado.abierto = lista[0]?.id ?? null;
    estado.reverso = false;
  }

  $('#fichero-vacio').hidden = lista.length > 0;
  $('#mazo').innerHTML = lista.map((b) => {
    const activo = b.id === estado.abierto;
    const atributo = escritorio ? `aria-pressed="${activo}"` : `aria-expanded="${activo}" aria-controls="ficha-${escapar(b.id)}"`;
    return `
      <li class="mazo__item${activo ? ' activo' : ''}">
        <button type="button" class="solapa" data-id="${escapar(b.id)}" ${atributo}>
          <span class="solapa__texto">${escapar(b.titulo)}</span>
          ${b.nuevo ? '<span class="sello-nuevo">Nuevo</span>' : ''}
        </button>
        ${activo && !escritorio
          ? `<div class="ficha" id="ficha-${escapar(b.id)}">${fichaHTML(b, false)}</div>`
          : '<div class="labio"></div>'}
      </li>`;
  }).join('') + (PAGINA === 'inicio' && lista.length ? `
      <li class="mazo__item mazo__item--todos">
        <a class="solapa-todos" href="catalogo.html">
          <span>Ver catálogo completo</span>
          <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true"><path d="M1 9h22M15 1l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.2"/></svg>
        </a>
        <div class="labio labio--todos"></div>
      </li>` : '');

  const elegido = lista.find((b) => b.id === estado.abierto);
  $('#panel').innerHTML = escritorio && elegido ? `<div class="ficha">${fichaHTML(elegido, true)}</div>` : '';
}

/* escritorio: cambia la ficha del costado sin rearmar la lista
   (así el hover sobre las solapas va pasando de libro sin parpadeos) */
function mostrarEnPanel(id) {
  if (estado.abierto === id) return;
  const b = librosVisibles().find((x) => x.id === id);
  if (!b) return;
  estado.abierto = id;
  estado.reverso = false;
  document.querySelectorAll('#mazo .mazo__item').forEach((li) => {
    const solapa = li.querySelector('.solapa');
    const activo = solapa.dataset.id === id;
    li.classList.toggle('activo', activo);
    solapa.setAttribute('aria-pressed', String(activo));
  });
  $('#panel').innerHTML = `<div class="ficha">${fichaHTML(b, true)}</div>`;
  animarLlegada($('#panel .ficha'));
}

// la ficha nueva entra con la animación de entrada (si hay movimiento)
function animarLlegada(ficha) {
  if (!ficha || !document.documentElement.classList.contains('mov')) return;
  ficha.classList.add('ficha--llega');
  ficha.addEventListener('animationend', () => ficha.classList.remove('ficha--llega'), { once: true });
}

/* "Ver reseña": media vuelta, se cambia la cara y termina de girar */
function voltear() {
  const cambiar = () => { estado.reverso = !estado.reverso; pintarFicha(); };
  const ficha = ESCRITORIO.matches ? $('#panel .ficha') : $('#mazo .ficha');
  if (!ficha || SIN_MOVIMIENTO.matches) { cambiar(); return; }
  ficha.classList.add('ficha--ida');
  ficha.addEventListener('animationend', () => {
    ficha.classList.remove('ficha--ida'); // en celular la ficha es la misma: si queda, vuelve a girar y desaparece
    cambiar();
    const nueva = ESCRITORIO.matches ? $('#panel .ficha') : $('#mazo .ficha');
    if (!nueva) return;
    nueva.classList.add('ficha--vuelta');
    nueva.addEventListener('animationend', () => nueva.classList.remove('ficha--vuelta'), { once: true });
  }, { once: true });
}

// rearma solo la ficha abierta (sin tocar la lista)
function pintarFicha() {
  const b = librosVisibles().find((x) => x.id === estado.abierto);
  if (!b) return;
  if (ESCRITORIO.matches) {
    $('#panel').innerHTML = `<div class="ficha">${fichaHTML(b, true)}</div>`;
  } else {
    const ficha = $('#mazo .ficha');
    if (ficha) ficha.innerHTML = fichaHTML(b, false);
  }
  document.querySelector('[data-accion="voltear"]')?.focus({ preventScroll: true });
}

// adelanta la descarga de las tapas para que al pasar de libro aparezcan al toque
function precargarTapas() {
  const lista = librosVisibles().slice(0, PAGINA === 'inicio' ? CANTIDAD_DESTACADOS : 12);
  const cargar = () => lista.forEach((b) => { if (b.imagen) { const i = new Image(); i.decoding = 'async'; i.src = b.imagen; } });
  if ('requestIdleCallback' in window) requestIdleCallback(cargar, { timeout: 2500 });
  else setTimeout(cargar, 1200);
}

function abrir(id) {
  const escritorio = ESCRITORIO.matches;
  if (escritorio) {
    mostrarEnPanel(id);
    return;
  }
  if (!escritorio && estado.abierto === id) {
    estado.abierto = null; // en celular, tocar la solapa abierta la cierra
  } else {
    estado.abierto = id;
  }
  estado.reverso = false;
  pintarMazo();
  if (!escritorio && estado.abierto) animarLlegada($('#mazo .ficha'));
  if (!escritorio && estado.abierto) {
    const solapa = document.querySelector(`.solapa[data-id="${CSS.escape(id)}"]`);
    solapa?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // devolver el foco a la solapa tocada
  document.querySelector(`.solapa[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

/* ---------- pedido (Netlify Forms) ---------- */
function abrirPedido(id) {
  const b = estado.libros.find((x) => x.id === id);
  if (!b) return;
  const precio = precioTexto(b.precio);
  $('#pedido-libro').value = `${b.titulo} — ${b.autor}${precio ? ` (${precio})` : ''}`;
  const texto = $('#pedido-libro-texto');
  texto.innerHTML = `<b>${escapar(b.titulo)}</b>de ${escapar(b.autor)}${precio ? `<span class="pedido__precio">${precio}</span>` : ''}`;
  $('#pedido-estado').textContent = '';
  const wa = $('#pedido-whatsapp');
  if (wa) {
    wa.hidden = false; // mientras no esté el número, abre WhatsApp para elegir el contacto
    const mensaje = `¡Hola! Quiero pedir el libro "${b.titulo}", de ${b.autor}${precio ? ` (${precio})` : ''}.`;
    $('#pedido-whatsapp-link').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
  }
  $('#form-pedido').hidden = false;
  const dialogo = $('#pedido');
  if (typeof dialogo.showModal === 'function') dialogo.showModal();
  else dialogo.setAttribute('open', '');
}

function cerrarPedido() {
  const dialogo = $('#pedido');
  if (typeof dialogo.close === 'function') dialogo.close();
  else dialogo.removeAttribute('open');
}

async function enviarPedido(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const estadoTxt = $('#pedido-estado');
  const boton = form.querySelector('[type="submit"]');
  boton.disabled = true;
  estadoTxt.textContent = 'Enviando…';
  try {
    const r = await fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString()
    });
    if (!r.ok) throw new Error(r.status);
    form.reset();
    estadoTxt.textContent = '¡Listo! Recibimos tu pedido y te escribimos al mail para coordinar.';
  } catch (err) {
    estadoTxt.innerHTML = 'No se pudo enviar. Escribinos a <a href="mailto:libros.enteogenicos@gmail.com">libros.enteogenicos@gmail.com</a>.';
  } finally {
    boton.disabled = false;
  }
}

/* ---------- suscripción (Google Apps Script existente) ---------- */
const URL_SUSCRIPCION = 'https://script.google.com/macros/s/AKfycbxXXc_uMO2lKoZG93ja1IIPIyM--kcKpmEC-OAUl3-s8Ueunl3KyLfKdyiGE3vaZu3T9g/exec';

function suscribir(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const email = form.querySelector('input[type="email"]').value;
  const estadoTxt = $('#suscribir-estado');
  estadoTxt.textContent = 'Enviando…';
  fetch(URL_SUSCRIPCION, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `email=${encodeURIComponent(email)}`
  }).then(() => {
    estadoTxt.textContent = '¡Gracias por suscribirte!';
    form.reset();
  }).catch(() => {
    estadoTxt.textContent = 'No se pudo enviar. Probá de nuevo en un rato.';
  });
}

/* ---------- alias de Mercado Pago ---------- */
function copiarAlias(e) {
  const alias = e.currentTarget.dataset.alias;
  const aviso = $('#alias-estado');
  const listo = () => { aviso.textContent = '¡Alias copiado!'; };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(alias).then(listo).catch(() => { aviso.textContent = `Alias: ${alias}`; });
  } else {
    aviso.textContent = `Alias: ${alias}`;
  }
}

/* ---------- biblioteca: en escritorio la imagen tiene el alto del texto ---------- */
function igualarBiblioteca() {
  const img = document.querySelector('.biblioteca__caja img');
  const texto = img?.nextElementSibling;
  if (!img || !texto) return;
  const ajustar = () => {
    if (!ESCRITORIO.matches) { img.style.width = img.style.height = ''; return; }
    const caja = img.parentElement;
    const lado = Math.min(texto.offsetHeight, caja.clientWidth * 0.4);
    img.style.width = img.style.height = `${Math.round(lado)}px`;
  };
  ajustar();
  new ResizeObserver(ajustar).observe(texto);
  new ResizeObserver(ajustar).observe(img.parentElement);
  ESCRITORIO.addEventListener('change', ajustar);
}

/* ---------- arranque ---------- */
function eventos() {
  const menuBoton = $('.menu-boton');
  const nav = $('#nav-principal');
  menuBoton.addEventListener('click', () => {
    const abierto = menuBoton.getAttribute('aria-expanded') === 'true';
    menuBoton.setAttribute('aria-expanded', String(!abierto));
    menuBoton.setAttribute('aria-label', abierto ? 'Abrir menú' : 'Cerrar menú');
    nav.classList.toggle('abierta', !abierto);
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
      nav.classList.remove('abierta');
      menuBoton.setAttribute('aria-expanded', 'false');
    }
  });

  $('#buscador')?.addEventListener('input', (e) => { estado.busqueda = e.target.value; pintarMazo(); });

  $('#filtros')?.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-filtro]');
    if (!boton) return;
    estado.filtro = boton.dataset.filtro;
    pintarFiltros();
    pintarMazo();
  });

  const alTocar = (e) => {
    const solapa = e.target.closest('.solapa');
    if (solapa) return abrir(solapa.dataset.id);
    const accion = e.target.closest('[data-accion]');
    if (!accion) return;
    if (accion.dataset.accion === 'voltear') voltear();
    if (accion.dataset.accion === 'pedir') abrirPedido(accion.dataset.id);
  };
  $('#mazo')?.addEventListener('click', alTocar);
  $('#panel')?.addEventListener('click', alTocar);

  // escritorio: pasar el mouse (o tabular) por las solapas va cambiando el libro
  const alPasar = (e) => {
    if (!ESCRITORIO.matches) return;
    const solapa = e.target.closest('.solapa');
    if (solapa) mostrarEnPanel(solapa.dataset.id);
  };
  $('#mazo')?.addEventListener('mouseover', alPasar);
  $('#mazo')?.addEventListener('focusin', alPasar);

  ESCRITORIO.addEventListener('change', pintarMazo);

  $('#pedido-cerrar')?.addEventListener('click', cerrarPedido);
  $('#form-pedido')?.addEventListener('submit', enviarPedido);
  $('#form-suscribir')?.addEventListener('submit', suscribir);
  $('#copiar-alias')?.addEventListener('click', copiarAlias);
}

/* ---------- hero en celular: que entre todo, hasta el sello, en la primera pantalla ---------- */
function ajustarHeroCelular() {
  const figura = document.querySelector('.hero__grabado');
  const img = figura?.querySelector('img');
  if (!img) return;
  let anchoPrevio = 0;
  const ajustar = () => {
    if (ESCRITORIO.matches) { img.style.height = ''; return; }
    if (innerWidth === anchoPrevio) return; // la barra del navegador cambia el alto al scrollear: no reacomodar
    anchoPrevio = innerWidth;
    img.style.height = '';
    // el grabado ocupa todo el ancho y se recorta de alto (centrado) para que entre hasta el sello
    const arriba = figura.getBoundingClientRect().top + scrollY;
    const disponible = innerHeight - arriba - 40; // 40: lo que asoma el sello por abajo
    const ancho = figura.clientWidth;
    img.style.height = `${Math.round(Math.max(200, Math.min(ancho, disponible)))}px`;
  };
  ajustar();
  addEventListener('resize', ajustar);
  document.fonts?.ready.then(() => { anchoPrevio = 0; ajustar(); });
}

/* ---------- flecha para volver arriba (aparece después del hero) ---------- */
function flechaArriba() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'arriba';
  b.setAttribute('aria-label', 'Volver arriba');
  b.innerHTML = '<svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M11 26V3M2 12l9-9 9 9" fill="none" stroke="currentColor" stroke-width="3.4"/></svg>';
  b.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: SIN_MOVIMIENTO.matches ? 'auto' : 'smooth' });
    document.querySelector('.encabezado a')?.focus({ preventScroll: true });
  });
  document.body.appendChild(b);
  const mirar = () => b.classList.toggle('arriba--visible', scrollY > innerHeight * 1.2);
  addEventListener('scroll', mirar, { passive: true });
  mirar();
}

async function iniciar() {
  eventos();
  flechaArriba();
  fondoCinta();
  ajustarHeroCelular();
  igualarBiblioteca();
  if (!$('#mazo')) return; // páginas sin fichero (ej.: nosotros)
  try {
    estado.libros = await cargarLibros();
  } catch (e) {
    $('#fichero-vacio').hidden = false;
    $('#fichero-vacio').textContent = 'No pudimos cargar el catálogo. Probá recargar la página.';
    return;
  }
  const cantidad = $('#cantidad-titulos');
  if (cantidad) cantidad.textContent = `${estado.libros.length} títulos`;
  // arranca con la primera ficha abierta, como en el diseño
  estado.abierto = librosVisibles()[0]?.id ?? null;
  pintarFiltros();
  pintarMazo();
  precargarTapas();
}

document.addEventListener('DOMContentLoaded', iniciar);

/* La cinta verde del final va sobre crema, salvo que la sección de arriba sea negra: ahí sigue en negro. */
function fondoCinta() {
  document.querySelectorAll('.cinta-marco').forEach((cinta) => {
    let antes = cinta.previousElementSibling;
    if (antes && antes.tagName === 'MAIN') antes = antes.lastElementChild || antes;
    const [r, g, b, a = 1] = (getComputedStyle(antes || document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    const oscura = a > 0 && (0.299 * r + 0.587 * g + 0.114 * b) < 90;
    cinta.classList.toggle('cinta-marco--oscura', oscura);
  });
}
