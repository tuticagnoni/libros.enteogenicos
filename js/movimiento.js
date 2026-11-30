/* ==========================================================
   Libros Enteogénicos — movimiento
   A. entradas de imprenta · B. scrollytelling · C. chiches
   No hace nada si la persona pidió reducir movimiento.
   ========================================================== */
(() => {
  const raiz = document.documentElement;
  if (!raiz.classList.contains('mov')) return;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const ESCRITORIO = matchMedia('(min-width: 900px)');

  /* ---------- A. hero: separar el título en letras ---------- */
  const titulo = $('.hero__titulo');
  if (titulo) {
    let i = 0;
    $$('span', titulo).forEach((renglon) => {
      const texto = renglon.textContent;
      renglon.textContent = '';
      [...texto].forEach((c) => {
        const l = document.createElement('span');
        l.className = 'letra';
        l.setAttribute('aria-hidden', 'true');
        l.style.setProperty('--i', i++);
        l.textContent = c;
        renglon.appendChild(l);
      });
    });
  }

  // cómo pedir (se arma antes de observar entradas, porque mueve el título): las tres fichas llegan y se apilan / abren en abanico
  const pasos = $('.pasos');
  let fichasPasos = [];
  if (pasos) {
    const escena = document.createElement('div');
    escena.className = 'pasos__escena';
    while (pasos.firstChild) escena.appendChild(pasos.firstChild);
    pasos.appendChild(escena);
    pasos.classList.add('pasos--historia');
    fichasPasos = $$('.pasos__lista li', pasos);
  }

  /* ---------- A. entradas al aparecer en pantalla ---------- */
  const marcar = (sel, tipo) => $$(sel).forEach((el) => { if (!el.dataset.entra) el.dataset.entra = tipo; });
  marcar('.fichero__titulo, .pasos h2, .biblioteca h2, .pie__lema', 'tinta');
  marcar('.biblioteca__caja', 'rodillo');
  marcar('.ver-todo, .herramientas, .suscribir, .pie__enlaces', 'sube');

  // se observa al contenedor y no al elemento: el clip-path inicial lo deja
  // "invisible" para el IntersectionObserver y nunca dispararía
  const vigilados = new Map();
  const alEntrar = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      if (!e.isIntersecting) return;
      (vigilados.get(e.target) || []).forEach((el) => el.classList.add('entro'));
      alEntrar.unobserve(e.target);
    });
  }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
  $$('[data-entra]').forEach((el) => {
    const c = el.parentElement;
    if (!vigilados.has(c)) { vigilados.set(c, []); alEntrar.observe(c); }
    vigilados.get(c).push(el);
  });

  /* solapas: caen en cuanto el fichero entra en pantalla (una sola vez) */
  const mazo = $('#mazo');
  if (mazo) {
    const caer = () => {
      $$('.mazo__item', mazo).forEach((li, i) => li.style.setProperty('--i', i));
      mazo.classList.add('mazo--entrada');
      $('#panel')?.classList.add('panel--entrada');
      setTimeout(() => {
        mazo.classList.remove('mazo--entrada');
        $('#panel')?.classList.remove('panel--entrada');
      }, 2200);
    };
    const vigia = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting || !mazo.children.length) return;
      vigia.disconnect();
      caer();
    }, { threshold: 0.1 });
    // el mazo se arma cuando llegan los libros: esperamos a que tenga solapas
    const esperar = new MutationObserver(() => {
      if (mazo.children.length) { esperar.disconnect(); vigia.observe(mazo); }
    });
    if (mazo.children.length) vigia.observe(mazo);
    else esperar.observe(mazo, { childList: true });
  }

  /* ---------- B. scrollytelling ---------- */
  const progreso = (el) => {
    const r = el.getBoundingClientRect();
    const recorrido = r.height - innerHeight;
    return recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
  };

  // manifiesto: la frase se entinta, golpean los grabados y al final el río crece hasta ocupar
  // la pantalla y lo "atravesás" hacia el catálogo.
  // Variantes para comparar (?grabados=fila | pila | intercalados | estampa)
  const manifiesto = $('.manifiesto');
  const VARIANTES = ['fila', 'pila', 'intercalados', 'estampa'];
  const pedida = new URLSearchParams(location.search).get('grabados');
  const VARIANTE = VARIANTES.includes(pedida) ? pedida : 'fila';
  let palabras = [], vinetas = [], pares = [], zoom = null, contMan = null, origenZoom = null;

  const enPalabras = (el, texto) => {
    el.textContent = '';
    const lista = texto.trim().split(/\s+/);
    lista.forEach((p, i) => {
      const s = document.createElement('span');
      s.className = 'palabra';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = p;
      el.appendChild(s);
      if (i < lista.length - 1) el.appendChild(document.createTextNode(' '));
    });
    return $$('.palabra', el);
  };

  if (manifiesto) {
    manifiesto.classList.add('manifiesto--historia', `manifiesto--${VARIANTE}`);
    contMan = $('.contenedor', manifiesto);
    const frase = $('.manifiesto__frase', manifiesto);
    const caja = $('.vinetas', manifiesto);
    // el río va último: es el que se agranda
    const rio = $$('figure', caja).find((f) => /vineta-rio/.test(f.querySelector('img').src));
    if (rio) caja.appendChild(rio);
    vinetas = $$('figure', caja);
    origenZoom = rio?.querySelector('img');
    const texto = frase.textContent.trim();
    frase.setAttribute('aria-label', texto);

    if (VARIANTE === 'intercalados') {
      // la frase en cuatro partes, cada una con su grabado al lado
      const palabrasTexto = texto.split(/\s+/);
      const cortes = [5, 11, 16, palabrasTexto.length];
      const trozos = cortes.map((c, i) => palabrasTexto.slice(i ? cortes[i - 1] : 0, c).join(' '));
      const marco = document.createElement('div');
      marco.className = 'intercalado';
      marco.setAttribute('aria-hidden', 'true');
      trozos.forEach((t, i) => {
        const par = document.createElement('div');
        par.className = 'par';
        const pt = document.createElement('p');
        pt.className = 'par__texto';
        par.appendChild(pt);
        if (vinetas[i]) par.appendChild(vinetas[i]);
        marco.appendChild(par);
        pares.push({ el: par, fig: vinetas[i], palabras: enPalabras(pt, t) });
      });
      frase.classList.add('visualmente-oculto');
      caja.replaceWith(marco);
    } else {
      palabras = enPalabras(frase, texto);
    }

    zoom = document.createElement('div');
    zoom.className = 'manifiesto__zoom';
    zoom.setAttribute('aria-hidden', 'true');
    zoom.innerHTML = '<img src="img/grafica/vineta-rio-grande.webp" alt="" decoding="async"><div class="manifiesto__zoom-papel"></div>';
    contMan.appendChild(zoom);
  }

  const limitar = (v) => Math.min(1, Math.max(0, v));
  const suave = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  function pintarManifiesto() {
    const p = progreso(manifiesto);
    const Z0 = 0.64, Z1 = 0.9; // tramo del zoom y tramo final (atravesar)

    if (VARIANTE === 'intercalados') {
      const fin = 0.6, tramo = fin / pares.length;
      const actual = Math.min(pares.length - 1, Math.floor(p / tramo));
      pares.forEach((par, i) => {
        const local = limitar((p - i * tramo) / tramo);
        par.el.classList.toggle('activo', i === actual);
        par.el.classList.toggle('paso', i < actual);
        const hasta = Math.round(limitar(local / 0.55) * par.palabras.length);
        par.palabras.forEach((w, k) => w.classList.toggle('tinta', i < actual || k < hasta));
        par.fig?.classList.toggle('golpe', i < actual || local > 0.4);
      });
    } else {
      const hasta = Math.round((p / 0.3) * palabras.length);
      palabras.forEach((w, i) => w.classList.toggle('tinta', i < hasta));
      vinetas.forEach((v, i) => v.classList.toggle('golpe', p > 0.33 + i * 0.07));
    }

    // zoom: el río sale de su lugar y crece hasta cubrir la pantalla
    const t = limitar((p - Z0) / (Z1 - Z0));
    const f = limitar((p - Z1) / (1 - Z1));
    if (!zoom || !origenZoom) return;
    if (t <= 0) {
      zoom.style.visibility = 'hidden';
      contMan.style.setProperty('--fuera', 1);
      origenZoom.style.visibility = '';
      return;
    }
    const e = suave(t);
    const rc = contMan.getBoundingClientRect();
    const ro = origenZoom.getBoundingClientRect();
    const ini = { x: ro.left - rc.left, y: ro.top - rc.top, w: ro.width, h: ro.height };
    const fin = { x: -rc.left, y: -rc.top, w: innerWidth, h: innerHeight };
    const img = zoom.firstElementChild, papel = zoom.lastElementChild;
    img.style.left = `${ini.x + (fin.x - ini.x) * e}px`;
    img.style.top = `${ini.y + (fin.y - ini.y) * e}px`;
    img.style.width = `${ini.w + (fin.w - ini.w) * e}px`;
    img.style.height = `${ini.h + (fin.h - ini.h) * e}px`;
    img.style.transform = `scale(${1 + f * 0.7})`;
    img.style.outlineOffset = `${(1 - e) * 6}px`;
    img.style.outlineWidth = `${(1 - e) * 3}px`;
    Object.assign(papel.style, { left: `${fin.x}px`, top: `${fin.y}px`, width: `${fin.w}px`, height: `${fin.h}px`, opacity: f });
    zoom.style.visibility = 'visible';
    origenZoom.style.visibility = 'hidden';
    contMan.style.setProperty('--fuera', (1 - e).toFixed(3));
  }

  /* ---------- C. cintas: estrellas que giran y frenan al pasar el mouse ---------- */
  const estrella = '<svg class="estrella" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-10L2.2-5.3 7.1-7.1 5.3-2.2 10 0 5.3 2.2 7.1 7.1 2.2 5.3 0 10-2.2 5.3-7.1 7.1-5.3 2.2-10 0-5.3-2.2-7.1-7.1-2.2-5.3Z" fill="currentColor"/></svg>';
  const cintas = $$('.oficio').map((franja) => {
    const cinta = $('.oficio__cinta', franja);
    if (!cinta) return null;
    cinta.classList.add('js');
    // estrella dibujada (centrada de verdad, para que gire sin bailar)
    $$(':scope > span', cinta).forEach((s) => { s.innerHTML = s.innerHTML.replace(/✶/g, estrella); });
    // siempre completa: copias suficientes para cubrir el ancho más una de reserva
    const molde = cinta.firstElementChild;
    const completar = () => {
      const ancho = molde.offsetWidth || 1;
      while (cinta.children.length * ancho < franja.offsetWidth + ancho * 2) cinta.appendChild(molde.cloneNode(true));
    };
    completar();
    addEventListener('resize', completar);
    const fina = franja.classList.contains('oficio--fina');
    const c = { franja, cinta, sentido: fina ? 1 : -1, base: fina ? 0.55 : 0.7, desplazamiento: 0, velocidad: 0.7 };
    c.objetivo = c.base;
    franja.addEventListener('pointerenter', () => { c.objetivo = 0.12; });
    franja.addEventListener('pointerleave', () => { c.objetivo = c.base; });
    return c;
  }).filter(Boolean);

  /* ---------- un solo bucle para todo lo que depende del scroll ---------- */
  function cuadro() {
    cintas.forEach((c) => {
      c.velocidad += (c.objetivo - c.velocidad) * 0.06;
      const mitad = c.cinta.firstElementChild.offsetWidth; // largo de una copia
      c.desplazamiento += c.sentido * c.velocidad;
      if (mitad) {
        if (c.desplazamiento <= -mitad) c.desplazamiento += mitad;
        if (c.desplazamiento > 0) c.desplazamiento -= mitad;
      }
      c.cinta.style.transform = `translate3d(${c.desplazamiento}px,0,0)`;
    });

    if (manifiesto) pintarManifiesto();

    if (pasos && fichasPasos.length) {
      const p = progreso(pasos);
      fichasPasos.forEach((f, i) => f.classList.toggle('llego', p > 0.06 + i * 0.28));
    }

    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);

  /* ---------- C. títulos que "tiemblan" como grabado impreso a mano ---------- */
  // títulos y grabados tiemblan juntos, como impresos a mano
  const turbulencias = $$('#aspero feTurbulence, #aspero-img feTurbulence');
  if (turbulencias.length) {
    const semillas = [3, 8, 13];
    let n = 0;
    setInterval(() => {
      if (document.hidden) return;
      const semilla = semillas[n++ % semillas.length];
      turbulencias.forEach((t) => t.setAttribute('seed', semilla));
    }, 520);
  }

  /* ---------- C. mancha de tinta al apretar un botón ---------- */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.boton, .ver-todo');
    if (!b) return;
    const r = b.getBoundingClientRect();
    const m = document.createElement('span');
    m.className = 'mancha';
    m.style.left = `${e.clientX - r.left}px`;
    m.style.top = `${e.clientY - r.top}px`;
    b.appendChild(m);
    m.addEventListener('animationend', () => m.remove(), { once: true });
  });

  ESCRITORIO.addEventListener('change', () => fichasPasos.forEach((f) => f.classList.remove('llego')));
})();
