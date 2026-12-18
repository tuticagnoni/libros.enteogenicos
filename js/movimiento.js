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
    // misma flecha que en el manifiesto, debajo del título, hasta que llegan las tres fichas
    $('h2', escena)?.insertAdjacentHTML('afterend', '<div class="pasos__seguir manifiesto__seguir" aria-hidden="true"><svg width="22" height="30" viewBox="0 0 22 30"><path d="M11 2v24M2 17l9 10 9-10" fill="none" stroke="currentColor" stroke-width="3.4"/></svg></div>');
  }

  /* ---------- A. entradas al aparecer en pantalla ---------- */
  const marcar = (sel, tipo) => $$(sel).forEach((el) => { if (!el.dataset.entra) el.dataset.entra = tipo; });
  marcar('.fichero__titulo, .pasos h2, .biblioteca h2, .pie__lema, .nos-bloque h2, .nos-cierre__titulo, .mate__nombre', 'tinta');
  marcar('.nos-bloque .nos-grabado, .nos-anio, .nos-banda, .mate__nota', 'sube');
  marcar('.fotos-cinta', 'fotos');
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

  // manifiesto: la frase se entinta palabra por palabra y después se estampan los grabados
  const manifiesto = $('.manifiesto');
  let palabras = [], vinetas = [];
  if (manifiesto) {
    manifiesto.classList.add('manifiesto--historia');
    const frase = $('.manifiesto__frase', manifiesto);
    if (frase) {
      const texto = frase.textContent.trim();
      frase.setAttribute('aria-label', texto);
      frase.textContent = '';
      const lista = texto.split(/\s+/);
      lista.forEach((p, i) => {
        const s = document.createElement('span');
        s.className = 'palabra';
        s.setAttribute('aria-hidden', 'true');
        s.textContent = p;
        frase.appendChild(s);
        if (i < lista.length - 1) frase.appendChild(document.createTextNode(' '));
      });
      palabras = $$('.palabra', frase);
    }
    vinetas = $$('.vinetas figure', manifiesto);
    // aviso de que hay que seguir bajando: se va cuando ya golpearon los grabados
    // va pegada a la frase (no al fondo de la pantalla), así aparece apenas se ve el texto
    const contenedor = $('.manifiesto__frase', manifiesto) || $('.contenedor', manifiesto);
    contenedor.insertAdjacentHTML('beforeend', '<div class="manifiesto__seguir" aria-hidden="true"><svg width="22" height="30" viewBox="0 0 22 30"><path d="M11 2v24M2 17l9 10 9-10" fill="none" stroke="currentColor" stroke-width="3.4"/></svg></div>');
  }

  function pintarManifiesto() {
    const p = progreso(manifiesto);
    const hasta = Math.round((p / 0.5) * palabras.length);
    palabras.forEach((w, i) => w.classList.toggle('tinta', i < hasta));
    vinetas.forEach((v, i) => v.classList.toggle('golpe', p > 0.55 + i * 0.1));
    manifiesto.classList.toggle('manifiesto--leido', p > 0.5);
  }

  /* ---------- nosotros: muro de tapas ---------- */
  // entran dándose vuelta como cartas, en desorden; después, cada tanto una tapa gira
  // y muestra otro libro (así en el celu, con menos lugares, pasan todas)
  const muro = $('.muro__tapas');
  if (muro) {
    const lugares = $$('.muro__tapa', muro);
    const todas = lugares.map((a) => ({ src: a.firstElementChild.getAttribute('src'), alt: a.firstElementChild.alt, href: a.getAttribute('href') }));
    let girando = false;

    // entrada por filas: cada tapa se da vuelta cuando su fila entra en pantalla
    const verFila = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        const tapa = e.target;
        verFila.unobserve(tapa);
        const enFila = lugares.filter((l) => l.offsetParent && l.offsetTop === tapa.offsetTop);
        tapa.firstElementChild.style.setProperty('--d', `${(enFila.indexOf(tapa) * 0.08).toFixed(2)}s`);
        const mostrar = () => tapa.classList.add('vista');
        tapa.firstElementChild.decode().then(mostrar, mostrar);
        if (!girando) { girando = true; setTimeout(empezarAGirar, 2500); }
      });
    }, { threshold: 0.35 });
    lugares.forEach((l) => verFila.observe(l));

    // después, cada tanto una tapa gira y muestra otro libro (la nueva se carga antes de girar)
    function empezarAGirar() {
      setInterval(() => {
        if (document.hidden) return;
        const visibles = lugares.filter((a) => a.offsetParent && a.classList.contains('vista'));
        if (!visibles.length) return;
        const lugar = visibles[Math.floor(Math.random() * visibles.length)];
        const img = lugar.firstElementChild;
        const enUso = new Set(lugares.filter((a) => a.offsetParent).map((a) => a.firstElementChild.getAttribute('src')));
        const libres = todas.filter((t) => !enUso.has(t.src));
        if (!libres.length || img.classList.contains('gira')) return;
        const nueva = libres[Math.floor(Math.random() * libres.length)];
        const precarga = new Image();
        precarga.src = nueva.src;
        precarga.decode().then(() => {
          img.style.transitionDelay = '0s';
          img.classList.add('gira');
          setTimeout(() => { img.src = nueva.src; img.alt = nueva.alt; lugar.href = nueva.href; }, 350);
          img.addEventListener('animationend', () => img.classList.remove('gira'), { once: true });
        }).catch(() => {});
      }, 1700);
    }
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

    if (manifiesto && palabras.length) pintarManifiesto();

    if (pasos && fichasPasos.length) {
      const p = progreso(pasos);
      fichasPasos.forEach((f, i) => f.classList.toggle('llego', p > 0.03 + i * 0.28));
      pasos.classList.toggle('pasos--leido', fichasPasos[0].classList.contains('llego'));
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
