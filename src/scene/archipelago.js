// 3D archipelago: Three.js scene that draws the live engine state (islands, links,
// packets, ferries, storms, batteries, reservoirs). It never changes the engine except
// through engine.act() when you paint a storm.
import * as THREE from 'three';
import { engine } from '../engine/engine.js';
import { buildFacilityMesh } from './facilities.js';

export class Archipelago3D {
  // hooks.onIslandClick(id): called when an island is clicked; hooks.isExplain(): explain mode on?
  constructor(canvas3d, canvas2d, hooks = {}) {
    this.hooks = hooks;
    this.canvas3d = canvas3d;
    this.canvas2d = canvas2d;
    this.ctx2d = canvas2d.getContext('2d');
    this.use2D = false;
    this.available = false;
    this.activeTheme = 'abyssal';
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
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(this.pixelRatio);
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
      this.buildTownLights();
      this.applyTheme('abyssal');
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
    Object.assign(this.oceanUniforms, {
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.3).normalize() },
      uZoneSun: { value: new THREE.Vector3(1, 1, 1) },
      uSky: { value: new THREE.Color(0x2A4D6E) }
    });
    // Waves: five directional wave trains (bigger and choppier under storms). The fragment
    // shader rebuilds the surface normal from the same waves, then lights it with the sun of
    // the local time zone: sun glint by day, dark water and moonlight by night.
    const WAVES = `
      float sf(vec2 p){ float s=0.0; for(int i=0;i<6;i++){ if(uStorms[i].w>0.1){ s=max(s, 1.0-smoothstep(uStorms[i].z*0.25, uStorms[i].z*1.35, length(p-uStorms[i].xy))); } } return s; }
      // adds one wave train: x = height, yz = slope (d/dx, d/dz)
      void W(inout vec3 acc, vec2 p, vec2 d, float f, float sp, float a){ float ph = dot(p,d)*f + uTime*sp; acc.x += a*sin(ph); acc.yz += a*f*cos(ph)*d; }
      vec3 waves(vec2 p, float s){
        vec3 acc = vec3(0.0);
        W(acc, p, vec2(0.86,0.5), 0.022, 1.1, 1.0); W(acc, p, vec2(-0.4,0.92), 0.031, 1.35, 0.6);
        W(acc, p, vec2(0.2,-0.98), 0.055, 1.9, 0.32); W(acc, p, vec2(-0.93,-0.36), 0.083, 2.4, 0.18); W(acc, p, vec2(0.66,-0.75), 0.13, 3.1, 0.09);
        return acc * (1.0 + s*2.6);
      }`;
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      vertexShader: `
        uniform float uTime; uniform vec4 uStorms[6]; varying vec3 vWP; varying float vS; varying vec3 vWave;
        ${WAVES}
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float s = sf(wp.xz); vS = s;
          vec3 w = waves(wp.xz, s); vWave = w;
          wp.y += w.x;
          vWP = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uIslands[8]; uniform vec4 uStorms[6];
        uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uShallow; uniform vec3 uReflect; uniform vec3 uFog;
        uniform vec3 uSunDir; uniform vec3 uZoneSun; uniform vec3 uSky;
        varying vec3 vWP; varying float vS; varying vec3 vWave;
        void main(){
          vec2 p = vWP.xz;
          float h0 = vWave.x;
          float ripple = sin(p.x*0.42+uTime*3.7)*sin(p.y*0.37-uTime*3.1)*0.18;
          vec3 N = normalize(vec3(-vWave.y + ripple*0.3, 1.0, -vWave.z + ripple*0.25));
          vec3 V = normalize(cameraPosition - vWP);

          // Local sun for this part of the sea: West (UTC-1) | Capital | East (UTC+1)
          float mx = vWP.x + 500.0;
          float zs = mix(mix(uZoneSun.x, uZoneSun.y, smoothstep(310.0, 370.0, mx)), uZoneSun.z, smoothstep(605.0, 665.0, mx));
          float day = smoothstep(-0.05, 0.3, zs);
          float dusk = (1.0 - smoothstep(0.0, 0.35, abs(zs - 0.06))) * 0.9;

          // Depth colour: deeper water away from the coasts
          float minE = 999.0;
          for(int i=0;i<8;i++){ minE = min(minE, length(p - uIslands[i].xy) - uIslands[i].z*0.84); }
          float coast = 1.0 - smoothstep(-2.0, 60.0, minE);
          vec3 col = mix(uDeep, uMid, smoothstep(-1.2, 1.4, h0) * 0.8 + 0.1);
          col = mix(col, uShallow, coast * 0.9);
          // shoreline foam
          if(minE < 14.0 && minE > -5.0){
            float fm = smoothstep(0.5, 0.92, sin(minE*1.1 - uTime*2.8 + p.x*0.08)) * (1.0 - smoothstep(0.0, 14.0, minE));
            col = mix(col, vec3(0.93,0.97,1.0), fm * 0.75);
          }
          // sky reflection (Fresnel) and the sun's glitter path
          float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
          col = mix(col, mix(uReflect, uSky, 0.5), fres * 0.65);
          vec3 Hh = normalize(uSunDir + V);
          float glint = pow(max(dot(N, Hh), 0.0), 220.0) * 2.2 + pow(max(dot(N, Hh), 0.0), 30.0) * 0.12;
          vec3 sunCol = mix(vec3(1.0,0.93,0.78), vec3(1.0,0.55,0.3), dusk);
          col += sunCol * glint * day * (1.0 - vS*0.8);
          col = mix(col, col + vec3(0.35,0.12,0.02), dusk * 0.25);
          // storms: dark, rough water with whitecaps on the crests
          float crest = smoothstep(0.55, 1.0, h0 / (1.0 + vS*2.6) + ripple);
          col = mix(col, vec3(0.03,0.055,0.075), vS * 0.6);
          col = mix(col, vec3(0.85,0.9,0.92), crest * vS * 0.55);
          // night: deep blue water with a faint cool moon sheen
          vec3 nightCol = col * vec3(0.2, 0.26, 0.42) + vec3(0.0, 0.012, 0.03);
          float moon = pow(max(dot(N, normalize(vec3(-0.3, 0.8, 0.5) + V)), 0.0), 160.0) * 0.6;
          nightCol += vec3(0.55, 0.65, 0.85) * moon;
          col = mix(nightCol, col, day * 0.88 + 0.12);
          // time-zone borders drawn on the water as dashed lines
          float dash = step(0.5, fract(vWP.z * 0.035));
          float border = (1.0 - smoothstep(0.0, 1.1, abs(mx - 340.0))) + (1.0 - smoothstep(0.0, 1.1, abs(mx - 635.0)));
          col = mix(col, vec3(0.95, 0.78, 0.42), border * dash * 0.22);
          float fog = smoothstep(850.0, 2100.0, length(cameraPosition - vWP));
          gl_FragColor = vec4(mix(col, uFog * mix(0.35, 1.0, day), fog), 1.0);
        }`
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(3400, 2400, 150, 106), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.groups.world.add(this.oceanMesh);
  }

  // Terrain height (map units) at offset (x, z) from an island's centre. The terrain mesh and
  // every building use this same function, so buildings sit on the ground.
  heightAt(isl, idx, x, z) {
    const r = Math.hypot(x, z) / isl.radius;
    const ang = Math.atan2(z, x);
    const wobble = 0.85 + 0.15 * Math.sin(ang * 3 + idx * 1.7) + 0.08 * Math.cos(ang * 5 - idx);
    const nr = r / wobble;
    if (nr >= 1.0) return -3.5;
    const peak = Math.pow(1.0 - nr, 1.3) * (isl.isCapital ? 13 : 10) + 2.5;
    const ridge = Math.sin(x * 0.14 + idx) * Math.cos(z * 0.14) * 1.6 * (1.0 - nr);
    return Math.max(-2.5, Math.min(peak + ridge, nr < 0.92 ? 99 : 1.5));
  }

  buildIslands() {
    const treeGeo = new THREE.ConeGeometry(2.2, 7, 5);
    const treeMat = new THREE.MeshLambertMaterial({ color: 0x1F5C3E });
    this.facilityGroups = {};
    this.facilityMeshes = [];
    this.hubTips = {};
    this.hubY = {};
    this.domes = {};

    engine.islands.forEach((isl, idx) => {
      const cx = isl.x - 500, cz = isl.y - 300;
      const group = new THREE.Group();
      group.position.set(cx, 0, cz);
      group.userData = { islandId: isl.id };

      // Sculpted terrain: sand at the coast, grass inland, gentle hills so buildings stand level
      const segs = 30;
      const geo = new THREE.PlaneGeometry(isl.radius * 2.3, isl.radius * 2.3, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = [];
      const cSand = new THREE.Color(0xD2BC8D), cGrass = new THREE.Color(0x2D6A4F), cPeak = new THREE.Color(0x4F7A5E);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const h = this.heightAt(isl, idx, x, z);
        pos.setY(i, h);
        const col = h < 2.2 ? cSand : (h < 10 ? cGrass : cPeak);
        colors.push(col.r, col.g, col.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const terrain = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6 }));
      terrain.userData = { islandId: isl.id };
      group.add(terrain);

      // Facilities: hub on the summit, port on the coast, services around them
      const scale = Math.max(0.62, Math.min(1, isl.radius / 52));
      const spots = [];
      for (const f of engine.facilities.filter(f => f.islandId === isl.id)) {
        const fg = buildFacilityMesh(f);
        const y = f.type === 'port' ? 0.4 : this.heightAt(isl, idx, f.dx, f.dz) - 0.4;
        fg.position.set(f.dx, y, f.dz);
        fg.scale.setScalar(f.type === 'hub' ? Math.max(0.8, scale) : scale);
        fg.rotation.y = f.type === 'port' ? 0 : Math.atan2(f.dx, f.dz) + Math.PI;
        group.add(fg);
        this.facilityGroups[f.id] = fg;
        fg.traverse(o => { if (o.isMesh) this.facilityMeshes.push(o); });
        spots.push([f.dx, f.dz]);
        if (f.type === 'hub') {
          this.hubTips[isl.id] = fg.userData.tip;
          this.hubY[isl.id] = y + 18.5 * Math.max(0.8, scale);
        }
      }

      // Trees fill the gaps between facilities
      for (let t = 0; t < 26; t++) {
        const a = (t / 26) * Math.PI * 2 + idx;
        const d = isl.radius * (0.3 + ((t * 7) % 5) * 0.11);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 9 * scale)) continue;
        const h = this.heightAt(isl, idx, x, z);
        if (h < 2) continue;
        const tree = new THREE.Mesh(treeGeo, treeMat);
        tree.position.set(x, h + 3, z);
        tree.scale.setScalar(scale);
        group.add(tree);
      }

      // Independence dome: shows when the island is running on its own hub
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(isl.radius * 1.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xF3C25A, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
      );
      dome.scale.y = 0.55;
      group.add(dome);
      const domeWire = new THREE.Mesh(dome.geometry, new THREE.MeshBasicMaterial({ color: 0xF3C25A, wireframe: true, transparent: true, opacity: 0 }));
      domeWire.scale.y = 0.55;
      group.add(domeWire);
      this.domes[isl.id] = { dome, domeWire };

      this.groups.world.add(group);
      this.islandMeshes[isl.id] = terrain;

      // 3D Energy Column (Sunbank)
      const batGeo = new THREE.CylinderGeometry(2.4, 2.4, 22, 10);
      batGeo.translate(0, 11, 0);
      const batMat = new THREE.MeshBasicMaterial({ color: 0xF3C25A, transparent: true, opacity: 0.9 });
      const batMesh = new THREE.Mesh(batGeo, batMat);
      batMesh.position.set(cx - isl.radius * 0.95, 0.5, cz - isl.radius * 0.55);
      this.groups.power.add(batMesh);
      this.batteryBars[isl.id] = batMesh;

      // 3D Water Reservoir Disc (Aqua)
      const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 3.2, 16), new THREE.MeshBasicMaterial({ color: 0x6AA6FF, transparent: true, opacity: 0.85 }));
      wMesh.position.set(cx - isl.radius * 0.7, 1.2, cz + isl.radius * 0.9);
      this.groups.water.add(wMesh);
      this.waterDiscs[isl.id] = wMesh;

      // 3D Tideline Queue Ring
      const qRing = new THREE.Mesh(new THREE.RingGeometry(isl.radius * 1.2, isl.radius * 1.3, 32), new THREE.MeshBasicMaterial({ color: 0x45D6C4, side: THREE.DoubleSide, transparent: true, opacity: 0.0 }));
      qRing.rotation.x = -Math.PI / 2;
      qRing.position.set(cx, 1.5, cz);
      this.groups.radio.add(qRing);
      this.queueRings[isl.id] = qRing;
    });

    // Highlight ring for a selected facility, and the route overlay for traced messages
    this.facilityRing = new THREE.Mesh(new THREE.RingGeometry(7, 8.2, 32), new THREE.MeshBasicMaterial({ color: 0xF3C25A, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    this.facilityRing.rotation.x = -Math.PI / 2;
    this.facilityRing.visible = false;
    this.scene.add(this.facilityRing);
    this.traceGroup = new THREE.Group();
    this.scene.add(this.traceGroup);
    this.traceVersionDrawn = -1;
    this.traceMsg = new THREE.Group();
    this.traceMsg.add(new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 16), new THREE.MeshBasicMaterial({ color: 0xFFD166 })));
    this.traceHalo = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 16), new THREE.MeshBasicMaterial({ color: 0xFFD166, transparent: true, opacity: 0.25, depthWrite: false }));
    this.traceMsg.add(this.traceHalo);
    this.traceMsg.visible = false;
    this.scene.add(this.traceMsg);
    this.traceShip = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 13), new THREE.MeshLambertMaterial({ color: 0xFF9F43 }));
    hull.position.y = 1.8; this.traceShip.add(hull);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 1.2), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }));
    cross.position.set(0, 3.4, 0); this.traceShip.add(cross);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 4), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }));
    cross2.position.set(0, 3.4, 0); this.traceShip.add(cross2);
    this.traceShip.visible = false;
    this.scene.add(this.traceShip);
  }

  buildRadioAndPackets() {
    engine.links.forEach(lk => {
      const a = engine.getIsland(lk.a), b = engine.getIsland(lk.b);
      const p0 = new THREE.Vector3(a.x - 500, this.hubY[a.id] || 12, a.y - 300);
      const p2 = new THREE.Vector3(b.x - 500, this.hubY[b.id] || 12, b.y - 300);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y = Math.max(p0.y, p2.y) + 14 + p0.distanceTo(p2) * 0.12;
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
      // Data crates on deck: visible when the ferry carries queued bundles (ferry as "data mule")
      const crates = [];
      for (let k = 0; k < 6; k++) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.MeshBasicMaterial({ color: 0x45D6C4 }));
        c.position.set(k % 2 ? 1 : -1, 3.6 + Math.floor(k / 4) * 1.6, 2.6 - Math.floor((k % 4) / 2) * 1.8);
        c.visible = false;
        ship.add(c); crates.push(c);
      }
      this.groups.sea.add(ship);
      this.ferryMeshes.push({ f, ship, hull, wake, crates });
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
    // Each storm: a band of dark cloud puffs (a spiral for cyclones), rain under it, and lightning
    const puffGeo = new THREE.SphereGeometry(1, 12, 8);
    const rainCount = 260;
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const puffs = [];
      for (let k = 0; k < 22; k++) {
        const arm = k % 2, j = Math.floor(k / 2);
        const ang = j * 0.62 + arm * Math.PI, rad = 0.16 + j * 0.085;
        const shade = 0.2 + Math.random() * 0.12;
        const m = new THREE.Mesh(puffGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color(shade, shade + 0.03, shade + 0.06), transparent: true, opacity: 0.82, depthWrite: false }));
        m.position.set(Math.cos(ang) * rad, 3 + Math.random() * 5, Math.sin(ang) * rad);
        const sz = 0.2 + Math.random() * 0.14;
        m.scale.set(sz, 7 + Math.random() * 5, sz * (0.8 + Math.random() * 0.4));
        g.add(m); puffs.push({ m, ang, rad, j });
      }
      const eye = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.12, 24), new THREE.MeshBasicMaterial({ color: 0xFF6A48, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
      eye.rotation.x = -Math.PI / 2; eye.position.y = 1;
      g.add(eye);
      g.visible = false;
      this.groups.weather.add(g);
      // rain: streaks falling from the cloud base to the sea
      const rPos = new Float32Array(rainCount * 6);
      for (let r = 0; r < rainCount; r++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 0.9;
        const x = Math.cos(a) * d, z = Math.sin(a) * d, y = Math.random() * 52;
        rPos.set([x, y, z, x - 0.004, y - 3.2, z], r * 6);
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      const rain = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0xA9C8E8, transparent: true, opacity: 0.45 }));
      rain.visible = false;
      this.groups.weather.add(rain);
      this.stormMeshes.push({ g, eye, puffs, rain });
    }
    // One lightning light and bolt, moved to a random storm on each strike
    this.lightning = new THREE.PointLight(0xCFE3FF, 0, 420, 1.6);
    this.groups.weather.add(this.lightning);
    this.bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array(9).fill(0).map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xF1F7FF, transparent: true, opacity: 0.95 }));
    this.bolt.visible = false;
    this.groups.weather.add(this.bolt);
    this.nextStrike = 0;
    this.rainPoints = { visible: false }; // kept for older code paths
  }

  // Animates storm clouds, rain and lightning every frame
  renderStorms(t) {
    let active = [];
    for (let i = 0; i < 6; i++) {
      const st = engine.storms[i], sm = this.stormMeshes[i];
      if (!st) { this.oceanUniforms.uStorms.value[i].set(-9999, -9999, 1, 0); sm.g.visible = false; sm.rain.visible = false; continue; }
      this.oceanUniforms.uStorms.value[i].set(st.x - 500, st.y - 300, st.r, 1);
      const R = st.r * 0.95;
      sm.g.visible = true;
      sm.g.position.set(st.x - 500, 46, st.y - 300);
      sm.g.scale.set(R, 1, R);
      sm.g.rotation.y = st.rot * (st.cyclone ? 1 : 0.25);
      sm.eye.visible = st.cyclone;
      sm.puffs.forEach((p, k) => { p.m.position.y = 3 + Math.sin(t * 0.8 + k) * 1.2; });
      sm.rain.visible = this.layers.weather;
      sm.rain.position.set(st.x - 500, 0, st.y - 300);
      sm.rain.scale.set(R, 1, R);
      const pos = sm.rain.geometry.attributes.position;
      for (let r = 0; r < pos.count; r += 2) {
        let y = pos.getY(r) - 2.6;
        if (y < 3) y += 50;
        pos.setY(r, y); pos.setY(r + 1, y - 3.2);
      }
      pos.needsUpdate = true;
      active.push(st);
    }
    // Lightning: short double flashes at random moments inside a random storm
    if (active.length && this.layers.weather && t > this.nextStrike) {
      const st = active[Math.floor(Math.random() * active.length)];
      const a = Math.random() * Math.PI * 2, d = Math.random() * st.r * 0.6;
      const x = st.x - 500 + Math.cos(a) * d, z = st.y - 300 + Math.sin(a) * d;
      this.lightning.position.set(x, 40, z);
      const pts = [];
      let bx = x, bz = z;
      for (let k = 0; k < 9; k++) { pts.push(new THREE.Vector3(bx, 46 - k * 5.8, bz)); bx += (Math.random() - 0.5) * 7; bz += (Math.random() - 0.5) * 7; }
      this.bolt.geometry.setFromPoints(pts);
      this.strikeAt = t;
      this.nextStrike = t + 1.2 + Math.random() * 3.2;
    }
    const since = t - (this.strikeAt || -9);
    const flash = since < 0.09 ? 1 : (since > 0.16 && since < 0.24 ? 0.7 : 0);
    this.lightning.intensity = flash * 5;
    this.bolt.visible = flash > 0 && this.layers.weather;
  }

  // Day and night follow each time zone: the sun moves with the capital's clock, the sea
  // darkens zone by zone, islands dim at their own local night and town lights come on.
  renderDaylight() {
    const elev = z => Math.sin(((((engine.time.central + z + 24) % 24) - 6) / 12) * Math.PI);
    const zs = [elev(-1), elev(0), elev(1)];
    this.oceanUniforms.uZoneSun.value.set(zs[0], zs[1], zs[2]);
    const h = (engine.time.central + 24) % 24;
    const a = ((h - 6) / 12) * Math.PI;
    const dir = (this._sunDir || (this._sunDir = new THREE.Vector3())).set(Math.cos(a), Math.max(0.08, Math.sin(a)), 0.35).normalize();
    this.oceanUniforms.uSunDir.value.copy(dir);
    const day = Math.max(0, Math.min(1, (zs[1] + 0.05) / 0.35));
    if (this.baseLight) {
      this.sunLight.position.copy(dir).multiplyScalar(600);
      this.sunLight.intensity = this.baseLight.sI * (0.35 + 0.65 * day);
      this.hemiLight.intensity = this.baseLight.hI * (0.6 + 0.4 * day);
      const warm = 1 - Math.min(1, Math.abs(zs[1] - 0.1) / 0.35);
      this.sunLight.color.setHex(this.baseLight.sC).lerp(this._dusk || (this._dusk = new THREE.Color(0xFF9A5A)), warm * 0.6 * day);
    }
    const nightTint = this._night || (this._night = new THREE.Color(0.42, 0.5, 0.78));
    for (const isl of engine.islands) {
      const e = elev(isl.zone);
      const night = 1 - Math.max(0, Math.min(1, (e + 0.05) / 0.3));
      const mat = this.islandMeshes[isl.id] && this.islandMeshes[isl.id].material;
      if (mat) mat.color.setRGB(1, 1, 1).lerp(nightTint, night * 0.75);
      const tl = this.townLights && this.townLights[isl.id];
      if (tl) tl.material.opacity = night * (isl.mode === 'critical' ? 0.35 : 0.95);
    }
  }

  buildTownLights() {
    // Warm house and street lights on every island, visible at local night
    this.townLights = {};
    engine.islands.forEach((isl, idx) => {
      const pts = [];
      for (let k = 0; k < 400 && pts.length < 46; k++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * isl.radius * 0.8;
        const x = Math.cos(a) * d, z = Math.sin(a) * d, y = this.heightAt(isl, idx, x, z);
        if (y > 2.4) pts.push(x, y + 1.6, z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xFFC46B, size: 3.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      p.position.set(isl.x - 500, 0, isl.y - 300);
      this.groups.world.add(p);
      this.townLights[isl.id] = p;
    });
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
    this.baseLight = { sI: p.sI, hI: p.hI, sC: p.sC };
    this.oceanUniforms.uSky.value.setHex(p.skyH);
  }

  flyTo(x, z, radius, theta, phi) {
    this.camGoalTarget.x = x; this.camGoalTarget.z = z;
    if (radius !== undefined) this.goalSpherical.radius = Math.min(1100, radius * (this.fit || 1));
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
      // Keep the whole archipelago framed whatever the map's shape: a narrow map
      // pulls the camera back, a wide short map brings it closer.
      const fit = Math.max(0.75, Math.min(1.6, 1.9 / (w / h)));
      const k = fit / (this.fit || 1);
      this.fit = fit;
      this.goalSpherical.radius = Math.max(60, Math.min(1100, this.goalSpherical.radius * k));
      this.spherical.radius = Math.max(60, Math.min(1100, this.spherical.radius * k));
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
        this.goalSpherical.theta -= dx * 0.0075;
        this.goalSpherical.phi = Math.max(0.32, Math.min(1.25, this.goalSpherical.phi - dy * 0.006));
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (this.panning) {
        const dx = e.clientX - this.lastMouse.x, dy = e.clientY - this.lastMouse.y;
        this.panBy(dx, dy);
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.target === this.canvas3d) {
        const tNow = performance.now();
        if (tNow - (this.lastHover || 0) > 60) { this.lastHover = tNow; this.handleHover(e); }
      }
    });
    window.addEventListener('mouseup', e => {
      if (this.dragging && this.downPos && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) < 5) {
        this.handleClick(e);
      }
      this.dragging = false; this.panning = false;
    });
    stage.addEventListener('contextmenu', e => e.preventDefault());
    // Zoom belongs to the map only: every wheel or trackpad-pinch (ctrl+wheel) over the map
    // window is captured and turned into camera zoom, so the web page itself never zooms.
    const mapWin = document.getElementById('map-window') || stage;
    mapWin.addEventListener('wheel', e => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      // Over the demo strip: the wheel scrolls the cards sideways
      const rail = e.target.closest('.mw-demos');
      if (rail) {
        const r = rail.querySelector('.scenario-rail');
        r.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
        return;
      }
      // Over the map itself: zoom the camera. Over the toolbars: do nothing (no page zoom).
      if (!e.target.closest('#stage')) return;
      this.zoomAt(Math.exp(e.deltaY * unit * (e.ctrlKey ? 0.012 : 0.0016)), e.clientX, e.clientY);
    }, { passive: false });
    ['gesturestart', 'gesturechange'].forEach(t => mapWin.addEventListener(t, e => e.preventDefault()));

    // Touch: one finger rotates, two fingers pinch-zoom and pan, all inside the map
    let touches = null;
    const tInfo = ts => {
      const [a, b] = [ts[0], ts[1]];
      return b ? { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 } : { x: a.clientX, y: a.clientY };
    };
    this.canvas3d.addEventListener('touchstart', e => { e.preventDefault(); touches = tInfo(e.touches); }, { passive: false });
    this.canvas3d.addEventListener('touchmove', e => {
      e.preventDefault();
      const n = tInfo(e.touches);
      if (!touches) { touches = n; return; }
      if (e.touches.length >= 2 && touches.d) {
        this.zoomAt(touches.d / Math.max(1, n.d), n.x, n.y);
        this.panBy(n.x - touches.x, n.y - touches.y);
      } else if (e.touches.length === 1 && touches.d === undefined) {
        this.goalSpherical.theta -= (n.x - touches.x) * 0.006;
        this.goalSpherical.phi = Math.max(0.32, Math.min(1.25, this.goalSpherical.phi - (n.y - touches.y) * 0.005));
      }
      touches = n;
    }, { passive: false });
    this.canvas3d.addEventListener('touchend', e => { touches = e.touches.length ? tInfo(e.touches) : null; });

    // On-screen camera buttons
    document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => {
      const c = b.dataset.cam;
      if (c === 'in') this.zoomBy(0.8);
      else if (c === 'out') this.zoomBy(1.25);
      else if (c === 'left') this.goalSpherical.theta += 0.35;
      else if (c === 'right') this.goalSpherical.theta -= 0.35;
      else if (c === 'up') this.goalSpherical.phi = Math.max(0.32, this.goalSpherical.phi - 0.15);
      else if (c === 'down') this.goalSpherical.phi = Math.min(1.25, this.goalSpherical.phi + 0.15);
      else if (c === 'reset') this.flyTo(0, 10, 640, 0.08, 0.92);
    }));
    stage.addEventListener('dblclick', e => {
      if (e.target === this.canvas3d) this.flyTo(0, 10, 640, 0.08, 0.92);
    });
  }

  // Camera helpers used by wheel, pinch and the on-screen buttons
  // Point on the sea (y = 0) under a screen position, or null if the ray misses the sea
  groundPoint(cx, cy) {
    const rect = this.canvas3d.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const ray = this.raycaster.ray;
    if (ray.direction.y > -0.02) return null;
    const t = -ray.origin.y / ray.direction.y;
    return ray.origin.clone().add(ray.direction.clone().multiplyScalar(t));
  }
  // Zoom so that the spot under the cursor stays under the cursor
  zoomAt(f, cx, cy) {
    const before = this.goalSpherical.radius;
    this.zoomBy(f);
    const k = 1 - this.goalSpherical.radius / before;
    const p = cx === undefined ? null : this.groundPoint(cx, cy);
    if (!p || this.follow) return;
    this.camGoalTarget.x = Math.max(-480, Math.min(480, this.camGoalTarget.x + (p.x - this.camGoalTarget.x) * k));
    this.camGoalTarget.z = Math.max(-320, Math.min(320, this.camGoalTarget.z + (p.z - this.camGoalTarget.z) * k));
  }
  zoomBy(f) { this.goalSpherical.radius = Math.max(60, Math.min(1100, this.goalSpherical.radius * f)); }
  panBy(dx, dy) {
    const k = this.spherical.radius / 700, th = this.spherical.theta;
    const mx = -dx * k, mz = -dy * k;
    this.camGoalTarget.x = Math.max(-480, Math.min(480, this.camGoalTarget.x + mx * Math.cos(th) + mz * Math.sin(th)));
    this.camGoalTarget.z = Math.max(-320, Math.min(320, this.camGoalTarget.z - mx * Math.sin(th) + mz * Math.cos(th)));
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

  // Returns { islandId, facilityId } for the building or island under the pointer.
  raycastAny(e) {
    if (!this.available || this.use2D) return null;
    const rect = this.canvas3d.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObjects([...this.facilityMeshes, ...Object.values(this.islandMeshes)]);
    return hits.length ? hits[0].object.userData : null;
  }

  flyToFacility(id) {
    const f = engine.facilities.find(x => x.id === id);
    if (!f) return;
    const isl = engine.getIsland(f.islandId);
    this.flyTo(isl.x - 500 + f.dx, isl.y - 300 + f.dz, 95, this.goalSpherical.theta, 0.9);
  }

  handleHover(e) {
    const tip = document.getElementById('map-tooltip');
    const hit = this.raycastAny(e);
    if (hit && hit.islandId) {
      const isl = engine.getIsland(hit.islandId);
      const f = hit.facilityId && engine.facilities.find(x => x.id === hit.facilityId);
      tip.style.display = 'block';
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
      if (f) {
        const st = engine.facilityStatus(f);
        tip.innerHTML = `<strong>${f.name}</strong><br><span style="color:${st.state === 'ok' ? 'var(--ok)' : 'var(--sun)'}">${st.label}</span><br><span style="color:var(--mute)">Click to inspect</span>`;
      } else {
        tip.innerHTML = `<strong>${isl.name}</strong> • ${isl.role}<br><span style="color:var(--mute)">Battery ${Math.round(isl.battery)}% • Water ${Math.round(isl.water)}% • ${isl.linked ? 'Linked' : 'Independent mode'}</span>`;
      }
      this.canvas3d.style.cursor = 'pointer';
    } else {
      tip.style.display = 'none';
      this.canvas3d.style.cursor = this.paintStormMode ? 'crosshair' : 'grab';
    }
  }

  handleClick(e) {
    const hit = this.raycastAny(e);
    if (!hit || !hit.islandId) return;
    if (hit.facilityId) {
      this.flyToFacility(hit.facilityId);
      if (this.hooks.onFacilityClick) this.hooks.onFacilityClick(hit.facilityId);
    } else {
      this.flyToIsland(hit.islandId);
      if (this.hooks.onIslandClick) this.hooks.onIslandClick(hit.islandId);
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

    // Camera can follow a moving ferry during a guided demo
    if (this.follow) {
      const fo = this.ferryMeshes.find(x => x.f.name === this.follow);
      if (fo) { this.camGoalTarget.x = fo.ship.position.x; this.camGoalTarget.z = fo.ship.position.z; }
    }

    // Camera easing that does not depend on the frame rate. While the person is dragging,
    // rotation and panning follow the mouse almost directly, so the map never feels laggy.
    const now = performance.now();
    const dt = Math.min(0.1, ((now - (this.lastFrame || now)) / 1000) || 0.016);
    this.lastFrame = now;
    const ease = r => 1 - Math.pow(1 - r, dt * 60);
    const kMove = ease(this.panning ? 0.55 : 0.14), kRot = ease(this.dragging ? 0.6 : 0.14), kZoom = ease(0.2);
    this.camTarget.x += (this.camGoalTarget.x - this.camTarget.x) * kMove;
    this.camTarget.z += (this.camGoalTarget.z - this.camTarget.z) * kMove;
    this.spherical.radius += (this.goalSpherical.radius - this.spherical.radius) * kZoom;
    this.spherical.theta += (this.goalSpherical.theta - this.spherical.theta) * kRot;
    this.spherical.phi += (this.goalSpherical.phi - this.spherical.phi) * kRot;
    // Automatic quality: if frames are slow for a few seconds, render at a lower resolution
    this.ftSum = (this.ftSum || 0) + dt; this.ftN = (this.ftN || 0) + 1;
    if (this.ftSum > 3) {
      const avg = this.ftSum / this.ftN; this.ftSum = 0; this.ftN = 0;
      if (avg > 0.028 && this.pixelRatio > 0.75) { this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25); this.renderer.setPixelRatio(this.pixelRatio); this.resize(); }
    }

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
    this.renderStorms(t);
    this.renderDaylight();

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
      const st = item.lk.state;
      item.mat.color.setHex(st === 'disrupted' ? 0xFF6A48 : st === 'degraded' ? 0xF3C25A : st === 'restored' ? 0x7BDC8A : 0x45D6C4);
      item.mat.opacity = st === 'active' ? 0.6 : 0.95;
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
        const mk = fObj.f.mission && fObj.f.mission.kind;
        fObj.hull.material.color.setHex(fObj.f.held ? 0xFF6A48 : mk === 'power' ? 0xFFD166 : (fObj.f.water || mk === 'water') ? 0x6AA6FF : mk === 'data' ? 0x45D6C4 : 0xF2EFE6);
        fObj.wake.visible = !fObj.f.held;
        const nC = Math.min(6, Math.ceil(fObj.f.cargo / 2));
        fObj.crates.forEach((c, k) => { c.visible = k < nC; c.material.color.setHex(Math.sin(t * 6 + k) > 0 ? 0x45D6C4 : 0x9FF5EA); });
        if (fObj.f.cargo > 0) fObj.ship.scale.setScalar(1.35); else fObj.ship.scale.setScalar(1);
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

    // Independent-mode domes and hub beacons
    for (const isl of engine.islands) {
      const d = this.domes[isl.id];
      const on = !isl.linked;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      d.dome.material.opacity += ((on ? 0.1 + pulse * 0.05 : 0) - d.dome.material.opacity) * 0.1;
      d.domeWire.material.opacity += ((on ? 0.28 : 0) - d.domeWire.material.opacity) * 0.1;
      const tip = this.hubTips[isl.id];
      if (tip) {
        tip.material.color.setHex(on ? 0xF3C25A : 0x45D6C4);
        tip.scale.setScalar(on ? 1 + pulse * 0.5 : 1);
      }
    }

    // Selected facility ring
    const sf = this.hooks.selectedFacility && this.hooks.selectedFacility();
    const fac = sf && engine.facilities.find(x => x.id === sf);
    if (fac) {
      const isl = engine.getIsland(fac.islandId);
      const g = this.facilityGroups[fac.id];
      this.facilityRing.visible = true;
      this.facilityRing.position.set(isl.x - 500 + fac.dx, g.position.y + 0.8, isl.y - 300 + fac.dz);
      const sc = 1 + Math.sin(t * 4) * 0.08;
      this.facilityRing.scale.set(sc, sc, 1);
    } else {
      this.facilityRing.visible = false;
    }

    this.renderTrace(t);
    this.renderer.render(this.scene, this.camera);
    this.projectLabels();
  }

  // Highlighted route for the traced message or supply ship: gold = chosen route,
  // red = blocked part of the normal route. The mover travels hop by hop.
  renderTrace(t) {
    const tr = engine.trace;
    const showOverlay = !!tr && !(tr.status === 'delivered' && performance.now() - tr.deliveredAt > 6000);
    const key = `${engine.traceVersion}:${showOverlay}:${tr ? tr.hop : 0}`;
    if (key !== this.traceVersionDrawn) {
      this.traceVersionDrawn = key;
      while (this.traceGroup.children.length) {
        const c = this.traceGroup.children.pop();
        c.geometry.dispose();
      }
      if (showOverlay) {
        const tube = (curve, color, r, lift) => {
          const pts = curve.getPoints(30).map(p => new THREE.Vector3(p.x, p.y + lift, p.z));
          const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6, false);
          const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
          this.traceGroup.add(m);
        };
        for (const b of tr.blocked) {
          const c = this.curveFor(tr.sea, b.a, b.b);
          if (c) tube(c.curve, 0xFF6A48, 1.1, 0.5);
        }
        for (let i = tr.hop; i < tr.path.length - 1; i++) {
          const c = this.curveFor(tr.sea, tr.path[i], tr.path[i + 1]);
          if (c) tube(c.curve, 0xFFD166, 1.5, 1);
        }
      }
    }
    this.traceGroup.children.forEach(m => { if (m.material.color.getHex() === 0xFFD166) m.material.opacity = 0.55 + 0.35 * Math.sin(t * 5); });

    this.traceMsg.visible = false;
    this.traceShip.visible = false;
    if (!tr || tr.status === 'delivered') return;
    const a = tr.path[tr.hop], b = tr.path[tr.hop + 1];
    const mover = tr.sea ? this.traceShip : this.traceMsg;
    if (tr.status === 'waiting' || !b) {
      const isl = engine.getIsland(tr.at);
      mover.visible = true;
      mover.position.set(isl.x - 500, tr.sea ? 0.5 : (this.hubY[isl.id] || 20) + 4, isl.y - 300);
      this.traceHalo.scale.setScalar(1 + Math.sin(t * 6) * 0.3);
      return;
    }
    const c = this.curveFor(tr.sea, a, b);
    if (!c) return;
    const u = c.forward ? tr.t : 1 - tr.t;
    mover.visible = true;
    mover.position.copy(c.curve.getPoint(u));
    if (tr.sea) {
      const tan = c.curve.getTangent(u);
      mover.rotation.y = Math.atan2(tan.x, tan.z) + (c.forward ? 0 : Math.PI);
    } else {
      this.traceHalo.scale.setScalar(1 + Math.sin(t * 8) * 0.2);
    }
  }

  // Finds the 3D curve for a radio link or sea lane between two islands, and its direction.
  curveFor(sea, a, b) {
    const list = sea ? this.laneLines.map(l => ({ e: l.ln, curve: l.curve })) : this.linkLines.map(l => ({ e: l.lk, curve: l.curve }));
    const hit = list.find(x => (x.e.a === a && x.e.b === b) || (x.e.a === b && x.e.b === a));
    return hit ? { curve: hit.curve, forward: hit.e.a === a } : null;
  }

  projectLabels() {
    const container = document.getElementById('map-labels');
    if (!this.labelEls) {
      container.innerHTML = '';
      this.labelEls = {};
      this.facLabelEls = {};
      engine.islands.forEach(isl => {
        const el = document.createElement('div');
        el.className = 'island-label';
        el.textContent = isl.name;
        container.appendChild(el);
        this.labelEls[isl.id] = el;
      });
      engine.facilities.forEach(f => {
        const el = document.createElement('div');
        el.className = 'facility-label';
        el.textContent = f.name.replace(engine.getIsland(f.islandId).name + ' ', '');
        container.appendChild(el);
        this.facLabelEls[f.id] = el;
      });
    }
    const rect = this.canvas3d.getBoundingClientRect();
    const place = (el, v) => {
      if (v.z > 1 || v.x < -1.02 || v.x > 1.02 || v.y < -1.02 || v.y > 0.97) { el.style.opacity = '0'; return false; }
      el.style.left = ((v.x * 0.5 + 0.5) * rect.width) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * rect.height) + 'px';
      return true;
    };
    engine.islands.forEach(isl => {
      const el = this.labelEls[isl.id];
      if (!place(el, new THREE.Vector3(isl.x - 500, (this.hubY[isl.id] || 20) + 6, isl.y - 300).project(this.camera))) return;
      el.style.opacity = '1';
      el.classList.toggle('crit', isl.mode === 'critical');
      el.classList.toggle('indep', !isl.linked);
      el.textContent = (this.hooks.isExplain && this.hooks.isExplain())
        ? `${isl.name} (${Math.round(isl.battery)}%⚡ ${Math.round(isl.water)}%💧)${isl.linked ? '' : ' · independent'}`
        : (isl.linked ? isl.name : `${isl.name} · independent mode`);
    });
    // Time-zone banners along the northern edge of the map: local time, day or night
    if (!this.zoneEls) {
      this.zoneEls = [[-1, 'West', -330], [0, 'Capital', -10], [1, 'East', 320]].map(([z, n, x]) => {
        const el = document.createElement('div'); el.className = 'zone-label'; container.appendChild(el); return { z, n, x, el };
      });
    }
    for (const zl of this.zoneEls) {
      if (!place(zl.el, new THREE.Vector3(zl.x, 2, -265).project(this.camera))) continue;
      const h = (engine.time.central + zl.z + 24) % 24;
      const e = Math.sin(((h - 6) / 12) * Math.PI);
      const phase = e > 0.25 ? 'Day' : e > -0.05 ? (h < 12 ? 'Sunrise' : 'Sunset') : 'Night';
      zl.el.style.opacity = '1';
      zl.el.className = 'zone-label ' + phase.toLowerCase();
      zl.el.textContent = `${phase === 'Night' ? '☾' : '☀'} ${zl.n} · UTC${zl.z > 0 ? '+1' : zl.z < 0 ? '−1' : '+0'} · ${engine.formatClock(zl.z)} · ${phase}`;
    }
    // Ferry cargo labels, island queue counters and delivery pop-ups
    if (!this.extraLabels) {
      this.extraLabels = {};
      const mk = cls => { const el = document.createElement('div'); el.className = cls; container.appendChild(el); return el; };
      this.ferryMeshes.forEach(fo => { this.extraLabels['f-' + fo.f.name] = mk('ferry-label'); });
      engine.islands.forEach(i => { this.extraLabels['q-' + i.id] = mk('queue-label'); });
      this.popEls = [];
    }
    this.ferryMeshes.forEach(fo => {
      const el = this.extraLabels['f-' + fo.f.name];
      const m = fo.f.mission && fo.f.mission.kind !== 'return' ? fo.f.mission : null;
      if ((fo.f.cargo <= 0 && !m) || !this.layers.sea) { el.style.opacity = '0'; return; }
      if (!place(el, fo.ship.position.clone().add(new THREE.Vector3(0, 10, 0)).project(this.camera))) return;
      el.style.opacity = '1';
      el.classList.toggle('mission', !!m);
      const from = fo.f.cargoFrom ? engine.getIsland(fo.f.cargoFrom).name : '';
      if (m) {
        const to = engine.getIsland(m.to).name;
        const what = m.kind === 'power' ? (m.loaded ? '🔋 battery bank' : '🔋 collecting battery bank') : m.kind === 'water' ? (m.loaded ? '💧 water' : '💧 collecting water') : '📦 collecting messages';
        el.textContent = `🤖 ${fo.f.name} · ${what} → ${to}`;
        return;
      }
      el.textContent = `⛴ ${fo.f.name} · 📦 ${fo.f.cargo} data bundles${from ? ' from ' + from : ''}`;
    });
    engine.islands.forEach(isl => {
      const el = this.extraLabels['q-' + isl.id];
      const q = Math.round(isl.queue);
      if (q < 1) { el.style.opacity = '0'; return; }
      if (!place(el, new THREE.Vector3(isl.x - 500, (this.hubY[isl.id] || 20) + 24, isl.y - 300).project(this.camera))) return;
      el.style.opacity = '1';
      el.textContent = `📦 ${q} waiting${isl.qp[0] ? ` · ${isl.qp[0]} P0` : ''}`;
      el.classList.toggle('cut', !isl.linked);
    });
    const now = performance.now();
    engine.pops = engine.pops.filter(p => now - p.t0 < 6500);
    while (this.popEls.length < engine.pops.length) { const el = document.createElement('div'); el.className = 'pop-label'; container.appendChild(el); this.popEls.push(el); }
    this.popEls.forEach((el, k) => {
      const p = engine.pops[k];
      if (!p) { el.style.opacity = '0'; return; }
      const isl = engine.getIsland(p.islandId);
      const age = (now - p.t0) / 6500;
      if (!place(el, new THREE.Vector3(isl.x - 500, (this.hubY[isl.id] || 20) + 22 + age * 26 + k * 2, isl.y - 300).project(this.camera))) return;
      el.style.opacity = String(age < 0.8 ? 1 : (1 - age) * 5);
      el.style.borderColor = p.color; el.style.color = p.color;
      el.textContent = p.text;
    });

    // Facility labels appear for the selected island when the camera is close enough to read them
    const focus = this.hooks.focusIsland && this.hooks.focusIsland();
    const close = this.spherical.radius < 330 * Math.max(1, this.fit || 1);
    engine.facilities.forEach(f => {
      const el = this.facLabelEls[f.id];
      if (!close || f.islandId !== focus || f.type === 'hub') { el.style.opacity = '0'; return; }
      const isl = engine.getIsland(f.islandId);
      const g = this.facilityGroups[f.id];
      if (!place(el, new THREE.Vector3(isl.x - 500 + f.dx, g.position.y + 9, isl.y - 300 + f.dz).project(this.camera))) return;
      el.style.opacity = '1';
      el.classList.toggle('warn', engine.facilityStatus(f).state !== 'ok');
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
      ctx.fillStyle = '#F3F0E8'; ctx.font = '600 12px "Bricolage Grotesque", sans-serif';
      ctx.fillText(isl.name, sx(isl.x) - 24, sy(isl.y) - 18);
    }
  }
}
