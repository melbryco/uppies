// UPPIES 3D viewer: loads the real printed parts (exported from
// UPPIES_PetBowlStand.3mf) and swaps them as the customer picks options.
// Units are cm. Y is up, the front of the stand faces +Z.
import * as THREE from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";

const CONFIG = window.UPPIES_CONFIG;
const host = document.getElementById("viewer3d");
const MODEL_DIR = "models/";
const BASE_LEG_CM = 7;          // the plate and name plate files sit on the 7cm legs
const TILT = Math.atan(0.2704);   // measured plate slope (15.1 degrees)
// plate top surface (on 7cm legs), measured from the model: Y = -0.2704 * Z + 10.463
const plateTopY = z => -0.2704 * z + 10.463;
// centre of the hole on the top surface (Z, cm) and its real radius, measured per plate file
const holeCentreZ = cm => 2.645 - (cm - 11) * 0.484;
const holeRadius = cm => cm / 2 + 0.07;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
const HOME_DIR = new THREE.Vector3(30, 22, 44).normalize();
let homeDist = 56;
function goHome() {
  camera.position.copy(controls ? controls.target : new THREE.Vector3()).addScaledVector(HOME_DIR, homeDist * (camera.aspect < 1 ? 1.12 : 1));
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 28;
controls.maxDistance = 90;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.0;
let touched = false;
controls.addEventListener("start", () => { controls.autoRotate = false; touched = true; host.classList.add("touched"); });

scene.add(new THREE.HemisphereLight(0xfff6e8, 0xb89670, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.1);
sun.position.set(16, 40, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffe2c2, 0.8);
fill.position.set(-30, 18, 10);
scene.add(fill);

const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ---------- materials (matte PLA look) ----------
const pla = () => new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
const M = { plate: pla(), legs: pla(), name: pla(), label: pla() };
M.label.color.set("#ffffff");
const ceramic = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.22, metalness: 0, side: THREE.DoubleSide });

// ---------- part loading (compact binary meshes made from the 3MF) ----------
const cache = new Map();
function loadPart(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(MODEL_DIR + name + ".json").then(r => {
      if (!r.ok) throw new Error("missing " + name);
      return r.json();
    }).then(j => {
      const bin = atob(j.b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const buf = u8.buffer;
      const dv = new DataView(buf);
      const nv = dv.getUint32(0, true), nt = dv.getUint32(4, true);
      const f = new Float32Array(buf, 8, 6);
      const q = new Uint16Array(buf, 32, nv * 3);
      const idx = new Uint16Array(buf, 32 + nv * 6, nt * 3);
      const pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = f[k] + q[i * 3 + k] * f[3 + k];
      let g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
      g = g.toNonIndexed();          // crisp flat shading like a print
      g.computeVertexNormals();
      return g;
    }));
  }
  return cache.get(name);
}
function mesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- scene graph ----------
const stand = new THREE.Group();          // whole stand, centred on the floor
scene.add(stand);
const legsGroup = new THREE.Group();
const topGroup = new THREE.Group();       // plate + name plate + bowl, moves up with the legs
stand.add(legsGroup, topGroup);
const slots = { legL: null, legR: null, plate: null };
function swap(slot, parent, geo, mat) {
  if (slots[slot]) parent.remove(slots[slot]);
  slots[slot] = mesh(geo, mat);
  parent.add(slots[slot]);
}

// name plate body + white label + name text
Promise.all([loadPart("nameplate-body"), loadPart("nameplate-label")]).then(([body, label]) => {
  topGroup.add(mesh(body, M.name), mesh(label, M.label));
});
const canvas = document.createElement("canvas");
canvas.width = 1280; canvas.height = 280;           // label is about 12.8 x 2.8 cm
const tex = new THREE.CanvasTexture(canvas);
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = 8;
const textMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55 });
const textPlane = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2.8), textMat);
textPlane.position.set(0.03, 14.67, -8.08 + 0.03);
topGroup.add(textPlane);

let paintToken = 0;
async function paintName(name, fontCss) {
  const token = ++paintToken;
  const fam = fontCss.replace(/'/g, "");
  try { await document.fonts.load(`120px "${fam}"`, name); } catch (e) {}
  if (token !== paintToken) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  let size = 190;
  ctx.font = `${size}px "${fam}", sans-serif`;
  const w = ctx.measureText(name).width, max = canvas.width * 0.84;
  if (w > max) { size = size * max / w; ctx.font = `${size}px "${fam}", sans-serif`; }
  ctx.fillStyle = "#151515";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, canvas.width / 2, canvas.height / 2 + size * 0.05);
  tex.needsUpdate = true;
}

// a plain ceramic bowl sitting in the hole (not sold, just for scale)
let bowl = null;
function placeBowl(holeCm) {
  if (bowl) topGroup.remove(bowl);
  // profile in the bowl's own frame: y = 0 is the plate's top surface.
  // The outer wall passes just inside the hole and the lip rests flat on the plate.
  const rh = holeRadius(holeCm), w = rh - 0.06;
  const prof = [
    [0, -3.4], [w - 1.9, -3.4], [w - 0.9, -3.0], [w - 0.3, -1.8], [w, 0],
    [rh + 1.1, 0], [rh + 1.25, 0.15], [rh + 1.2, 0.4], [rh + 0.9, 0.5],
    [w - 0.35, 0.45], [w - 0.7, -1.5], [w - 1.3, -2.7], [w - 2.3, -3.0], [0, -3.0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  bowl = mesh(new THREE.LatheGeometry(prof, 96), ceramic);
  const zc = holeCentreZ(holeCm);
  bowl.position.set(0, plateTopY(zc) + 0.005, zc);
  bowl.rotation.x = TILT;
  bowl.visible = showBowl;
  topGroup.add(bowl);
}
let showBowl = true;

// ---------- size overlay: leg length + bowl hole ----------
let showSizes = false;
const sizes = new THREE.Group();
sizes.visible = false;
stand.add(sizes);
const lineMat = new THREE.LineBasicMaterial({ color: 0x5a2323, depthTest: false, transparent: true });
const dashMat = new THREE.LineDashedMaterial({ color: 0x5a2323, dashSize: 0.6, gapSize: 0.4, depthTest: false, transparent: true });
function line(points, mat) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)));
  const l = new THREE.Line(g, mat);
  if (mat === dashMat) l.computeLineDistances();
  l.renderOrder = 10;
  return l;
}
function label(lines, at) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  const fs = 44, pad = 18;
  x.font = `800 ${fs}px Nunito, sans-serif`;
  const w = Math.max(...lines.map(t => x.measureText(t).width)) + pad * 2;
  const h = lines.length * fs * 1.15 + pad * 1.4;
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  x.font = `800 ${fs}px Nunito, sans-serif`;
  x.fillStyle = "#fff"; x.strokeStyle = "#5a2323"; x.lineWidth = 5;
  x.beginPath(); x.roundRect(3, 3, c.width - 6, c.height - 6, 22); x.fill(); x.stroke();
  x.fillStyle = "#5a2323"; x.textBaseline = "top";
  lines.forEach((t, i) => x.fillText(t, pad, pad * 0.7 + i * fs * 1.15));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  const k = 0.028; sp.scale.set(c.width * k, c.height * k, 1);
  sp.position.set(...at); sp.renderOrder = 11;
  return sp;
}
function buildSizes(legCm, holeCm, customLeg, customHole) {
  sizes.clear();
  const tick = 0.6;
  // stand height: floor to the top of the bowl plate at the front (as on the product photos)
  const H = legCm + 1, X = -10.8, Z = 9.4;
  sizes.add(line([[X, 0, Z], [X, H, Z]], lineMat));
  sizes.add(line([[X - tick, 0, Z], [X + tick, 0, Z]], lineMat));
  sizes.add(line([[X - tick, H, Z], [X + tick, H, Z]], lineMat));
  sizes.add(label(customLeg ? ["Height: custom"] : [`Height ${H}cm`, `(${legCm}cm legs)`], [X + 3.4, H * 0.42, Z + 3.5]));
  // 19cm plate, along the front edge
  const lift = legCm - BASE_LEG_CM, yF = lift + plateTopY(9.18);
  sizes.add(line([[-9.5, yF + 0.15, Z], [9.5, yF + 0.15, Z]], dashMat));
  sizes.add(label(["19 x 19cm plate"], [4.5, yF - 1.6, Z + 1.5]));
  // bowl hole, across the hole on the tilted plate
  const zc = holeCentreZ(holeCm);
  const y = lift + plateTopY(zc) + 0.6;
  const r = holeRadius(holeCm);
  sizes.add(line([[-r, y, zc], [r, y, zc]], dashMat));
  sizes.add(line([[-r, y - 0.5, zc], [-r, y + 0.5, zc]], lineMat));
  sizes.add(line([[r, y - 0.5, zc], [r, y + 0.5, zc]], lineMat));
  sizes.add(label([customHole ? "Hole: custom" : `Hole ${holeCm}cm`], [0, y + 2.6, zc - 1]));
}

// ---------- apply a customer's choices ----------
let cur = {};
function nearest(list, i, fallbackCm) {
  const o = list[i];
  return o.custom ? fallbackCm : o.cm;
}
function update(s) {
  const customLeg = !!CONFIG.heights[s.height].custom, customHole = !!CONFIG.bowlSizes[s.size].custom;
  const totalCm = nearest(CONFIG.heights, s.height, 10);
  const legCm = totalCm - 1;
  const holeCm = nearest(CONFIG.bowlSizes, s.size, 12);

  if (cur.legCm !== legCm) {
    cur.legCm = legCm;
    Promise.all([loadPart(`leg-left-${legCm}`), loadPart(`leg-right-${legCm}`)]).then(([l, r]) => {
      if (cur.legCm !== legCm) return;
      swap("legL", legsGroup, l, M.legs);
      swap("legR", legsGroup, r, M.legs);
    });
    topGroup.position.y = legCm - BASE_LEG_CM;
    controls.target.set(0, (legCm + 7) / 2 + 0.5, 0);
    homeDist = (54 + (legCm - 7) * 1.8) * (showSizes ? 1.12 : 1);
    if (!touched) goHome();
  }
  if (cur.holeCm !== holeCm) {
    cur.holeCm = holeCm;
    loadPart(`plate-${holeCm}`).then(g => { if (cur.holeCm === holeCm) swap("plate", topGroup, g, M.plate); });
    placeBowl(holeCm);
  }
  Object.assign(cur, { customLeg, customHole });
  buildSizes(legCm, holeCm, customLeg, customHole);
  M.plate.color.set(CONFIG.fruitColours[s.bowl].hex);
  M.name.color.set(CONFIG.fruitColours[s.plate].hex);
  M.legs.color.set(CONFIG.legColours[s.leg].hex);
  paintName((s.name || "").trim() || "Your pet", CONFIG.fonts[s.font].css);
}

// ---------- sizing + loop ----------
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host);
resize();
goHome();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

window.uppies3d = {
  update,
  _debug: { camera, controls },
  resetView() { touched = false; goHome(); controls.autoRotate = true; },
  toggleBowl(v) { showBowl = v; if (bowl) bowl.visible = v; },
  toggleSizes(v) {
    showSizes = v; sizes.visible = v;
    homeDist = (54 + (cur.legCm - 7) * 1.8) * (v ? 1.12 : 1);
    if (!touched) goHome();
  },
};
// redraw the size labels once the page font has loaded
document.fonts && document.fonts.load('800 44px Nunito').then(() => { if (cur.legCm) buildSizes(cur.legCm, cur.holeCm, cur.customLeg, cur.customHole); });
window.dispatchEvent(new Event("uppies3d-ready"));
