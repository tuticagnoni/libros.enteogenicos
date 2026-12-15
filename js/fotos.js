/* Nosotros: la cinta de fotos pasa sola, despacio, y se puede arrastrar con el mouse o el dedo. */
(() => {
  const caja = document.querySelector('.fotos-cinta');
  const pista = caja?.querySelector('.fotos-cinta__pista');
  if (!pista) return;
  const quieta = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VELOCIDAD = -30;            // px por segundo, hacia la izquierda
  let x = 0, empuje = 0, arrastrando = false, ultimoX = 0, ultimoT = 0, antes = performance.now();

  const paso = (ahora) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    if (!arrastrando) {
      x += ((quieta ? 0 : VELOCIDAD) + empuje) * dt;
      empuje *= Math.pow(0.04, dt);  // al soltar, sigue un poco por inercia y frena
    }
    const ancho = pista.scrollWidth / 2;  // la pista tiene las fotos dos veces
    if (ancho) x = ((x % ancho) - ancho) % ancho;
    pista.style.transform = `translate3d(${x}px, 0, 0)`;
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);

  caja.addEventListener('pointerdown', (e) => {
    arrastrando = true; empuje = 0; ultimoX = e.clientX; ultimoT = e.timeStamp;
    caja.setPointerCapture(e.pointerId);
    caja.classList.add('arrastrando');
  });
  caja.addEventListener('pointermove', (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - ultimoX;
    const dt = Math.max(0.008, (e.timeStamp - ultimoT) / 1000);
    x += dx;
    empuje = empuje * 0.5 + (dx / dt) * 0.5;
    ultimoX = e.clientX; ultimoT = e.timeStamp;
  });
  const soltar = (e) => {
    if (!arrastrando) return;
    arrastrando = false;
    if (e.timeStamp - ultimoT > 80) empuje = 0;  // si se quedó quieto antes de soltar, no hay inercia
    empuje = Math.max(-2500, Math.min(2500, empuje));
    caja.classList.remove('arrastrando');
  };
  caja.addEventListener('pointerup', soltar);
  caja.addEventListener('pointercancel', soltar);
})();
