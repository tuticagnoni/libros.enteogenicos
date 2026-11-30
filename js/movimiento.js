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

  // manifiesto: la frase se entinta palabra por palabra, después golpean los grabados
  const manifiesto = $('.manifiesto');
  let palabras = [], vinetas = [];
  if (manifiesto) {
    manifiesto.classList.add('manifiesto--historia');
    const frase = $('.manifiesto__frase', manifiesto);
    if (frase) {
      frase.setAttribute('aria-label', frase.textContent.trim());
      const texto = frase.textContent.trim().split(/\s+/);
      frase.textContent = '';
      texto.forEach((p, i) => {
        const s = document.createElement('span');
        s.className = 'palabra';
        s.setAttribute('aria-hidden', 'true');
        s.textContent = p;
        frase.appendChild(s);
        if (i < texto.length - 1) frase.appendChild(document.createTextNode(' '));
      });
      palabras = $$('.palabra', frase);
    }
    vinetas = $$('.vinetas figure', manifiesto);
  }

  /* ---------- C. cinta ---------- */
  /* ---------- C. cinta: estrellas que giran y frena al pasar el mouse ---------- */
  const cinta = $('.oficio__cinta');
  let desplazamiento = 0, velocidad = 0.7, objetivo = 0.7;
  if (cinta) {
    cinta.classList.add('js');
    $$('span', cinta).forEach((s) => {
      // estrella dibujada (centrada de verdad, para que gire sin bailar)
      const estrella = '<svg class="estrella" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-10L2.2-5.3 7.1-7.1 5.3-2.2 10 0 5.3 2.2 7.1 7.1 2.2 5.3 0 10-2.2 5.3-7.1 7.1-5.3 2.2-10 0-5.3-2.2-7.1-7.1-2.2-5.3Z" fill="currentColor"/></svg>';
      s.innerHTML = s.innerHTML.replace(/✶/g, estrella);
    });
    const franja = cinta.closest('.oficio');
    franja.addEventListener('pointerenter', () => { objetivo = 0.12; });
    franja.addEventListener('pointerleave', () => { objetivo = 0.7; });
  }

  /* ---------- un solo bucle para todo lo que depende del scroll ---------- */
  function cuadro() {
    if (cinta) {
      velocidad += (objetivo - velocidad) * 0.06;
      desplazamiento -= velocidad;
      const mitad = cinta.scrollWidth / 2;
      if (mitad && -desplazamiento >= mitad) desplazamiento += mitad;
      cinta.style.transform = `translate3d(${desplazamiento}px,0,0)`;
    }

    if (manifiesto && palabras.length) {
      const p = progreso(manifiesto);
      const hasta = Math.round((p / 0.55) * palabras.length);
      palabras.forEach((w, i) => w.classList.toggle('tinta', i < hasta));
      vinetas.forEach((v, i) => v.classList.toggle('golpe', p > 0.58 + i * 0.09));
    }

    if (pasos && fichasPasos.length) {
      const p = progreso(pasos);
      fichasPasos.forEach((f, i) => f.classList.toggle('llego', p > 0.06 + i * 0.28));
    }

    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);

  /* ---------- C. títulos que "tiemblan" como grabado impreso a mano ---------- */
  const turbulencia = $('#aspero feTurbulence');
  if (turbulencia) {
    const semillas = [3, 9];
    let n = 0;
    setInterval(() => {
      if (document.hidden) return;
      turbulencia.setAttribute('seed', semillas[n++ % semillas.length]);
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
