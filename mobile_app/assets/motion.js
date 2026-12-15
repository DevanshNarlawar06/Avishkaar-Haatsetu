// Motion inspired by the HaatSetu launch film (web/public/media/haatsetu-film.mp4):
// craft tiles that gather round one piece, a swirling ring while the kit is made,
// and a burst when a piece goes live. Pure CSS animations; reduced-motion is respected in mitti.css.
window.Motion = (function () {
  const CRAFTS = ["c009", "c021", "c033", "c046", "c064", "c077", "c101", "c160"].map((c) => "crafts/" + c + ".webp");
  const pick = (i) => CRAFTS[i % CRAFTS.length];
  const rnd = (a, b) => a + Math.random() * (b - a);

  // Tiles fly in from off-screen and settle around a centre piece.
  function mosaic(heroSrc) {
    const spots = [[-118, -58, 50], [-62, -84, 40], [62, -86, 44], [120, -52, 52], [-140, 22, 44], [-88, 58, 48],
      [-30, 82, 34], [34, 84, 40], [92, 62, 46], [144, 18, 40], [-170, -20, 30], [172, -36, 32]];
    const tiles = spots.map(([x, y, s], i) => {
      const fx = x * 3.2 + rnd(-40, 40), fy = y * 3.2 + rnd(-60, 60);
      return `<i class="tile" style="--i:${i};--s:${s}px;--x:${x}px;--y:${y}px;--r:${rnd(-9, 9).toFixed(1)}deg;--fx:${fx.toFixed(0)}px;--fy:${fy.toFixed(0)}px;--fr:${rnd(-60, 60).toFixed(0)}deg;background-image:url(${pick(i)})"></i>`;
    }).join("");
    return `<div class="mosaic" aria-hidden="true">${tiles}<i class="tile hero-tile" style="--x:0px;--y:0px;--r:-3deg;background-image:url(${heroSrc || pick(3)})"></i></div>`;
  }

  // A ring of crafts around the logo, turning slowly while the server works.
  function orbit() {
    const n = 8;
    const tiles = Array.from({ length: n }, (_, i) =>
      `<i class="tile" style="--i:${i};--a:${(360 / n) * i}deg;background-image:url(${pick(i)})"></i>`).join("");
    return `<div class="orbit" aria-hidden="true"><div class="ring">${tiles}</div><div class="core"><img src="logo.svg" alt=""></div></div>`;
  }

  // Tiles burst outward once; call after the success screen renders.
  function burst(host) {
    if (!host || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = document.createElement("div");
    el.className = "burst"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = Array.from({ length: 18 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 18 + rnd(-.2, .2), d = rnd(110, 200);
      return `<i class="tile" style="--i:${i};--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d - 40).toFixed(0)}px;--r:${rnd(-120, 120).toFixed(0)}deg;background-image:url(${pick(i)})"></i>`;
    }).join("");
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // Number the children of a fresh screen so they rise in one after another.
  function stagger(root) {
    if (!root) return;
    root.querySelectorAll(".pad > *, .stats > *, :scope > .stack > *").forEach((c, i) => c.style.setProperty("--i", Math.min(i, 10)));
  }

  return { CRAFTS, mosaic, orbit, burst, stagger };
})();
