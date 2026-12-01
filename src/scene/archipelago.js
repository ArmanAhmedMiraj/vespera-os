// 3D archipelago: Three.js scene that draws the live engine state (islands, links,
// packets, ferries, storms, batteries, reservoirs). It never changes the engine except
// through engine.act() when you paint a storm.
import * as THREE from 'three';
import { engine } from '../engine/engine.js';

export class Archipelago3D {
  // hooks.onIslandClick(id): called when an island is clicked; hooks.isExplain(): explain mode on?
  constructor(canvas3d, canvas2d, hooks = {}) {
    this.hooks = hooks;
    this.canvas3d = canvas3d;
    this.canvas2d = canvas2d;
    this.ctx2d = canvas2d.getContext('2d');
    this.use2D = false;
    this.available = false;
    this.activeTheme = 'obsidian';
    this.layers = { radio: true, power: true, water: true, sea: true, weather: true };
    this.paintStormMode = false;

    // Camera spherical orbit state (No external OrbitControls needed)
    this.camTarget = { x: 0, y: 0, z: 10 };
    this.camGoalTarget = { x: 0, y: 0, z: 10 };
    this.spherical = { radius: 640, theta: 0.08, phi: 0.92 };
    this.goalSpherical = { radius: 640, theta: 0.08, phi: 0.92 };
    this.dragging = false;
    this.panning = false;
    this.lastMouse = { x: 0, y: 0 };

    this.islandMeshes = {};
    this.batteryBars = {};
    this.waterDiscs = {};
    this.queueRings = {};
    this.nightWindowMats = [];
    this.linkLines = [];
    this.ferryMeshes = [];
    this.stormMeshes = [];

    this.initThree();
    this.bindPointer();
  }

  initThree() {
    try {
      if (typeof THREE === 'undefined') throw new Error('THREE not loaded');
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas3d, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x101C2B, 0.00055);

      this.camera = new THREE.PerspectiveCamera(42, 1, 5, 4000);
      this.raycaster = new THREE.Raycaster();
      this.mouseNDC = new THREE.Vector2();

      this.hemiLight = new THREE.HemisphereLight(0xFFD9A0, 0x0B1522, 0.8);
      this.scene.add(this.hemiLight);
      this.sunLight = new THREE.DirectionalLight(0xFFCF87, 1.45);
      this.sunLight.position.set(220, 380, 180);
      this.scene.add(this.sunLight);

      this.groups = {
        world: new THREE.Group(),
        radio: new THREE.Group(),
        power: new THREE.Group(),
        water: new THREE.Group(),
        sea: new THREE.Group(),
        weather: new THREE.Group()
      };
      Object.values(this.groups).forEach(g => this.scene.add(g));

      this.buildSkyAndOcean();
      this.buildIslands();
      this.buildRadioAndPackets();
      this.buildShipping();
      this.buildRain();
      this.applyTheme('obsidian');
      this.available = true;
      this.resize();
    } catch (err) {
      console.warn('WebGL fallback to 2D canvas:', err);
      this.available = false;
      this.set2DMode(true);
    }
  }

  set2DMode(flag) {
    this.use2D = flag || !this.available;
    this.canvas3d.style.display = this.use2D ? 'none' : 'block';
    this.canvas2d.style.display = this.use2D ? 'block' : 'none';
    this.resize();
  }

  buildSkyAndOcean() {
    // Atmospheric Sky Dome
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x09111E) },
      uHor: { value: new THREE.Color(0x1E2E42) }
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyUniforms,
      vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; varying vec3 vPos; void main(){ float h=clamp(normalize(vPos).y*1.6,0.0,1.0); gl_FragColor=vec4(mix(uHor,uTop,pow(h,0.75)),1.0); }`
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 16), skyMat));

    // Animated Fresnel Ocean Shader with Shoreline Foam
    const islandVecs = engine.islands.map(i => new THREE.Vector3(i.x - 500, i.y - 300, i.radius));
    const stormVecs = Array(6).fill(0).map(() => new THREE.Vector4(-9999, -9999, 1, 0));
    this.oceanUniforms = {
      uTime: { value: 0 },
      uIslands: { value: islandVecs },
      uStorms: { value: stormVecs },
      uDeep: { value: new THREE.Color(0x071A2B) },
      uMid: { value: new THREE.Color(0x0B2840) },
      uShallow: { value: new THREE.Color(0x114563) },
      uReflect: { value: new THREE.Color(0x2A4D6E) },
      uFog: { value: new THREE.Color(0x101C2B) }
    };
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      vertexShader: `
        uniform float uTime; varying vec3 vWP; varying float vW;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w = sin(wp.x*0.025+uTime*1.1)*cos(wp.z*0.022+uTime*0.85)*1.1 + sin(wp.x*0.06-uTime*1.5)*0.4;
          wp.y += w; vW = w; vWP = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uIslands[8]; uniform vec4 uStorms[6];
        uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uShallow; uniform vec3 uReflect; uniform vec3 uFog;
        varying vec3 vWP; varying float vW;
        void main(){
          float minE = 999.0;
          for(int i=0;i<8;i++){ minE = min(minE, length(vWP.xz - uIslands[i].xy) - uIslands[i].z*0.84); }
          float coast = 1.0 - smoothstep(-2.0, 48.0, minE);
          vec3 col = mix(uDeep, uMid, smoothstep(-1.4, 1.4, vW));
          col = mix(col, uShallow, coast * 0.85);
          if(minE < 12.0 && minE > -5.0){
            float fm = smoothstep(0.55, 0.9, sin(minE*1.1 - uTime*2.8 + vWP.x*0.08)) * (1.0 - smoothstep(0.0, 12.0, minE));
            col = mix(col, vec3(0.92,0.97,1.0), fm * 0.72);
          }
          vec3 N = normalize(vec3(cos(vWP.x*0.04+uTime)*0.12, 1.0, sin(vWP.z*0.04+uTime)*0.12));
          vec3 V = normalize(cameraPosition - vWP);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          col = mix(col, uReflect, fres * 0.5);
          for(int i=0;i<6;i++){
            if(uStorms[i].w > 0.1){
              float sm = 1.0 - smoothstep(uStorms[i].z*0.15, uStorms[i].z*1.1, length(vWP.xz - uStorms[i].xy));
              col = mix(col, vec3(0.02,0.05,0.09), sm * 0.65);
            }
          }
          float fog = smoothstep(850.0, 2100.0, length(cameraPosition - vWP));
          gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
        }`
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(3400, 2400, 96, 72), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.groups.world.add(this.oceanMesh);
  }

  buildIslands() {
    const treeGeo = new THREE.ConeGeometry(2.6, 8, 5);
    const treeMat = new THREE.MeshLambertMaterial({ color: 0x1F5C3E });
    const bldgMat = new THREE.MeshLambertMaterial({ color: 0x243447 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xFFD98A, transparent: true, opacity: 0.65 });
    this.nightWindowMats.push(winMat);
    const pierMat = new THREE.MeshLambertMaterial({ color: 0x6B7280 });
    const solarMat = new THREE.MeshPhongMaterial({ color: 0x1D4ED8, emissive: 0x0B2459, shininess: 80 });

    engine.islands.forEach((isl, idx) => {
      const cx = isl.x - 500, cz = isl.y - 300;
      const group = new THREE.Group();
      group.position.set(cx, 0, cz);
      group.userData = { islandId: isl.id };

      // Sculpted procedural heightmap terrain
      const segs = 22;
      const geo = new THREE.PlaneGeometry(isl.radius * 2.2, isl.radius * 2.2, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = [];
      const cSand = new THREE.Color(0xD2BC8D), cGrass = new THREE.Color(0x2D6A4F), cPeak = new THREE.Color(0x526D5E);

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const r = Math.hypot(x, z) / isl.radius;
        const ang = Math.atan2(z, x);
        const wobble = 0.85 + 0.15 * Math.sin(ang * 3 + idx * 1.7) + 0.08 * Math.cos(ang * 5 - idx);
        const nr = r / wobble;
        let h = -3.5;
        if (nr < 1.0) {
          const peak = Math.pow(1.0 - nr, 1.55) * (isl.isCapital ? 26 : 19);
          const ridge = Math.sin(x * 0.14 + idx) * Math.cos(z * 0.14) * 3.5 * (1.0 - nr);
          h = Math.max(-2.5, peak + ridge);
        }
        pos.setY(i, h);
        const col = h < 2.4 ? cSand : (h < 13 ? cGrass : cPeak);
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const terrain = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6 }));
      terrain.userData = { islandId: isl.id };
      group.add(terrain);

      // Forest clusters
      for (let t = 0; t < 10; t++) {
        const a = (t / 10) * Math.PI * 2 + idx;
        const d = isl.radius * (0.28 + (t % 3) * 0.12);
        const tree = new THREE.Mesh(treeGeo, treeMat);
        tree.position.set(Math.cos(a) * d, 9 + (t % 2) * 3, Math.sin(a) * d);
        group.add(tree);
      }

      // Urban buildings + night-lit windows
      const bCount = isl.isCapital ? 9 : 4;
      for (let b = 0; b < bCount; b++) {
        const h = (isl.isCapital ? 8 : 5) + (b % 3) * 3.5;
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.2), bldgMat);
        const bx = -8 + (b % 3) * 6.5, bz = -4 + Math.floor(b / 3) * 6.5;
        bldg.position.set(bx, 6 + h / 2, bz);
        group.add(bldg);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 4.4), winMat);
        glow.position.set(bx, 6 + h - 1.5, bz);
        group.add(glow);
      }

      // Harbour Pier
      const pier = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 4), pierMat);
      pier.position.set(isl.radius * 0.85, 1.2, 6);
      group.add(pier);

      // Tilted Solar Farm (Power Layer)
      const solar = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 7), solarMat);
      solar.position.set(-isl.radius * 0.45, 7.5, -isl.radius * 0.25);
      solar.rotation.x = 0.35;
      group.add(solar);

      // Salt Evaporation Ponds on Saltmere & Brackwater
      if (isl.hasSalt) {
        const pond = new THREE.Mesh(new THREE.BoxGeometry(14, 0.6, 10), new THREE.MeshLambertMaterial({ color: 0xEAE4D3 }));
        pond.position.set(isl.radius * 0.35, 3.2, -isl.radius * 0.35);
        group.add(pond);
      }

      // Hospital Cross on Tamsin
      if (isl.isHospital) {
        const hosp = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 8), new THREE.MeshLambertMaterial({ color: 0xF3F4F6 }));
        hosp.position.set(0, 12, 8);
        group.add(hosp);
      }

      this.groups.world.add(group);
      this.islandMeshes[isl.id] = terrain;

      // 3D Energy Column (Sunbank)
      const batGeo = new THREE.CylinderGeometry(2.6, 2.6, 26, 10);
      batGeo.translate(0, 13, 0);
      const batMat = new THREE.MeshBasicMaterial({ color: 0xF3C25A, transparent: true, opacity: 0.9 });
      const batMesh = new THREE.Mesh(batGeo, batMat);
      batMesh.position.set(cx - isl.radius * 0.62, 2, cz - isl.radius * 0.45);
      this.groups.power.add(batMesh);
      this.batteryBars[isl.id] = batMesh;

      // 3D Water Reservoir Disc (Aqua)
      const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 3.2, 16), new THREE.MeshBasicMaterial({ color: 0x6AA6FF, transparent: true, opacity: 0.85 }));
      wMesh.position.set(cx + isl.radius * 0.55, 2.2, cz + isl.radius * 0.42);
      this.groups.water.add(wMesh);
      this.waterDiscs[isl.id] = wMesh;

      // 3D Tideline Queue Ring
      const qRing = new THREE.Mesh(new THREE.RingGeometry(isl.radius * 1.05, isl.radius * 1.15, 32), new THREE.MeshBasicMaterial({ color: 0x45D6C4, side: THREE.DoubleSide, transparent: true, opacity: 0.0 }));
      qRing.rotation.x = -Math.PI / 2;
      qRing.position.set(cx, 1.5, cz);
      this.groups.radio.add(qRing);
      this.queueRings[isl.id] = qRing;
    });
  }

  buildRadioAndPackets() {
    engine.links.forEach(lk => {
      const a = engine.getIsland(lk.a), b = engine.getIsland(lk.b);
      const p0 = new THREE.Vector3(a.x - 500, 12, a.y - 300);
      const p2 = new THREE.Vector3(b.x - 500, 12, b.y - 300);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y = 32 + p0.distanceTo(p2) * 0.14;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: 0x45D6C4, transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      this.groups.radio.add(line);
      this.linkLines.push({ lk, line, curve, mat });
    });

    // Packet spheres pool
    this.packetPool = [];
    const pGeo = new THREE.SphereGeometry(2.4, 8, 8);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0x45D6C4 }));
      m.visible = false;
      this.groups.radio.add(m);
      this.packetPool.push(m);
    }
  }

  buildShipping() {
    this.laneLines = [];
    engine.lanes.forEach(ln => {
      const a = engine.getIsland(ln.a), b = engine.getIsland(ln.b);
      const p0 = new THREE.Vector3(a.x - 500, 1.2, a.y - 300);
      const p2 = new THREE.Vector3(b.x - 500, 1.2, b.y - 300);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.z += 22;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(20));
      const mat = new THREE.LineBasicMaterial({ color: 0xF2EFE6, transparent: true, opacity: 0.45 });
      const line = new THREE.Line(geo, mat);
      this.groups.sea.add(line);
      this.laneLines.push({ ln, curve, mat });
    });

    // Low-poly Ships + Wakes
    engine.ferries.forEach(f => {
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 11), new THREE.MeshLambertMaterial({ color: 0xF2EFE6 }));
      hull.position.y = 1.6;
      ship.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 4.5), new THREE.MeshLambertMaterial({ color: 0xD9B46A }));
      cabin.position.set(0, 3.5, -1);
      ship.add(cabin);
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 16), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.8, -11);
      ship.add(wake);
      this.groups.sea.add(ship);
      this.ferryMeshes.push({ f, ship, hull, wake });
    });

    // Fishing Boat & Search Ring
    this.boatMesh = new THREE.Mesh(new THREE.ConeGeometry(3, 8, 4), new THREE.MeshBasicMaterial({ color: 0x7BDC8A }));
    this.boatMesh.rotation.x = Math.PI / 2;
    this.groups.sea.add(this.boatMesh);
    this.searchRing = new THREE.Mesh(new THREE.RingGeometry(10, 13, 28), new THREE.MeshBasicMaterial({ color: 0xFF6A48, side: THREE.DoubleSide, transparent: true, opacity: 0 }));
    this.searchRing.rotation.x = -Math.PI / 2;
    this.groups.sea.add(this.searchRing);
    this.rescueMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 10), new THREE.MeshBasicMaterial({ color: 0x7BDC8A }));
    this.rescueMesh.visible = false;
    this.groups.sea.add(this.rescueMesh);
  }

  buildRain() {
    // Storm cloud pool + Rain particles
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.08, 6, 20), new THREE.MeshLambertMaterial({ color: 0x334155, transparent: true, opacity: 0.55 }));
      g.add(disc);
      const eye = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 18), new THREE.MeshBasicMaterial({ color: 0xFF6A48, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
      eye.rotation.x = -Math.PI / 2; eye.position.y = 3.5;
      g.add(eye);
      g.visible = false;
      this.groups.weather.add(g);
      this.stormMeshes.push({ g, eye });
    }

    const rCount = 300;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 140;
      rPos[i * 3 + 1] = Math.random() * 65;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainPoints = new THREE.Points(rGeo, new THREE.PointsMaterial({ color: 0x93C5FD, size: 1.8, transparent: true, opacity: 0.55 }));
    this.rainPoints.visible = false;
    this.groups.weather.add(this.rainPoints);
  }

  applyTheme(themeId) {
    this.activeTheme = themeId;
    if (!this.available) return;
    const p = {
      obsidian:  { skyT: 0x09111E, skyH: 0x1E2E42, fog: 0x101C2B, deep: 0x071A2B, mid: 0x0B2840, shal: 0x114563, ref: 0x2A4D6E, hS: 0xFFD9A0, hG: 0x0B1522, hI: 0.80, sC: 0xFFCF87, sI: 1.45 },
      alabaster: { skyT: 0x6BB4E6, skyH: 0xEEF6FA, fog: 0xD8ECF7, deep: 0x0C4A7A, mid: 0x146CA3, shal: 0x2192C4, ref: 0xB8DDF2, hS: 0xFFFFFF, hG: 0x3D6E52, hI: 1.05, sC: 0xFFF9EC, sI: 1.65 },
      admiralty: { skyT: 0x040A18, skyH: 0x102140, fog: 0x081326, deep: 0x041024, mid: 0x071C3B, shal: 0x0A2B52, ref: 0x26487A, hS: 0x8BB8FF, hG: 0x060D1C, hI: 0.65, sC: 0xB8D4FF, sI: 1.20 },
      abyssal:   { skyT: 0x03141B, skyH: 0x0B2C38, fog: 0x06202A, deep: 0x041C24, mid: 0x072B36, shal: 0x0B3A47, ref: 0x184A58, hS: 0x88D4F5, hG: 0x0A2835, hI: 0.75, sC: 0xFFE5B4, sI: 1.35 }
    }[themeId];
    if (!p) return;
    this.scene.fog.color.setHex(p.fog);
    this.skyUniforms.uTop.value.setHex(p.skyT);
    this.skyUniforms.uHor.value.setHex(p.skyH);
    this.oceanUniforms.uDeep.value.setHex(p.deep);
    this.oceanUniforms.uMid.value.setHex(p.mid);
    this.oceanUniforms.uShallow.value.setHex(p.shal);
    this.oceanUniforms.uReflect.value.setHex(p.ref);
    this.oceanUniforms.uFog.value.setHex(p.fog);
    this.hemiLight.color.setHex(p.hS);
    this.hemiLight.groundColor.setHex(p.hG);
    this.hemiLight.intensity = p.hI;
    this.sunLight.color.setHex(p.sC);
    this.sunLight.intensity = p.sI;
  }

  flyTo(x, z, radius, theta, phi) {
    this.camGoalTarget.x = x; this.camGoalTarget.z = z;
    if (radius !== undefined) this.goalSpherical.radius = radius;
    if (theta !== undefined) this.goalSpherical.theta = theta;
    if (phi !== undefined) this.goalSpherical.phi = phi;
  }

  flyToIsland(id) {
    const isl = engine.getIsland(id);
    if (isl) this.flyTo(isl.x - 500, isl.y - 300, 210, 0.25, 0.85);
  }

  resize() {
    const rect = this.canvas3d.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    if (this.available) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }
    this.canvas2d.width = w; this.canvas2d.height = h;
  }

  bindPointer() {
    const stage = document.getElementById('stage');
    stage.addEventListener('mousedown', e => {
      if (e.target !== this.canvas3d && e.target !== this.canvas2d) return;
      if (this.paintStormMode) {
        this.handleStormClick(e);
        return;
      }
      if (e.button === 2 || e.shiftKey) this.panning = true;
      else this.dragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.downPos = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', e => {
      if (this.dragging) {
        const dx = e.clientX - this.lastMouse.x, dy = e.clientY - this.lastMouse.y;
        this.goalSpherical.theta -= dx * 0.006;
        this.goalSpherical.phi = Math.max(0.32, Math.min(1.35, this.goalSpherical.phi - dy * 0.005));
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (this.panning) {
        const dx = e.clientX - this.lastMouse.x, dy = e.clientY - this.lastMouse.y;
        this.camGoalTarget.x = Math.max(-420, Math.min(420, this.camGoalTarget.x - dx * 0.65));
        this.camGoalTarget.z = Math.max(-260, Math.min(260, this.camGoalTarget.z - dy * 0.65));
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.target === this.canvas3d) {
        this.handleHover(e);
      }
    });
    window.addEventListener('mouseup', e => {
      if (this.dragging && this.downPos && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) < 5) {
        this.handleClick(e);
      }
      this.dragging = false; this.panning = false;
    });
    stage.addEventListener('contextmenu', e => e.preventDefault());
    stage.addEventListener('wheel', e => {
      if (e.target !== this.canvas3d) return;
      e.preventDefault();
      this.goalSpherical.radius = Math.max(150, Math.min(920, this.goalSpherical.radius + e.deltaY * 0.45));
    }, { passive: false });
    stage.addEventListener('dblclick', e => {
      if (e.target === this.canvas3d) this.flyTo(0, 10, 640, 0.08, 0.92);
    });
  }

  raycastIsland(e) {
    if (!this.available || this.use2D) return null;
    const rect = this.canvas3d.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObjects(Object.values(this.islandMeshes));
    return hits.length ? hits[0].object.userData.islandId : null;
  }

  handleHover(e) {
    const tip = document.getElementById('map-tooltip');
    const id = this.raycastIsland(e);
    if (id) {
      const isl = engine.getIsland(id);
      tip.style.display = 'block';
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
      tip.innerHTML = `<strong>${isl.name}</strong> • ${isl.role}<br><span style="color:var(--mute)">Battery ${Math.round(isl.battery)}% • Water ${Math.round(isl.water)}% • ${isl.linked ? 'Linked' : 'CUT OFF'}</span>`;
      this.canvas3d.style.cursor = 'pointer';
    } else {
      tip.style.display = 'none';
      this.canvas3d.style.cursor = this.paintStormMode ? 'crosshair' : 'grab';
    }
  }

  handleClick(e) {
    const id = this.raycastIsland(e);
    if (id) {
      this.flyToIsland(id);
      if (this.hooks.onIslandClick) this.hooks.onIslandClick(id);
    }
  }

  handleStormClick(e) {
    if (!this.available || this.use2D) {
      engine.act('storm.paint', { x: 300 + Math.random() * 400, y: 200 + Math.random() * 200 });
      return;
    }
    const rect = this.canvas3d.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObject(this.oceanMesh);
    if (hits.length) {
      const pt = hits[0].point;
      engine.act('storm.paint', { x: pt.x + 500, y: pt.z + 300, r: 90, cyclone: true });
    }
  }

  render(t) {
    if (this.use2D || !this.available) { this.render2D(); return; }

    // Smooth camera interpolation
    this.camTarget.x += (this.camGoalTarget.x - this.camTarget.x) * 0.08;
    this.camTarget.z += (this.camGoalTarget.z - this.camTarget.z) * 0.08;
    this.spherical.radius += (this.goalSpherical.radius - this.spherical.radius) * 0.08;
    this.spherical.theta += (this.goalSpherical.theta - this.spherical.theta) * 0.08;
    this.spherical.phi += (this.goalSpherical.phi - this.spherical.phi) * 0.08;

    const r = this.spherical.radius, th = this.spherical.theta, ph = this.spherical.phi;
    this.camera.position.set(
      this.camTarget.x + r * Math.sin(ph) * Math.sin(th),
      r * Math.cos(ph),
      this.camTarget.z + r * Math.sin(ph) * Math.cos(th)
    );
    this.camera.lookAt(this.camTarget.x, 4, this.camTarget.z);

    // Layer visibility
    this.groups.radio.visible = this.layers.radio;
    this.groups.power.visible = this.layers.power;
    this.groups.water.visible = this.layers.water;
    this.groups.sea.visible = this.layers.sea;
    this.groups.weather.visible = this.layers.weather;

    // Ocean & Storms uniforms
    this.oceanUniforms.uTime.value = t;
    for (let i = 0; i < 6; i++) {
      const st = engine.storms[i];
      if (st) {
        this.oceanUniforms.uStorms.value[i].set(st.x - 500, st.y - 300, st.r, 1);
        this.stormMeshes[i].g.visible = true;
        this.stormMeshes[i].g.position.set(st.x - 500, 56, st.y - 300);
        this.stormMeshes[i].g.scale.set(st.r * 0.78, 1, st.r * 0.78);
        this.stormMeshes[i].g.rotation.y = st.rot;
        this.stormMeshes[i].eye.visible = st.cyclone;
      } else {
        this.oceanUniforms.uStorms.value[i].set(-9999, -9999, 1, 0);
        this.stormMeshes[i].g.visible = false;
      }
    }

    // Falling rain particles under first storm
    if (engine.storms.length > 0 && this.layers.weather) {
      this.rainPoints.visible = true;
      this.rainPoints.position.set(engine.storms[0].x - 500, 0, engine.storms[0].y - 300);
      const pos = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - 1.4;
        if (y < 0) y = 55;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    } else {
      this.rainPoints.visible = false;
    }

    // Islands telemetry bars
    for (const isl of engine.islands) {
      const b = this.batteryBars[isl.id];
      b.scale.y = Math.max(0.08, isl.battery / 100);
      b.material.color.setHex(isl.mode === 'critical' ? 0xFF6A48 : (isl.mode === 'saver' ? 0xF59E0B : 0xF3C25A));
      const w = this.waterDiscs[isl.id];
      w.scale.y = Math.max(0.15, isl.water / 100);
      w.material.color.setHex(isl.water < 30 ? 0xFF6A48 : 0x6AA6FF);
      const q = this.queueRings[isl.id];
      q.material.opacity = isl.queue > 1 ? Math.min(0.85, 0.25 + (isl.queue / 30)) : 0;
      const s = 1 + Math.sin(t * 4) * 0.04;
      q.scale.set(s, s, 1);
    }

    // Radio links & Packets
    for (const item of this.linkLines) {
      item.mat.color.setHex(item.lk.up ? 0x45D6C4 : 0xFF6A48);
      item.mat.opacity = item.lk.up ? 0.65 : 0.9;
    }
    const pColors = { P0: 0xFF6A48, P1: 0x7BDC8A, P2: 0xF2EFE6, P3: 0x45D6C4 };
    for (let i = 0; i < this.packetPool.length; i++) {
      const pk = engine.packets[i], mesh = this.packetPool[i];
      if (pk) {
        const lkObj = this.linkLines.find(l => (l.lk.a === pk.from && l.lk.b === pk.to) || (l.lk.b === pk.from && l.lk.a === pk.to));
        if (lkObj && lkObj.lk.up) {
          const pt = lkObj.curve.getPoint(lkObj.lk.a === pk.from ? pk.t : 1 - pk.t);
          mesh.position.copy(pt);
          mesh.material.color.setHex(pColors[pk.kind] || 0x45D6C4);
          mesh.visible = true;
          continue;
        }
      }
      mesh.visible = false;
    }

    // Sea Lanes, Ships & Boats
    for (const lObj of this.laneLines) {
      lObj.mat.color.setHex(lObj.ln.risk === 'closed' ? 0xFF6A48 : (lObj.ln.risk === 'caution' ? 0xF3C25A : 0xF2EFE6));
    }
    for (const fObj of this.ferryMeshes) {
      const lObj = this.laneLines.find(l => l.ln.id === fObj.f.laneId);
      if (lObj) {
        const pt = lObj.curve.getPoint(fObj.f.pos);
        const tan = lObj.curve.getTangent(fObj.f.pos);
        fObj.ship.position.copy(pt);
        fObj.ship.rotation.y = Math.atan2(tan.x, tan.z) + (fObj.f.dir < 0 ? Math.PI : 0);
        fObj.hull.material.color.setHex(fObj.f.held ? 0xFF6A48 : (fObj.f.water ? 0x6AA6FF : 0xF2EFE6));
        fObj.wake.visible = !fObj.f.held;
      }
    }
    const boat = engine.boats[0];
    this.boatMesh.position.set(boat.x - 500, 2, boat.y - 300);
    this.boatMesh.material.color.setHex(boat.lost ? 0xFF6A48 : 0x7BDC8A);
    this.searchRing.position.set(boat.x - 500, 1.5, boat.y - 300);
    this.searchRing.material.opacity = boat.lost ? (0.4 + Math.sin(t * 5) * 0.35) : 0;
    const rs = 1 + (t % 1.5) * 1.4;
    this.searchRing.scale.set(rs, rs, 1);
    this.rescueMesh.visible = boat.rescueActive;
    this.rescueMesh.position.set(boat.rescueX - 500, 3, boat.rescueY - 300);

    this.renderer.render(this.scene, this.camera);
    this.projectLabels();
  }

  projectLabels() {
    const container = document.getElementById('map-labels');
    if (!this.labelEls) {
      container.innerHTML = '';
      this.labelEls = {};
      engine.islands.forEach(isl => {
        const el = document.createElement('div');
        el.className = 'island-label';
        el.textContent = isl.name;
        container.appendChild(el);
        this.labelEls[isl.id] = el;
      });
    }
    const rect = this.canvas3d.getBoundingClientRect();
    engine.islands.forEach(isl => {
      const v = new THREE.Vector3(isl.x - 500, 26, isl.y - 300).project(this.camera);
      const el = this.labelEls[isl.id];
      if (v.z > 1) { el.style.opacity = '0'; return; }
      el.style.opacity = '1';
      el.style.left = ((v.x * 0.5 + 0.5) * rect.width) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * rect.height) + 'px';
      el.classList.toggle('crit', isl.mode === 'critical' || !isl.linked);
      el.textContent = (this.hooks.isExplain && this.hooks.isExplain())
        ? `${isl.name} (${Math.round(isl.battery)}%⚡ ${Math.round(isl.water)}%💧)`
        : isl.name;
    });
  }

  render2D() {
    const ctx = this.ctx2d, w = this.canvas2d.width, h = this.canvas2d.height;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--sea');
    ctx.fillRect(0, 0, w, h);
    const sx = x => (x / 1000) * w, sy = y => (y / 600) * h;

    // Radio links
    for (const lk of engine.links) {
      const a = engine.getIsland(lk.a), b = engine.getIsland(lk.b);
      ctx.beginPath(); ctx.moveTo(sx(a.x), sy(a.y)); ctx.lineTo(sx(b.x), sy(b.y));
      ctx.strokeStyle = lk.up ? '#45D6C4' : '#FF6A48';
      ctx.setLineDash(lk.up ? [] : [6, 5]); ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.setLineDash([]);
    // Storms
    for (const st of engine.storms) {
      ctx.beginPath(); ctx.arc(sx(st.x), sy(st.y), st.r * (w / 1000), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,106,72,0.22)'; ctx.fill();
    }
    // Islands
    for (const isl of engine.islands) {
      ctx.beginPath(); ctx.arc(sx(isl.x), sy(isl.y), isl.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = isl.mode === 'critical' ? '#FF6A48' : '#2D6A4F'; ctx.fill();
      ctx.strokeStyle = '#D2BC8D'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#F3F0E8'; ctx.font = '600 12px Sora, sans-serif';
      ctx.fillText(isl.name, sx(isl.x) - 24, sy(isl.y) - 18);
    }
  }
}
