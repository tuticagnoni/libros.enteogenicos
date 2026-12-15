/* Trae las notas de Libros Enteogénicos en Revista Mate.
   Primero prueba la API de WordPress de la revista; si no responde, lee el RSS del autor.
   La respuesta se guarda una hora en la caché de Netlify, así no se le pide a la revista en cada visita. */

const BASE = 'https://revistamate.com.ar';
const AUTOR = 'enteogenicos';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—' };
const decodificar = (t) => String(t || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m);
const limpiar = (html) => decodificar(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const primeraOracion = (t) => {
  const m = t.match(/^.{20,220}?[.!?](?=\s|$)/);
  return m ? m[0] : t.slice(0, 200);
};

async function desdeApi() {
  const usuarios = await (await fetch(`${BASE}/wp-json/wp/v2/users?slug=${AUTOR}`)).json();
  const id = Array.isArray(usuarios) && usuarios[0]?.id;
  if (!id) return [];
  // Trae todas las páginas de notas (de a 100), no solo las primeras.
  const posts = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const r = await fetch(`${BASE}/wp-json/wp/v2/posts?author=${id}&per_page=100&page=${pagina}&_embed=wp:featuredmedia,wp:term`);
    if (!r.ok) break;
    const lote = await r.json();
    if (!Array.isArray(lote) || !lote.length) break;
    posts.push(...lote);
    if (pagina >= Number(r.headers.get('x-wp-totalpages') || 1)) break;
  }
  return posts.map((p) => ({
    titulo: limpiar(p.title?.rendered),
    link: p.link,
    fecha: p.date,
    seccion: p._embedded?.['wp:term']?.[0]?.[0]?.name ? decodificar(p._embedded['wp:term'][0][0].name) : '',
    bajada: primeraOracion(limpiar(p.excerpt?.rendered)),
    // La imagen que la revista usa para compartir la nota (la de portada); si no hay, la destacada.
    imagen: p.yoast_head_json?.og_image?.[0]?.url || p.jetpack_featured_media_url || p._embedded?.['wp:featuredmedia']?.[0]?.source_url || ''
  }));
}

async function desdeRss() {
  const xml = await (await fetch(`${BASE}/author/${AUTOR}/feed/`)).text();
  const campo = (item, tag) => {
    const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
    return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '') : '';
  };
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const contenido = campo(item, 'content:encoded');
    const img = (contenido.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '';
    return {
      titulo: limpiar(campo(item, 'title')),
      link: limpiar(campo(item, 'link')),
      fecha: new Date(campo(item, 'pubDate')).toISOString(),
      seccion: limpiar(campo(item, 'category')),
      bajada: primeraOracion(limpiar(campo(item, 'description'))),
      imagen: img
    };
  });
}

export default async () => {
  // Junta la API y el RSS: alguna nota puede figurar en uno y no en el otro.
  const [api, rss] = await Promise.all([desdeApi().catch(() => []), desdeRss().catch(() => [])]);
  const clave = (u) => String(u || '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  const porLink = new Map();
  [...rss, ...api].forEach((n) => {
    const previa = porLink.get(clave(n.link));
    porLink.set(clave(n.link), previa ? { ...previa, ...Object.fromEntries(Object.entries(n).filter(([, v]) => v)) } : n);
  });
  const notas = [...porLink.values()].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  if (!notas.length) {
    return new Response(JSON.stringify({ error: 'No se pudieron leer las notas de Revista Mate' }), {
      status: 502, headers: { 'content-type': 'application/json; charset=utf-8' }
    });
  }
  return new Response(JSON.stringify(notas.filter((n) => n.titulo && n.link)), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=600',
      'netlify-cdn-cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
};
