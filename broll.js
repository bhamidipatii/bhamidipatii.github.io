/* =========================================================
   B-Roll: one roll of film.
   Every photo is a frame on a 35mm strip. Scrolling winds the roll through the gate
   (sideways on desktop, top-to-bottom on phones). Frames sit as colour negatives and
   develop into the real photo as they reach the middle, portrait shots turning upright
   the way they'd sit sideways on a real negative. Click a frame to open it.
   Uses the globals from main.js: gsap, ScrollTrigger, lenis, $, $$, reduceMotion.
   ========================================================= */
(() => {
  // id, width, height
  const PHOTOS = [
    ["b01", 1100, 618], ["b02", 1100, 618], ["b03", 734, 1100], ["b04", 1100, 733], ["b05", 733, 1100], ["b06", 733, 1100],
    ["b07", 1100, 733], ["b08", 733, 1100], ["b09", 733, 1100], ["b10", 1100, 733], ["b11", 733, 1100], ["b12", 619, 1100],
    ["b13", 1100, 733], ["b14", 1100, 733], ["b15", 733, 1100], ["b16", 826, 1100], ["b17", 619, 1100], ["b18", 733, 1100],
    ["b19", 733, 1100], ["b20", 733, 1100], ["b21", 733, 1100], ["b22", 1100, 733], ["b23", 1100, 826], ["b24", 1100, 733],
    ["b25", 1100, 733], ["b26", 1100, 733], ["b27", 1100, 733], ["b28", 825, 1100], ["b29", 1100, 733], ["b30", 1100, 733],
    ["b31", 1100, 733], ["b32", 1100, 826], ["b33", 1100, 733], ["b34", 1100, 826], ["b35", 1100, 826], ["b36", 826, 1100],
    ["b37", 1100, 826], ["b38", 1100, 826], ["b39", 1100, 733], ["b40", 733, 1100], ["b41", 1100, 733], ["b42", 1100, 733],
    ["b43", 1100, 733], ["b44", 1100, 733], ["b45", 1100, 733], ["b46", 1100, 733], ["b47", 1100, 733], ["b48", 1100, 733],
    ["b49", 1100, 826], ["b50", 733, 1100], ["b51", 1100, 733], ["b52", 1100, 733], ["b53", 1100, 733], ["b54", 1100, 733],
    ["b55", 1100, 826], ["b56", 733, 1100],
  ].map(([id, w, h], i) => ({ id, w, h, n: i + 1, tall: h > w }));
  const N = PHOTOS.length;
  const nn = (n) => String(n).padStart(2, "0");
  const src = (p, big) => `images/broll/${p.id}${big ? "@2x" : ""}.jpg`;

  const roll = $("[data-roll]"), strip = $("[data-roll-strip]"), count = $("[data-roll-n]"), hint = $("[data-roll-hint]");
  strip.innerHTML = PHOTOS.map((p, i) => `
    <button type="button" class="fr${p.tall ? " fr--tall" : ""}" data-open="${i}" data-cursor="View" aria-label="Open photo ${p.n} of ${N}">
      <span class="fr__edge fr__edge--t mono" aria-hidden="true">AB 400</span>
      <span class="fr__win"><img src="images/broll/${p.id}.jpg" alt="Photo ${p.n} by Aditya" loading="lazy" decoding="async" draggable="false" /><i class="fr__mask"></i></span>
      <span class="fr__edge fr__edge--b mono" aria-hidden="true">◀ ${p.n} · ${p.n}A</span>
    </button>`).join("");
  const frames = $$(".fr", strip), imgs = frames.map((f) => $("img", f)), masks = frames.map((f) => $(".fr__mask", f));

  /* ---------- size the frames to the screen ---------- */
  const vertical = () => innerWidth <= 700;
  let W, H, centers = [];
  const measure = () => (centers = frames.map((f) => (vertical() ? f.offsetTop + f.offsetHeight / 2 : f.offsetLeft + f.offsetWidth / 2)));
  const size = () => {
    if (vertical()) { W = Math.round(Math.min(innerWidth * 0.74, 520)); H = Math.round(W / 1.5); }
    else { H = Math.round(Math.min(innerHeight * 0.5, innerWidth * 0.3, 520)); W = Math.round(H * 1.5); }
    roll.style.setProperty("--W", W + "px");
    roll.style.setProperty("--H", H + "px");
    roll.classList.toggle("is-vertical", vertical());
    measure();
  };
  size();

  /* ---------- develop: negative far from the gate, the real photo at the gate ---------- */
  let cur = -1;
  const develop = () => {
    const r = strip.getBoundingClientRect();
    const v = vertical(), mid = v ? innerHeight / 2 : innerWidth / 2, base = v ? r.top : r.left, span = (v ? H : W) * 0.95;
    let best = 0, bestD = Infinity;
    for (let i = 0; i < N; i++) {
      const d = base + centers[i] - mid, ad = Math.abs(d);
      if (ad < bestD) { bestD = ad; best = i; }
      if (ad > (v ? innerHeight : innerWidth)) continue;            // off screen: leave it as it was
      const neg = reduceMotion ? 0 : Math.min(1, Math.max(0, (ad - span * 0.18) / span));
      imgs[i].style.filter = neg > 0.01 ? `invert(${neg.toFixed(3)}) contrast(${(1 - neg * 0.12).toFixed(3)})` : "";
      masks[i].style.opacity = (neg * 0.62).toFixed(3);
      if (PHOTOS[i].tall) imgs[i].style.transform = `translate(-50%, -50%) rotate(${(neg * 90).toFixed(2)}deg) scale(${(2 / 3 + neg / 3).toFixed(4)})`;
    }
    if (best !== cur) { cur = best; count.textContent = nn(best + 1); frames.forEach((f, k) => f.classList.toggle("is-gate", k === best)); }
  };

  /* ---------- wind the roll ---------- */
  let tween = null;
  const build = () => {
    if (tween) { tween.scrollTrigger && tween.scrollTrigger.kill(); tween.kill(); tween = null; gsap.set(strip, { clearProps: "transform" }); }
    size();
    if (!vertical()) {
      // desktop: the section holds still while vertical scrolling winds the strip sideways
      const dist = () => strip.scrollWidth - innerWidth;
      tween = gsap.to(strip, { x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: roll, start: "top top", end: () => "+=" + Math.round(dist() / 3.2), pin: true, scrub: 0.6, invalidateOnRefresh: true } });
    }
    ScrollTrigger.refresh();
    develop();
  };
  build();
  gsap.ticker.add(develop);
  let wasVertical = vertical();
  addEventListener("resize", () => { if (vertical() !== wasVertical) { wasVertical = vertical(); build(); } else { size(); develop(); } });
  const hideHint = () => { hint && hint.classList.add("is-gone"); removeEventListener("scroll", hideHint); };
  addEventListener("scroll", hideHint, { passive: true });
  addEventListener("load", measure);

  /* ---------- viewer ---------- */
  const lb = $("[data-br-lb]"), lbImg = $("img", lb), lbNum = $("[data-lb-num]", lb);
  let at = 0, lastFocus = null;
  const mod = (a) => ((a % N) + N) % N;
  const show = (i, dir = 0) => {
    at = mod(i);
    const p = PHOTOS[at];
    lbImg.src = src(p);
    const big = new Image(); big.onload = () => { if (PHOTOS[at] === p) lbImg.src = big.src; }; big.src = src(p, true);
    lbImg.alt = `Photo ${p.n} by Aditya`;
    lbNum.textContent = `${nn(p.n)} / ${N}`;
    if (!reduceMotion && dir) gsap.fromTo(lbImg, { x: dir * 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: "expo.out" });
    [1, -1].forEach((k) => { const im = new Image(); im.src = src(PHOTOS[mod(at + k)], true); });
  };
  const open = (i) => {
    lastFocus = document.activeElement;
    lb.hidden = false; lenis && lenis.stop();
    show(i);
    if (!reduceMotion) { gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: 0.35 }); gsap.fromTo(lbImg, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: "expo.out" }); }
    $("[data-lb-close]", lb).focus({ preventScroll: true });
  };
  const close = () => { lb.hidden = true; lenis && lenis.start(); lastFocus && lastFocus.focus({ preventScroll: true }); };
  strip.addEventListener("click", (e) => { const f = e.target.closest(".fr"); if (f) open(+f.dataset.open); });
  $("[data-lb-prev]", lb).addEventListener("click", () => show(at - 1, -1));
  $("[data-lb-next]", lb).addEventListener("click", () => show(at + 1, 1));
  $("[data-lb-close]", lb).addEventListener("click", close);
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.classList.contains("br-lb__fig")) close(); });
  addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowRight") show(at + 1, 1);
    if (e.key === "ArrowLeft") show(at - 1, -1);
  });
  let sx = null;
  lb.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
})();
