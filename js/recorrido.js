/* La biblioteca enteogénica: un pasillo curvo con los libros de frente en los estantes.
   Se recorre con la rueda, arrastrando o con las flechas; al tocar un libro la cámara se acerca
   y desde ahí se abre su página. Los libros salen de la misma planilla que el catálogo. */
import * as THREE from './vendor/three.module.min.js';

const $ = (s, r = document) => r.querySelector(s);
const main = $('#recorrido');
const lienzo = $('.recorrido__lienzo');
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esCelu = () => innerWidth < 820 || (innerWidth < 1100 && innerHeight > innerWidth);

// ---------- colores (de noche, luz cálida) ----------
const C = {
  fondo: '#1a1410', pared: ['#211913', '#2a2019', '#1c1510'], estante: '#3a2716', vetas: 'rgba(201,165,122,.25)',
  piso: '#120d09', lineasPiso: '#3a2a1c', techo: '#120d0a', canto: '#c9a57a', brillo: 'rgba(255,190,110,'
};

// ---------- medidas (metros) ----------
const R = 18, RIN = 12.2, H = 4.4;
const LW = 0.5, LH = LW * 1.4, BAY = 2.5, ALTOS = [0.42, 1.42, 2.42], ARRIBA = 3.42, INCL = -0.12;
const NO = 36, NI = 24;                 // módulos en la pared de afuera y en la de adentro
const PASO = (Math.PI * 2) / NO;        // un "paso" de las flechas: un módulo

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
} catch (e) {
  $('.recorrido__sin3d').hidden = false;
  $('.recorrido__ui').hidden = true;
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const escena = new THREE.Scene();
escena.background = new THREE.Color(C.fondo);
escena.fog = new THREE.Fog(C.fondo, 8, 34);
const camara = new THREE.PerspectiveCamera(56, 1, 0.05, 100);

const textura = (w, h, dibujar) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
};
const basico = (o) => new THREE.MeshBasicMaterial(o);

// ---------- el cuarto ----------
const texPared = textura(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  C.pared.forEach((c, i) => gr.addColorStop(i / (C.pared.length - 1), c));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(22,16,10,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
});
const texMadera = textura(512, 16, (g, w, h) => {
  g.fillStyle = C.estante; g.fillRect(0, 0, w, h);
  g.strokeStyle = C.vetas; g.lineWidth = 2;
  for (let y = 4; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + y) * 2.2); g.stroke(); }
});
const texPiso = textura(1024, 1024, (g, w, h) => {
  g.fillStyle = C.piso; g.fillRect(0, 0, w, h);
  g.strokeStyle = C.lineasPiso; g.lineCap = 'round'; g.lineWidth = 2;
  for (let r = 30; r < 520; r += 9) {
    let a = Math.random();
    while (a < Math.PI * 2) { const l = 0.05 + Math.random() * 0.12; g.beginPath(); g.arc(512, 512, r, a, a + l); g.stroke(); a += l + 0.03 + Math.random() * 0.06; }
  }
});
const pared = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 160, 1, true), basico({ map: texPared, side: THREE.BackSide }));
pared.position.y = H / 2; escena.add(pared);
const pilar = new THREE.Mesh(new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true), basico({ map: texPared }));
pilar.position.y = H / 2; escena.add(pilar);
const piso = new THREE.Mesh(new THREE.CircleGeometry(R, 160), basico({ map: texPiso }));
piso.rotation.x = -Math.PI / 2; escena.add(piso);
const techo = new THREE.Mesh(new THREE.CircleGeometry(R, 160), basico({ color: C.techo, side: THREE.BackSide }));
techo.rotation.x = -Math.PI / 2; techo.position.y = H; escena.add(techo);

// ---------- módulos de estantes: se calculan todas las posiciones y se dibujan "en serie" ----------
const modulos = [];   // { matriz, angulo, normal }
for (let s = 0; s < NO; s++) modulos.push({ angulo: s * PASO, afuera: true });
for (let k = 0; k < NI; k++) modulos.push({ angulo: (k + 0.5) * (Math.PI * 2) / NI, afuera: false });

const muñeco = new THREE.Object3D();
const hijo = new THREE.Object3D();
muñeco.add(hijo);
const ponerModulo = (m) => {
  const r = m.afuera ? R - 0.4 : RIN + 0.02;
  muñeco.position.set(Math.cos(m.angulo) * r, 0, Math.sin(m.angulo) * r);
  if (m.afuera) muñeco.lookAt(0, 0, 0);
  else muñeco.lookAt(muñeco.position.x * 2, 0, muñeco.position.z * 2);
  muñeco.updateMatrixWorld(true);
};
const matrizDe = (x, y, z, rx = 0, rz = 0) => {
  hijo.position.set(x, y, z); hijo.rotation.set(rx, 0, rz); hijo.updateMatrixWorld(true);
  return hijo.matrixWorld.clone();
};

const tablas = [], costados = [], coronas = [], brillos = [], lugares = [];
modulos.forEach((m, i) => {
  ponerModulo(m);
  costados.push(matrizDe(-BAY / 2, (ARRIBA + 0.1) / 2, 0.18), matrizDe(BAY / 2, (ARRIBA + 0.1) / 2, 0.18));
  coronas.push(matrizDe(0, ARRIBA + 0.12, 0.2));
  brillos.push(matrizDe(0, 2.2, 0.02));
  ALTOS.forEach((y, fila) => {
    tablas.push(matrizDe(0, y - 0.025, 0.18));
    const cuantos = (fila + i) % 3 === 0 ? 2 : 3;
    const paso = BAY / cuantos;
    for (let k = 0; k < cuantos; k++) {
      const x = -BAY / 2 + paso * (k + 0.5) + (Math.random() - 0.5) * 0.04;
      const cy = y + (LH / 2) * Math.cos(INCL);
      lugares.push({
        cuerpo: matrizDe(x, cy, 0.12, INCL, (Math.random() - 0.5) * 0.03),
        frente: matrizDe(x, cy + Math.sin(-INCL) * 0.026, 0.12 + 0.026 * Math.cos(INCL), INCL),
        centro: new THREE.Vector3().setFromMatrixPosition(hijo.matrixWorld),
        normal: new THREE.Vector3(-Math.cos(m.angulo), 0, -Math.sin(m.angulo)).multiplyScalar(m.afuera ? 1 : -1),
        afuera: m.afuera
      });
    }
  });
});

const enSerie = (geo, mat, matrices) => {
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((mt, i) => im.setMatrixAt(i, mt));
  im.instanceMatrix.needsUpdate = true;
  escena.add(im);
  return im;
};
const madera = basico({ map: texMadera });
const lisa = basico({ color: C.estante });
enSerie(new THREE.BoxGeometry(BAY, 0.05, 0.36), madera, tablas);
enSerie(new THREE.BoxGeometry(0.07, ARRIBA + 0.1, 0.36), lisa, costados);
enSerie(new THREE.BoxGeometry(BAY + 0.16, 0.12, 0.42), lisa, coronas);
const texBrillo = textura(256, 512, (g, w, h) => {
  const gr = g.createRadialGradient(128, 120, 0, 128, 120, 150);
  gr.addColorStop(0, C.brillo + '0.75)'); gr.addColorStop(0.45, C.brillo + '0.32)'); gr.addColorStop(1, C.brillo + '0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
enSerie(new THREE.PlaneGeometry(BAY * 1.25, 4.2), basico({ map: texBrillo, transparent: true, depthWrite: false }), brillos);
enSerie(new THREE.BoxGeometry(LW, LH, 0.05), basico({ color: C.canto }), lugares.map((l) => l.cuerpo));

// ---------- tapas: una serie por libro, para poder saber cuál se tocó ----------
const tapas = [];   // InstancedMesh por libro
const libroDe = new Map();  // InstancedMesh -> { libro, lugares: [] }
async function ponerTapas() {
  let libros = [];
  try { libros = (await window.cargarLibros()).filter((b) => b.imagen); } catch (e) { libros = []; }
  if (!libros.length) return;
  // se reparten los libros en orden por los lugares
  const porLibro = libros.map(() => []);
  lugares.forEach((l, i) => porLibro[i % libros.length].push(l));
  const cargador = new THREE.TextureLoader();
  const geo = new THREE.PlaneGeometry(LW, LH);
  libros.forEach((b, j) => {
    const mat = basico({ color: '#2a2019' });
    const im = enSerie(geo, mat, porLibro[j].map((l) => l.frente));
    tapas.push(im);
    libroDe.set(im, { libro: b, lugares: porLibro[j] });
    porLibro[j].forEach((l) => { l.libro = b; });
    cargador.load(b.imagen, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = t; mat.color.set('#ffffff'); mat.needsUpdate = true;
    });
  });
}

// ---------- cámara: paseo y acercamiento ----------
const D = 0.16;                       // desfasaje para que arranque con un módulo a la derecha
let th = D + PASO * 0.5, objetivoTh = D, foco = null, volviendo = true;
const pos = new THREE.Vector3(), mira = new THREE.Vector3(), quierePos = new THREE.Vector3(), quiereMira = new THREE.Vector3();
function poseDePaseo(angulo, destinoPos, destinoMira) {
  const celu = esCelu();
  const r = celu ? 14.9 : 15.4, yaw = celu ? 0.3 : -0.28, y = celu ? 1.55 : 1.65, pitch = celu ? -0.05 : -0.04;
  destinoPos.set(r * Math.cos(angulo), y, r * Math.sin(angulo));
  const tan = new THREE.Vector3(Math.sin(angulo), 0, -Math.cos(angulo));
  const nor = new THREE.Vector3(Math.cos(angulo), 0, Math.sin(angulo));
  destinoMira.copy(destinoPos).add(tan.multiplyScalar(Math.cos(yaw)).add(nor.multiplyScalar(Math.sin(yaw)))).add(new THREE.Vector3(0, pitch, 0));
}
function poseDeFoco(l, destinoPos, destinoMira) {
  const d = esCelu() ? 2.6 : 2.1;
  destinoPos.copy(l.centro).addScaledVector(l.normal, d);
  destinoPos.y = l.centro.y + (esCelu() ? 0.15 : 0.05);
  destinoMira.copy(l.centro);
}
poseDePaseo(th, pos, mira);

// ---------- interfaz ----------
const ficha = $('.recorrido__ficha'), pastilla = $('.recorrido__pastilla');
const ayudaPaseo = $('[data-paseo]'), ayudaCerca = $('[data-cerca]');
const urlLibro = (b) => `libro.html?id=${encodeURIComponent(b.id)}`;
function enfocar(l) {
  const datos = { libro: l.libro };
  foco = { libro: l.libro, lugar: l };
  $('.recorrido__ficha-titulo', ficha).textContent = datos.libro.titulo;
  $('.recorrido__ficha-autor', ficha).textContent = datos.libro.autor || '';
  const precio = window.precioTexto ? window.precioTexto(datos.libro.precio) : '';
  $('.recorrido__ficha-precio', ficha).textContent = precio ? `Precio: ${precio}` : '';
  $('.recorrido__ficha-ver', ficha).href = urlLibro(datos.libro);
  pastilla.href = urlLibro(datos.libro);
  ficha.hidden = false;
  ayudaPaseo.hidden = true; ayudaCerca.hidden = false;
  main.classList.add('recorrido--cerca');
}
function volver() {
  if (!foco) return;
  // sigue el paseo desde donde está la cámara
  objetivoTh = Math.atan2(pos.z, pos.x);
  th = objetivoTh;
  foco = null; volviendo = true;
  ficha.hidden = true; pastilla.hidden = true;
  ayudaPaseo.hidden = false; ayudaCerca.hidden = true;
  main.classList.remove('recorrido--cerca');
}

// ---------- caminar ----------
main.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (foco) { volver(); return; }
  const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  objetivoTh -= dy * 0.0016;
}, { passive: false });

let arrastre = null;
lienzo.addEventListener('pointerdown', (e) => {
  arrastre = { x: e.clientX, y: e.clientY, th: objetivoTh, movio: false };
  lienzo.setPointerCapture(e.pointerId);
});
lienzo.addEventListener('pointermove', (e) => {
  if (!arrastre) { pasarPor(e); return; }
  const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
  if (!arrastre.movio && Math.hypot(dx, dy) < 6) return;
  if (!arrastre.movio && foco) volver();
  arrastre.movio = true;
  lienzo.classList.add('arrastrando');
  const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  objetivoTh = arrastre.th + d * (esCelu() ? 0.0042 : 0.0022);
});
const soltar = (e) => {
  if (!arrastre) return;
  const fueClic = !arrastre.movio;
  arrastre = null;
  lienzo.classList.remove('arrastrando');
  if (fueClic) tocar(e);
};
lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointercancel', () => { arrastre = null; lienzo.classList.remove('arrastrando'); });

const paso = (dir) => {
  if (foco) volver();
  objetivoTh = (Math.round((objetivoTh - D) / PASO) - dir) * PASO + D;
};
document.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => paso(Number(b.dataset.paso))));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') volver();
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); paso(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); paso(-1); }
});

// ---------- tocar un libro ----------
const rayo = new THREE.Raycaster();
const puntero = new THREE.Vector2();
const arribaV = new THREE.Vector3(0, 1, 0), lado = new THREE.Vector3(), punto = new THREE.Vector3();
function tocado(e) {
  const r = lienzo.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  const { origin, direction } = rayo.ray;
  let mejor = null, mejorT = 14;
  for (const l of lugares) {
    if (!l.libro) continue;
    const den = direction.dot(l.normal);
    if (den >= -1e-4) continue;                       // de espaldas
    const t = punto.copy(l.centro).sub(origin).dot(l.normal) / den;
    if (t <= 0 || t >= mejorT) continue;
    punto.copy(origin).addScaledVector(direction, t).sub(l.centro);
    lado.crossVectors(arribaV, l.normal);
    if (Math.abs(punto.dot(lado)) <= LW / 2 && Math.abs(punto.y) <= LH / 2) { mejor = l; mejorT = t; }
  }
  return mejor;
}
function tocar(e) {
  const l = tocado(e);
  if (!l) { volver(); return; }
  if (foco && foco.lugar === l) { location.href = urlLibro(l.libro); return; }
  enfocar(l);
}
function pasarPor(e) {
  if (esCelu()) return;
  const l = tocado(e);
  lienzo.classList.toggle('sobre-libro', !!l);
  const enElFoco = l && foco && l === foco.lugar;
  pastilla.hidden = !enElFoco;
  if (enElFoco) pastilla.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
}

// ---------- tamaño y cuadro a cuadro ----------
function medir() {
  const w = main.clientWidth, h = main.clientHeight;
  renderer.setSize(w, h, false);
  camara.aspect = w / h;
  camara.fov = w >= h ? 56 : 70;
  camara.updateProjectionMatrix();
}
addEventListener('resize', medir);
medir();

let antes = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.1, (ahora - antes) / 1000);
  antes = ahora;
  const k = quieto ? 1 : 1 - Math.exp(-dt / 0.36);
  const kFoco = quieto ? 1 : 1 - Math.exp(-dt / 0.22);
  if (foco) {
    poseDeFoco(foco.lugar, quierePos, quiereMira);
    pos.lerp(quierePos, kFoco); mira.lerp(quiereMira, kFoco);
    if (esCelu()) {
      // en el celu el botón aparece solo, sobre el libro
      const p = foco.lugar.centro.clone().project(camara);
      const r = lienzo.getBoundingClientRect();
      pastilla.hidden = false;
      pastilla.style.transform = `translate(${r.left + (p.x + 1) / 2 * r.width}px, ${r.top + (1 - p.y) / 2 * r.height}px)`;
    }
  } else {
    th += (objetivoTh - th) * k;
    poseDePaseo(th, quierePos, quiereMira);
    if (volviendo) {
      pos.lerp(quierePos, kFoco); mira.lerp(quiereMira, kFoco);
      if (pos.distanceTo(quierePos) < 0.01) volviendo = false;
    } else { pos.copy(quierePos); mira.copy(quiereMira); }
  }
  camara.position.copy(pos);
  camara.lookAt(mira);
  renderer.render(escena, camara);
  requestAnimationFrame(cuadro);
}

// fichero.js define cargarLibros cuando termina de cargar
const arrancar = () => { ponerTapas(); requestAnimationFrame(cuadro); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
else arrancar();
