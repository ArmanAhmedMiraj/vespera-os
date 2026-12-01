// Low-poly 3D models for island facilities: operations hub, homes, hospital, clinic, market,
// school, police, fire, government office, solar farm, water works, port, salt works, relay mast.
// Every model stands on y = 0 and is roughly 8–14 map units across, so it reads at island scale.
import * as THREE from 'three';

const M = {}; // shared materials, created once
function mats() {
  if (M.wall) return M;
  const lam = c => new THREE.MeshLambertMaterial({ color: c });
  Object.assign(M, {
    wall: lam(0xE9E4D8), wallWarm: lam(0xD8C8A8), dark: lam(0x243447), roofRed: lam(0xB5523B),
    roofBlue: lam(0x2F5D8A), roofGreen: lam(0x3E7C59), roofGold: lam(0xC99A3E), red: lam(0xD9381E),
    white: lam(0xF7F7F2), metal: lam(0x8A96A3), concrete: lam(0x9CA3AF), wood: lam(0x8B6B47),
    salt: lam(0xF1EEE4),
    solar: new THREE.MeshPhongMaterial({ color: 0x1D4ED8, emissive: 0x0B2459, shininess: 80 }),
    water: new THREE.MeshPhongMaterial({ color: 0x3B82F6, emissive: 0x0B2A5A, shininess: 60, transparent: true, opacity: 0.9 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xFFD98A })
  });
  return M;
}

const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  return mesh;
};
const roof = (w, h, d, m, x, y, z) => { // four-sided pyramid roof
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, h, 4), m);
  mesh.rotation.y = Math.PI / 4;
  mesh.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  mesh.position.set(x, y + h / 2, z);
  return mesh;
};

function house(g, m, x, z, s = 1, roofMat) {
  g.add(box(3.4 * s, 2.6 * s, 3 * s, m.wallWarm, x, 0, z));
  g.add(roof(3.8 * s, 1.8 * s, 3.4 * s, roofMat || m.roofRed, x, 2.6 * s, z));
}

const BUILDERS = {
  hub(g, m) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.4, 4, 6), m.dark);
    base.position.y = 2; g.add(base);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 0.8, 6), m.glow);
    band.position.y = 3.2; g.add(band);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 14, 6), m.metal);
    mast.position.y = 11; g.add(mast);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 0.4, 1, 10), m.white);
    dish.position.set(0, 9, 0); dish.rotation.z = 0.5; g.add(dish);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 12), new THREE.MeshBasicMaterial({ color: 0x45D6C4 }));
    tip.position.y = 18.5; g.add(tip);
    g.userData.tip = tip;
  },
  homes(g, m) {
    [[-4, -3], [1, -4], [-3, 2.5], [2.5, 1.5], [6, -1]].forEach(([x, z], i) => house(g, m, x, z, i % 2 ? 1 : 0.85, i % 3 ? m.roofRed : m.roofBlue));
  },
  hospital(g, m) {
    g.add(box(11, 5, 7, m.white));
    g.add(box(5, 7.5, 5, m.white, -1, 0, 0));
    g.add(box(4.4, 0.5, 1.2, m.red, -1, 7.5, 0));
    g.add(box(1.2, 0.5, 4.4, m.red, -1, 7.5, 0));
    g.add(box(2, 2.2, 0.3, m.roofBlue, 3, 0, 3.6));
  },
  clinic(g, m) {
    g.add(box(6.5, 3.4, 5, m.white));
    g.add(box(3, 0.4, 0.9, m.red, 0, 3.4, 0));
    g.add(box(0.9, 0.4, 3, m.red, 0, 3.4, 0));
  },
  market(g, m) {
    [m.roofRed, m.roofGold, m.roofGreen, m.roofBlue].forEach((rm, i) => {
      const x = -4.5 + i * 3, z = i % 2 ? 1.5 : -1.5;
      g.add(box(2.6, 2, 2.6, m.wood, x, 0, z));
      g.add(roof(3.2, 1.6, 3.2, rm, x, 2, z));
    });
  },
  school(g, m) {
    g.add(box(10, 3.6, 5, m.wallWarm));
    g.add(roof(10.6, 2, 5.6, m.roofGreen, 0, 3.6, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 5), m.metal);
    pole.position.set(6.5, 3.5, 2); g.add(pole);
    g.add(box(2, 1.2, 0.1, m.roofGold, 7.5, 5.6, 2));
  },
  police(g, m) {
    g.add(box(6.5, 3.6, 5, m.wall));
    g.add(box(6.8, 0.6, 5.3, m.roofBlue, 0, 3.6, 0));
    g.add(box(1, 0.8, 1, new THREE.MeshBasicMaterial({ color: 0x3B82F6 }), 0, 4.2, 0));
  },
  fire(g, m) {
    g.add(box(7, 4.4, 5.5, m.red));
    g.add(box(2.4, 2.8, 0.2, m.dark, -1.5, 0, 2.8));
    g.add(box(2.4, 2.8, 0.2, m.dark, 1.5, 0, 2.8));
    g.add(box(1.4, 7, 1.4, m.red, 4, 0, -1.5));
  },
  gov(g, m) {
    g.add(box(10, 1, 7, m.concrete));
    g.add(box(8, 5, 5.5, m.wall, 0, 1, 0));
    for (let i = 0; i < 5; i++) g.add(box(0.6, 4.5, 0.6, m.white, -3.2 + i * 1.6, 1, 3.2));
    g.add(roof(9, 2.4, 6.5, m.roofGold, 0, 6, 0));
  },
  solar(g, m) {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 2.2), m.solar);
      p.position.set(-4 + c * 4, 1.4, -1.6 + r * 3.2);
      p.rotation.x = -0.45;
      g.add(p);
      g.add(box(0.25, 1.2, 0.25, m.metal, -4 + c * 4, 0, -1.6 + r * 3.2));
    }
  },
  water(g, m) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 4, 16), m.concrete);
    tank.position.y = 2; g.add(tank);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.3, 16), m.water);
    top.position.y = 4.1; g.add(top);
    g.add(box(4, 2.6, 3, m.wall, 5, 0, 0));
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3, 6), m.metal);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(2.8, 1.5, 0); g.add(pipe);
  },
  port(g, m) {
    g.add(box(14, 1, 3.5, m.wood, 5, 0, 0));
    g.add(box(3, 3, 3, m.roofBlue, -2, 0, -3.5));
    g.add(box(0.5, 9, 0.5, m.roofGold, 9, 0, -1.5));
    const arm = box(7, 0.5, 0.5, m.roofGold, 7, 8.5, -1.5);
    g.add(arm);
    [0, 1].forEach(i => g.add(box(2.4, 1.6, 1.6, i ? m.roofRed : m.roofGreen, -1 + i * 2.6, 0, 3)));
  },
  saltworks(g, m) {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) g.add(box(3.4, 0.4, 2.6, m.salt, -4 + c * 3.8, 0, -1.6 + r * 3.2));
    const pile = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.6, 7), m.salt);
    pile.position.set(6.5, 1.3, 0); g.add(pile);
  },
  relay(g, m) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.4, 20, 4, 1, true), m.metal);
    mast.position.y = 10; g.add(mast);
    [6, 12, 17].forEach(y => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1 - y * 0.03, 0.15, 4, 12), m.white);
      ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
    });
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), new THREE.MeshBasicMaterial({ color: 0xFF6A48 }));
    light.position.y = 20.5; g.add(light);
  }
};

// Returns a THREE.Group for a facility, with every mesh tagged so clicks find the facility.
export function buildFacilityMesh(f) {
  const g = new THREE.Group();
  const m = mats();
  (BUILDERS[f.type] || BUILDERS.clinic)(g, m);
  g.traverse(o => { if (o.isMesh) o.userData = { islandId: f.islandId, facilityId: f.id }; });
  return g;
}
