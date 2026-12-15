/* Nosotros: notas de Revista Mate.
   La página ya trae las últimas tres escritas en el HTML; si la función de Netlify responde,
   se reemplazan por todas las notas del autor y se recorren como un carrusel. */
(() => {
  const pista = document.querySelector('.mate__notas');
  if (!pista) return;
  const anterior = document.querySelector('.mate__flecha--anterior');
  const siguiente = document.querySelector('.mate__flecha--siguiente');

  const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
  };

  // Fotos elegidas a mano: si la que trae la revista no gusta, se pone acá
  // una palabra del link o del título de la nota y la dirección de la foto que va.
  const FOTOS_ELEGIDAS = {
    nicotina: 'https://revistamate.com.ar/wp-content/uploads/2026/03/unnamed.jpg-1.jpg'
  };
  const fotoElegida = (link) => Object.entries(FOTOS_ELEGIDAS).find(([palabra]) => link.toLowerCase().includes(palabra))?.[1];

  const actualizarFlechas = () => {
    const max = pista.scrollWidth - pista.clientWidth - 2;
    const hayMas = max > 0;
    [anterior, siguiente].forEach((b) => { if (b) b.hidden = !hayMas; });
    if (!hayMas) return;
    anterior.disabled = pista.scrollLeft <= 2;
    siguiente.disabled = pista.scrollLeft >= max;
  };
  const mover = (sentido) => {
    const nota = pista.querySelector('.mate__nota');
    pista.scrollBy({ left: sentido * (nota ? nota.getBoundingClientRect().width : pista.clientWidth), behavior: 'smooth' });
  };
  anterior?.addEventListener('click', () => mover(-1));
  siguiente?.addEventListener('click', () => mover(1));
  pista.addEventListener('scroll', actualizarFlechas, { passive: true });
  addEventListener('resize', actualizarFlechas);
  actualizarFlechas();

  fetch('/.netlify/functions/notas-mate')
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((notas) => {
      if (!Array.isArray(notas) || !notas.length) return;
      // Las notas que ya están en la página conservan su foto, así no cambia la imagen al cargar.
      const clave = (u) => String(u || '').replace(/[?#].*$/, '').replace(/\/+$/, '');
      const fotos = {};
      pista.querySelectorAll('.mate__nota').forEach((el) => {
        const a = el.querySelector('a[href]'); const img = el.querySelector('img');
        if (a && img) fotos[clave(a.href)] = img.getAttribute('src');
      });
      notas.forEach((n) => {
        const k = clave(n.link);
        const elegida = fotoElegida(`${k} ${n.titulo}`);
        if (elegida || fotos[k]) n.imagen = elegida || fotos[k];
      });
      pista.innerHTML = notas.map((n) => `
        <article class="mate__nota entro">
          ${n.imagen ? `<img class="mate__foto" src="${escapar(n.imagen)}" width="1200" height="750" loading="lazy" alt="" onerror="this.remove()">` : ''}
          <p class="mate__meta">${escapar([fecha(n.fecha), n.seccion].filter(Boolean).join(' · '))}</p>
          <h3 class="mate__titulo"><a href="${escapar(n.link)}" target="_blank" rel="noopener">${escapar(n.titulo)}</a></h3>
          ${n.bajada ? `<p class="mate__bajada">${escapar(n.bajada)}</p>` : ''}
          <span class="mate__leer" aria-hidden="true">Leer la nota</span>
        </article>`).join('');
      pista.scrollLeft = 0;
      actualizarFlechas();
    })
    .catch(() => { /* quedan las tres notas escritas en la página */ });
})();
