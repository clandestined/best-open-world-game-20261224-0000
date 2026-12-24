// Terrain: one analytic height field for the whole valley, so the mesh, the
// roads, the map colours and the player's feet all agree with each other.
(function () {
  'use strict';
  var EV = window.EV;

  function hash2(ix, iz) {
    var n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function valueNoise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z);
    var fx = x - ix, fz = z - iz;
    var sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    var a = hash2(ix, iz), b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  }
  function fbm(x, z) {
    return valueNoise(x, z) * 0.55 + valueNoise(x * 2.3, z * 2.3) * 0.3 +
      valueNoise(x * 5.1, z * 5.1) * 0.15;
  }
  function gauss(x, z, cx, cz, radius) {
    var dx = x - cx, dz = z - cz;
    return Math.exp(-(dx * dx + dz * dz) / (radius * radius));
  }
  function smoothstep(a, b, v) {
    var t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  // Height in metres. Peaks: Emberpeak volcano NE, Frostpine NW, Stonewatch N.
  // Basins: Lake Mirren S, the Brinehaven sea SW, a canyon under the rope bridge.
  function rawHeightAt(x, z) {
    var h = 14 + fbm(x * 0.004 + 7, z * 0.004 + 3) * 34;
    h += gauss(x, z, 640, -660, 330) * 150;              // Emberpeak volcano
    h += gauss(x, z, -660, -680, 360) * 105;             // Frostpine peak
    h += gauss(x, z, -60, -720, 380) * 62;               // Stonewatch ridge
    h += gauss(x, z, -700, -80, 320) * 38;               // Mistwood hills
    h += gauss(x, z, 720, 60, 340) * 30;                 // Sunscar dunes shoulder
    h -= gauss(x, z, 10, 620, 300) * 34;                 // Lake Mirren basin
    h -= gauss(x, z, -880, 880, 430) * 38;               // Brinehaven sea
    h -= gauss(x, z, 430, 250, 150) * 26;                // rope-bridge canyon
    h -= gauss(x, z, 620, -640, 90) * 34;                 // caldera crater dip
    var edge = Math.max(Math.abs(x), Math.abs(z));
    h += smoothstep(760, 900, edge) * 46;                // rim mountains close the world
    return h;
  }

  // Flatten a plaza around every landmark so buildings sit level and the
  // beacon bowl is reachable on foot. The plaza height is the raw terrain
  // at the landmark itself, so roads roll into it instead of cliffing.
  function heightAt(x, z) {
    var h = rawHeightAt(x, z);
    for (var i = 0; i < EV.LANDMARKS.length; i++) {
      var lm = EV.LANDMARKS[i];
      var d = Math.hypot(x - lm.x, z - lm.z);
      if (d < 70) {
        var plaza = rawHeightAt(lm.x, lm.z);
        if (lm.kind === 'caldera') plaza = 118;
        if (lm.kind === 'lighthouse' || lm.kind === 'docks') plaza = Math.max(7, plaza);
        if (lm.kind === 'bridge') plaza = 9;
        var t = smoothstep(70, 28, d);
        h = h * (1 - t) + plaza * t;
      }
    }
    return h;
  }
  EV.heightAt = heightAt;

  function slopeAt(x, z) {
    var e = 4;
    var dx = heightAt(x + e, z) - heightAt(x - e, z);
    var dz = heightAt(x, z + e) - heightAt(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }
  EV.slopeAt = slopeAt;

  var tmpColor = null;
  function groundColorAt(x, z, h) {
    if (!tmpColor) tmpColor = new THREE.Color();
    var d = EV.districtAt(x, z);
    var c = tmpColor.setHex(d.ground).clone();
    var n = fbm(x * 0.02, z * 0.02);
    c.offsetHSL(0, 0, (n - 0.5) * 0.09);
    if (h < EV.WATER_LEVEL + 1.6) c.setHex(0xdcc493);                    // shore sand
    if (h > 86) c.lerp(new THREE.Color(0xf4f7f5), smoothstep(86, 128, h)); // snow caps
    if (d.biome === 'volcano' && h > 60) c.lerp(new THREE.Color(0x4a3a34), 0.65);
    if (d.biome === 'farmland') {                                        // field stripes
      var stripe = Math.floor((x + 900) / 90) % 2;
      c.offsetHSL(stripe ? 0.012 : -0.012, 0.05, stripe ? 0.035 : -0.02);
    }
    if (d.biome === 'desert') c.offsetHSL(0, 0, Math.sin(z * 0.05) * 0.03); // dune bands
    if (slopeAt(x, z) > 0.85) c.lerp(new THREE.Color(0x8a7a68), 0.55);   // bare rock
    return c;
  }
  EV.groundColorAt = groundColorAt;

  function buildTerrainMesh() {
    var size = EV.WORLD_HALF * 2, seg = 190;
    var geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var h = heightAt(x, z);
      pos.setY(i, h);
      var c = groundColorAt(x, z, h);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    var flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    var mesh = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    mesh.name = 'embervale-terrain-9-districts';
    return mesh;
  }

  // Roads are ribbons draped on the height field; where a road crosses water
  // it rises into a plank causeway, so the Lake Mirren bridge is real geometry.
  function roadPoint(a, b, t) {
    // A gentle S-curve between landmarks, so roads feel surveyed, not ruled.
    var mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    var dx = b.x - a.x, dz = b.z - a.z;
    var len = Math.hypot(dx, dz) || 1;
    var bend = Math.sin((a.id * 7 + b.id * 13) % 10) * len * 0.09;
    var cx = mx - dz / len * bend, cz = mz + dx / len * bend;
    var x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x;
    var z = (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * cz + t * t * b.z;
    return { x: x, z: z };
  }
  EV.roadPoint = roadPoint;

  function buildRoadRibbons() {
    var group = new THREE.Group();
    group.name = 'road-network-' + EV.ROADS.length + '-routes';
    var roadMat = new THREE.MeshLambertMaterial({ color: 0xcfa96e });
    var plankMat = new THREE.MeshLambertMaterial({ color: 0x8a6238 });
    EV.ROADS.forEach(function (edge) {
      var a = EV.LANDMARKS[edge[0]], b = EV.LANDMARKS[edge[1]];
      var steps = 42, verts = [], idx = [], plank = false;
      for (var s = 0; s <= steps; s++) {
        var p = roadPoint(a, b, s / steps);
        var q = roadPoint(a, b, Math.min(1, s / steps + 0.01));
        var dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1;
        var nx = -dz / len * 4.2, nz = dx / len * 4.2;
        var ground = heightAt(p.x, p.z);
        var y = Math.max(ground, EV.WATER_LEVEL + 1.1) + 0.22;
        if (ground < EV.WATER_LEVEL) plank = true;
        verts.push(p.x - nx, y, p.z - nz, p.x + nx, y, p.z + nz);
        if (s < steps) {
          var v = s * 2;
          idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      var mesh = new THREE.Mesh(geo, plank ? plankMat : roadMat);
      mesh.receiveShadow = true;
      group.add(mesh);
    });
    return group;
  }

  function buildWaterAndSky() {
    var group = new THREE.Group();
    var water = new THREE.Mesh(
      new THREE.PlaneGeometry(EV.WORLD_HALF * 2.6, EV.WORLD_HALF * 2.6),
      new THREE.MeshPhongMaterial({ color: 0x2e8fb8, transparent: true, opacity: 0.78,
        shininess: 140, specular: 0xbfe8ff }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = EV.WATER_LEVEL;
    water.name = 'lake-mirren-and-brinehaven-sea';
    group.add(water);
    EV.waterMesh = water;

    var skyGeo = new THREE.SphereGeometry(2600, 24, 14);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x3d7dc4) },
        horizon: { value: new THREE.Color(0xf6d9a8) },
        bottom: { value: new THREE.Color(0x9db8c8) }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position;' +
        ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom;' +
        ' varying vec3 vP; void main(){ float h = normalize(vP).y;' +
        ' vec3 c = h > 0.12 ? mix(horizon, top, smoothstep(0.12, 0.65, h))' +
        ' : mix(bottom, horizon, smoothstep(-0.25, 0.12, h));' +
        ' gl_FragColor = vec4(c, 1.0); }'
    });
    var sky = new THREE.Mesh(skyGeo, skyMat);
    sky.name = 'valley-sky-dome';
    group.add(sky);
    EV.skyMaterial = skyMat;

    // Low-poly clouds drifting over the districts; main.js moves the group.
    var cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    var clouds = new THREE.Group();
    clouds.name = 'drifting-clouds';
    for (var i = 0; i < 42; i++) {
      var cloud = new THREE.Group();
      var puffs = 3 + Math.floor(hash2(i, 9) * 3);
      for (var j = 0; j < puffs; j++) {
        var puff = new THREE.Mesh(new THREE.IcosahedronGeometry(16 + hash2(i, j) * 20, 0), cloudMat);
        puff.position.set(j * 24 - puffs * 11, hash2(j, i) * 8, hash2(i + j, 4) * 18 - 9);
        puff.scale.y = 0.45;
        cloud.add(puff);
      }
      cloud.position.set(hash2(i, 1) * 2000 - 1000, 215 + hash2(i, 2) * 70, hash2(i, 3) * 2000 - 1000);
      clouds.add(cloud);
    }
    group.add(clouds);
    EV.cloudGroup = clouds;
    return group;
  }
  EV.buildWaterAndSky = buildWaterAndSky;

  // Road membership grid, sampled along every road ribbon. The cart is fast
  // on these cells and slow off them, and where a road crosses water its
  // plank causeway is the surface you actually stand and drive on.
  var roadCells = null;
  function buildRoadGrid() {
    roadCells = {};
    EV.ROADS.forEach(function (edge) {
      var a = EV.LANDMARKS[edge[0]], b = EV.LANDMARKS[edge[1]];
      var steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 5);
      for (var i = 0; i <= steps; i++) {
        var p = roadPoint(a, b, i / steps);
        var key = Math.round(p.x / 14) + ':' + Math.round(p.z / 14);
        (roadCells[key] = roadCells[key] || []).push(p);
      }
    });
  }
  function nearestRoadDistance(x, z) {
    if (!roadCells) buildRoadGrid();
    var cx = Math.round(x / 14), cz = Math.round(z / 14);
    var best = Infinity;
    for (var i = -1; i <= 1; i++) {
      for (var j = -1; j <= 1; j++) {
        var cell = roadCells[(cx + i) + ':' + (cz + j)];
        if (!cell) continue;
        for (var k = 0; k < cell.length; k++) {
          var d = Math.hypot(cell[k].x - x, cell[k].z - z);
          if (d < best) best = d;
        }
      }
    }
    return best;
  }
  EV.nearestRoadDistance = nearestRoadDistance;
  function isOnRoad(x, z) { return nearestRoadDistance(x, z) <= 9; }
  EV.isOnRoad = isOnRoad;
  function surfaceAt(x, z) {
    var h = heightAt(x, z);
    // The plank causeway is 8.4 m wide; its surface exists only there,
    // never as an invisible floor beside the bridge.
    if (h < EV.WATER_LEVEL + 1.1 && nearestRoadDistance(x, z) <= 5.2) {
      return EV.WATER_LEVEL + 1.1;
    }
    return h;
  }
  EV.surfaceAt = surfaceAt;

  EV.buildTerrainMesh = buildTerrainMesh;
  EV.buildRoadRibbons = buildRoadRibbons;
})();
