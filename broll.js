/* =========================================================
   B-Roll "Orbit": a ring of photos circling a 3D camera.
   Drag / scroll / arrow keys spin the ring (and the camera with it).
   A small set of cards is reused: each card swaps to the next photo
   while it is hidden behind the camera, so all 56 photos come round.
   ========================================================= */
// The photo ring starts right away; the 3D library and the camera model load in parallel behind it.
const T3 = "https://cdn.jsdelivr.net/npm/three@0.187.0";
const MODEL_URL = "models/fujifilm-xt3.usdz"; // same Sketchfab model, its lighter USDZ download (JPG textures)
const loadEl = document.querySelector(".orb__load"), pctEl = document.querySelector("[data-orb-pct]");
const libs = Promise.all([import(`${T3}/+esm`), import(`${T3}/examples/jsm/loaders/USDLoader.js/+esm`),
  import(`${T3}/examples/jsm/environments/RoomEnvironment.js/+esm`)]);
const modelBytes = (async () => {
  const res = await fetch(MODEL_URL);
  const total = Number(res.headers.get("content-length")) || 3449090;
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader(), parts = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    parts.push(value); got += value.length;
    if (pctEl) pctEl.textContent = String(Math.min(99, Math.floor((got / total) * 100))).padStart(2, "0");
  }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return buf.buffer;
})();
let THREE = null;

const TOTAL = 56;
// photos shot in portrait get portrait cards (1-based numbers)
const PORTRAIT = new Set([3, 5, 6, 8, 9, 11, 12, 15, 16, 17, 18, 19, 20, 21, 28, 36, 40, 50, 56].map((n) => n - 1));
const src = (i, kind = "-s") => `images/broll/b${String(i + 1).padStart(2, "0")}${kind}.jpg`;
const pad = (n) => String(n).padStart(2, "0");
const mod = (a, n) => ((a % n) + n) % n;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const stage = document.querySelector(".orb__stage");
const world = document.querySelector(".orb__world");
const ring = document.querySelector(".orb__ring");
const canvas = document.querySelector(".orb__model");
const nowEl = document.querySelector("[data-orb-now]");

/* ---------- geometry (recomputed on resize) ---------- */
let N = 14, R = 520, W = 240, H = 150;
const cards = [];
function layout() {
  const vw = innerWidth, vh = innerHeight, phone = vw < 760;
  N = phone ? 10 : 14;
  R = (phone ? Math.min(vw * 0.66, 300) : Math.min(vw * 0.4, vh * 0.78, 620)) * 0.93;
  W = ((2 * Math.PI * R) / N - (phone ? 6 : 10)) * 0.95; // cards nearly fill their slot: small gaps
  H = W * 0.64;
  world.style.setProperty("--globe", `${Math.round(R * (phone ? 1.45 : 1.18))}px`);
  while (cards.length < N) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "orb__card"; b.dataset.cursor = "View";
    b.innerHTML = '<img alt="" draggable="false" decoding="async" /><i class="orb__shade" aria-hidden="true"></i>';
    b.addEventListener("click", () => { if (!moved) openLb(Number(b.dataset.img)); });
    ring.appendChild(b); cards.push({ el: b, img: b.firstChild, shade: b.lastChild, idx: -1 });
  }
  cards.forEach((c, i) => {
    c.el.style.display = i < N ? "" : "none";
    c.idx = -1;
  });
}

/* ---------- spin state ---------- */
let theta = 0, vel = reduceMotion ? 0 : -0.06, target = null, moved = false, last = -1;
const AUTO = reduceMotion ? 0 : 0.045;

function render() {
  const step = 360 / N;
  let front = null, best = -2;
  for (let i = 0; i < N; i++) {
    const c = cards[i];
    const w = i * step + theta;
    const lap = Math.floor((w + 180) / 360);
    const idx = mod(i - lap * N, TOTAL);
    if (idx !== c.idx) {
      c.idx = idx; c.el.dataset.img = idx; c.img.src = src(idx);
      const p = PORTRAIT.has(idx), w2 = p ? W * 0.84 : W, h2 = p ? W * 1.12 : H;
      c.el.classList.toggle("is-p", p);
      c.el.style.width = `${w2}px`; c.el.style.height = `${h2}px`;
      c.el.style.marginLeft = `${-w2 / 2}px`; c.el.style.marginTop = `${-h2 / 2}px`;
    }
    const cos = Math.cos((w * Math.PI) / 180);
    // front cards a little bigger, ones going behind a little smaller (subtle: ~0.92x to 1.08x)
    c.el.style.transform = `rotateY(${w}deg) translateZ(${R}px) scale(${(1.0 + 0.08 * cos).toFixed(3)})`;
    c.shade.style.opacity = (0.62 * (1 - Math.max(cos, -0.2)) / 1.2).toFixed(3);
    c.el.classList.toggle("is-back", cos < 0);
    if (cos > best) { best = cos; front = c; }
  }
  if (front && front.idx !== last) {
    last = front.idx; nowEl.textContent = pad(last + 1);
    nowEl.classList.remove("flick"); void nowEl.offsetWidth; nowEl.classList.add("flick");
  }
  return front;
}

/* ---------- input: drag, wheel, keys ---------- */
let dragX = null, startX = 0;
stage.addEventListener("pointerdown", (e) => {
  dragX = startX = e.clientX; moved = false; target = null; vel = 0;
  stage.classList.add("is-drag");
});
addEventListener("pointermove", (e) => {
  if (dragX === null) return;
  const dx = e.clientX - dragX; dragX = e.clientX;
  if (Math.abs(e.clientX - startX) > 6) moved = true;
  const d = dx * (innerWidth < 760 ? 0.32 : 0.16);
  theta += d; vel = d;
});
const endDrag = () => { if (dragX === null) return; dragX = null; stage.classList.remove("is-drag"); setTimeout(() => (moved = false), 0); };
addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
stage.addEventListener("wheel", (e) => {
  e.preventDefault(); e.stopPropagation(); target = null;
  vel += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * -0.012;
  vel = Math.max(-6, Math.min(6, vel));
}, { passive: false });
const snapBy = (n) => { const step = 360 / N; target = Math.round(theta / step) * step + n * step; vel = 0; };
stage.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { snapBy(1); e.preventDefault(); }
  if (e.key === "ArrowRight") { snapBy(-1); e.preventDefault(); }
  if (e.key === "Enter" || e.key === " ") { const f = render(); if (f) openLb(f.idx); e.preventDefault(); }
});

/* ---------- 3D camera in the middle, turning with the ring ---------- */
let gl = null, model = null, spin = 0;
function makeModel() {
  const size = parseFloat(getComputedStyle(world).getPropertyValue("--globe")) || 500;
  if (!gl) {
    gl = {};
    Promise.all([libs, modelBytes]).then(([[T, { USDLoader }, { RoomEnvironment }], bytes]) => {
    THREE = T;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 5); scene.add(key);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d6cc, 0.6));
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100); cam.position.set(0, 0.55, 6); cam.lookAt(0, 0, 0);
    const pivot = new THREE.Group(); scene.add(pivot);
    Object.assign(gl, { renderer, scene, cam, pivot });
    sizeModel();
    new USDLoader().parse(bytes, "", (g) => {
      model = g;
      const box = new THREE.Box3().setFromObject(model), dim = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      model.position.sub(mid);
      const s = 2.0 / Math.max(dim.x, dim.y, dim.z); pivot.scale.setScalar(s);
      pivot.add(model);
      canvas.classList.add("ready"); loadEl?.classList.add("is-done");
      document.querySelector(".orb__poster")?.classList.add("is-gone"); // live 3D takes over from the still
      warmPhotos();
    });
    }).catch(() => loadEl?.classList.add("is-done"));
  }
  sizeModel();
  function sizeModel() {
    if (!gl.renderer) return;
    gl.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    gl.renderer.setSize(size, size, false);
  }
}
function drawModel(t) {
  if (!gl || !gl.renderer || !model) return;
  spin += (Math.sin((theta * Math.PI) / 180 * 0.35) * 0.75 - spin) * 0.12;
  gl.pivot.rotation.y = Math.PI / 2 + spin; // model's lens points along -X; turn it to face us
  gl.pivot.rotation.x = 0.1 + Math.sin(t / 1600) * 0.03;
  gl.pivot.position.y = 0.02 + Math.sin(t / 1300) * 0.04; // ring now sits across the camera, not below it
  gl.renderer.render(gl.scene, gl.cam);
}

/* ---------- loop ---------- */
function tick() {
  if (dragX === null) {
    if (target !== null) {
      const d = target - theta; theta += d * 0.14;
      if (Math.abs(d) < 0.02) { theta = target; target = null; }
    } else {
      vel *= 0.94;
      const drift = Math.abs(vel) < AUTO ? (vel > 0 ? AUTO : -AUTO) : vel;
      theta += drift;
    }
  }
  render(); drawModel(performance.now());
  requestAnimationFrame(tick);
}

/* ---------- lightbox ---------- */
const lb = document.querySelector(".orb__lb"), lbImg = lb.querySelector("img"), lbN = lb.querySelector("[data-orb-lb-n]");
let lbIdx = 0;
function showLb(i) {
  lbIdx = mod(i, TOTAL);
  lbImg.src = src(lbIdx, ""); lbImg.srcset = `${src(lbIdx, "")} 1100w, ${src(lbIdx, "@2x")} 2200w`;
  lbImg.sizes = "90vw"; lbN.textContent = pad(lbIdx + 1);
}
function openLb(i) { showLb(i); lb.hidden = false; requestAnimationFrame(() => lb.classList.add("is-open")); lb.querySelector(".orb__lb-x").focus(); }
function closeLb() { lb.classList.remove("is-open"); setTimeout(() => (lb.hidden = true), 300); stage.focus({ preventScroll: true }); }
lb.querySelector(".orb__lb-x").addEventListener("click", closeLb);
lb.querySelector(".orb__lb-prev").addEventListener("click", () => showLb(lbIdx - 1));
lb.querySelector(".orb__lb-next").addEventListener("click", () => showLb(lbIdx + 1));
lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
addEventListener("keydown", (e) => {
  if (lb.hidden) return;
  if (e.key === "Escape") closeLb();
  if (e.key === "ArrowLeft") showLb(lbIdx - 1);
  if (e.key === "ArrowRight") showLb(lbIdx + 1);
});

/* ---------- go ---------- */
layout(); makeModel(); render();
document.querySelector(".orb").classList.add("is-in");
requestAnimationFrame(tick);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { layout(); makeModel(); }, 150); });
// after the camera is in, warm the cache so swapped-in photos appear instantly
function warmPhotos() { for (let i = 0; i < TOTAL; i++) { const im = new Image(); im.src = src(i); } }
