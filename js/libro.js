/* Página de cada libro: libro.html?id=<id del libro>
   Usa los mismos datos que el catálogo (planilla o libros.json) y las funciones de fichero.js. */
(() => {
  const main = document.getElementById('libro');
  if (!main) return;

  const enlace = (b) => `libro.html?id=${encodeURIComponent(b.id)}`;

  const tapaGrande = (b) => b.imagen
    ? `<img src="${escapar(b.imagen)}" alt="Tapa de ${escapar(b.titulo)}" width="740" height="1050" fetchpriority="high">`
    : '<span class="ficha__sin-tapa">Tapa en preparación</span>';

  // otros libros: primero los del mismo tema, después el resto, sin repetir el actual
  function parecidos(b, cantidad) {
    const otros = estado.libros.filter((x) => x.id !== b.id);
    const mismoTema = b.categoria ? otros.filter((x) => x.categoria === b.categoria) : [];
    const resto = otros.filter((x) => !mismoTema.includes(x));
    const mezclar = (l) => l.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
    return [...mezclar(mismoTema), ...mezclar(resto)].slice(0, cantidad);
  }

  function pintar(b) {
    const i = estado.libros.indexOf(b);
    const anterior = estado.libros[(i - 1 + estado.libros.length) % estado.libros.length];
    const siguiente = estado.libros[(i + 1) % estado.libros.length];
    const precio = precioTexto(b.precio);

    document.title = `${b.titulo} — Libros Enteogénicos`;
    document.querySelector('meta[name="description"]')?.setAttribute('content',
      `${b.titulo}, de ${b.autor}. ${String(b.resumenCorto).replace(/<[^>]+>/g, ' ').slice(0, 150)}`);

    main.innerHTML = `
      <article class="libro">
        <div class="contenedor">
          <a class="libro__volver" href="catalogo.html">
            <svg width="22" height="16" viewBox="0 0 26 18" aria-hidden="true"><path d="M25 9H3M11 1 3 9l8 8" fill="none" stroke="currentColor" stroke-width="3.2"/></svg>
            Catálogo
          </a>

          <div class="libro__cabeza">
            <figure class="libro__tapa">${tapaGrande(b)}</figure>

            <div class="libro__datos">
              ${b.categoria || b.nuevo ? `<div class="libro__marcas">${b.categoria ? `<span class="ficha__tema">${escapar(b.categoria)}</span>` : ''}${b.nuevo ? '<span class="sello-nuevo">Nuevo</span>' : ''}</div>` : ''}
              <h1 class="titulo-grabado libro__titulo">${escapar(b.titulo)}</h1>
              <p class="libro__autor">de ${escapar(b.autor)}</p>

              <dl class="libro__ficha">
                ${b.anio ? `<dt>Año</dt><dd>${escapar(b.anio)}</dd>` : ''}
                <dt>Páginas</dt><dd>${b.paginas ? `${escapar(b.paginas)}, A5` : 'A5'}</dd>
                <dt>Edición</dt><dd>Cosido a mano, tapa de cartón laminado</dd>
                ${precio ? `<dt>Precio</dt><dd class="libro__precio">${precio}</dd>` : ''}
              </dl>

              <div class="libro__acciones">
                <button type="button" class="boton boton--cta" data-pedir="${escapar(b.id)}">Pedir este libro</button>
                <a class="boton" href="#resena">Leer la reseña</a>
              </div>
            </div>
          </div>
        </div>

        <section class="libro__resena" id="resena" aria-labelledby="titulo-resena">
          <div class="contenedor libro__resena-caja">
            <h2 id="titulo-resena" class="titulo-medio libro__subtitulo">Reseña</h2>
            <div class="libro__texto">${resenaSegura(b.resumenCompleto)}</div>
            ${b.tags.length ? `<ul class="libro__tags" aria-label="Temas">${b.tags.map((t) => `<li>${escapar(t.replace(/-/g, ' '))}</li>`).join('')}</ul>` : ''}
          </div>
        </section>

        <section class="libro__otros" aria-labelledby="titulo-otros">
          <div class="contenedor">
            <h2 id="titulo-otros" class="titulo-medio libro__subtitulo">Seguí leyendo</h2>
            <ul class="libro__estante">
              ${parecidos(b, 4).map((x, n) => `
                <li style="--i:${n}">
                  <a href="${enlace(x)}">
                    ${x.imagen ? `<img src="${escapar(x.imagen)}" alt="" width="370" height="525" loading="lazy">` : '<span class="ficha__sin-tapa">Tapa en preparación</span>'}
                    <span class="libro__estante-titulo">${escapar(x.titulo)}</span>
                    <span class="libro__estante-autor">${escapar(x.autor)}</span>
                  </a>
                </li>`).join('')}
            </ul>
            <nav class="libro__pasar" aria-label="Otros libros del catálogo">
              <a href="${enlace(anterior)}" rel="prev"><span>Anterior</span>${escapar(anterior.titulo)}</a>
              <a href="${enlace(siguiente)}" rel="next"><span>Siguiente</span>${escapar(siguiente.titulo)}</a>
            </nav>
          </div>
        </section>
      </article>`;

    main.querySelector('[data-pedir]').addEventListener('click', () => abrirPedido(b.id));
    requestAnimationFrame(() => main.classList.add('libro--listo'));
  }

  function noEncontrado() {
    document.title = 'Libro no encontrado — Libros Enteogénicos';
    main.innerHTML = `
      <div class="contenedor libro__nada">
        <h1 class="titulo-grabado libro__titulo">No encontramos ese libro</h1>
        <p>Puede que haya cambiado de nombre o que todavía no esté publicado.</p>
        <a class="boton boton--cta" href="catalogo.html">Ir al catálogo</a>
      </div>`;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const id = new URLSearchParams(location.search).get('id');
    try {
      estado.libros = await cargarLibros();
    } catch (e) {
      main.innerHTML = '<div class="contenedor libro__nada"><p>No pudimos cargar el libro. Probá recargar la página.</p></div>';
      return;
    }
    const b = estado.libros.find((x) => x.id === id);
    if (b) pintar(b); else noEncontrado();
  });
})();
