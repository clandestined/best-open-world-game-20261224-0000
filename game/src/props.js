// Props and landmarks: every district gets its own vegetation, and each of
// the 24 landmarks is a different silhouette on the horizon.
(function () {
  'use strict';
  var EV = window.EV;
  EV.colliders = [];
  EV.animated = [];        // {object, kind} windmill blades, lighthouse beam...
  EV.beaconMeshes = {};    // landmark id -> {beam, flame, light}
  EV.placedCounts = { trees: 0, rocks: 0, houses: 0, lamps: 0 };
  EV.propColliders = {};   // 24 m grid of tree/rock colliders

  var seed = 1234567;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  EV.seededRand = rand;

  var MAT = {};
  function mat(color) {
    if (!MAT[color]) MAT[color] = new THREE.MeshLambertMaterial({ color: color });
    return MAT[color];
  }
  EV.sharedMat = mat;

  function box(parent, w, h, d, color, x, y, z, ry) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function cyl(parent, rTop, rBot, h, color, x, y, z, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg || 10), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function cone(parent, r, h, color, x, y, z, seg) {
    var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 10), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m); return m;
  }
  function ball(parent, r, color, x, y, z) {
    var m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m); return m;
  }
  EV.geo = { box: box, cyl: cyl, cone: cone, ball: ball };

  function groundY(x, z) { return EV.heightAt(x, z); }

  // ---- vegetation and rocks, instanced so 2,000 props cost a few draw calls
  function scatterVegetation(scene) {
    var spots = { pine: [], oak: [], palm: [], cactus: [], dead: [], rock: [], crystal: [] };
    var tries = 0;
    while (tries < 5400) {
      tries++;
      var x = rand() * 1760 - 880, z = rand() * 1760 - 880;
      var h = groundY(x, z);
      if (h < EV.WATER_LEVEL + 1.2 || EV.slopeAt(x, z) > 0.95) continue;
      var nearLandmark = EV.LANDMARKS.some(function (lm) {
        return Math.hypot(x - lm.x, z - lm.z) < 34;
      });
      if (nearLandmark) continue;
      // Clearings at the spawn meadow and the harbor shore path, so the
      // first view of the valley is never blocked by a single tree.
      var clearings = [[-128, 196, 34], [-60, 120, 30], [-648, 552, 22], [492, -6, 20]];
      var inClearing = clearings.some(function (c) {
        return Math.hypot(x - c[0], z - c[1]) < c[2];
      });
      if (inClearing) continue;
      var biome = EV.districtAt(x, z).biome;
      var roll = rand();
      if (biome === 'snowpine' || biome === 'forest' || biome === 'highland') {
        if (roll < 0.62) spots.pine.push([x, h, z]);
      } else if (biome === 'farmland' || biome === 'lake') {
        if (roll < 0.24) spots.oak.push([x, h, z]);
      } else if (biome === 'coast') {
        if (roll < 0.45) spots.palm.push([x, h, z]);
        else if (roll < 0.55) spots.oak.push([x, h, z]);
      } else if (biome === 'desert' || biome === 'saltflat') {
        if (roll < 0.34) spots.cactus.push([x, h, z]);
      } else if (biome === 'volcano') {
        if (roll < 0.3) spots.dead.push([x, h, z]);
        else if (roll < 0.4) spots.crystal.push([x, h, z]);
      }
      if (rand() < 0.3) spots.rock.push([x + 6, groundY(x + 6, z + 4), z + 4]);
    }
    var dummy = new THREE.Object3D();
    function instanced(geo, color, list, place) {
      if (!list.length) return;
      var mesh = new THREE.InstancedMesh(geo, mat(color), list.length);
      list.forEach(function (p, i) { place(dummy, p, i); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.castShadow = true;
      mesh.name = 'instanced-props-' + list.length;
      scene.add(mesh);
    }
    function treePlace(scaleMin, scaleMax, yOff) {
      return function (d, p, i) {
        var s = scaleMin + ((i * 37) % 10) / 10 * (scaleMax - scaleMin);
        d.position.set(p[0], p[1] + yOff * s, p[2]);
        d.rotation.set(0, (i * 2.39) % 6.28, 0);
        d.scale.set(s, s, s);
      };
    }
    instanced(new THREE.CylinderGeometry(0.35, 0.55, 3.4, 6), 0x6b4a2c, spots.pine, treePlace(0.9, 1.7, 1.7));
    instanced(new THREE.ConeGeometry(3.1, 8.5, 8), 0x2e6b4f, spots.pine, treePlace(0.9, 1.7, 7.2));
    instanced(new THREE.ConeGeometry(2.1, 6, 8), 0x3a7d5c, spots.pine, treePlace(0.9, 1.7, 11.4));
    instanced(new THREE.CylinderGeometry(0.4, 0.65, 4, 6), 0x77522f, spots.oak, treePlace(0.9, 1.6, 2));
    instanced(new THREE.IcosahedronGeometry(3.6, 1), 0x4e8a3d, spots.oak, treePlace(0.9, 1.6, 6.4));
    instanced(new THREE.CylinderGeometry(0.3, 0.45, 7, 6), 0x9a7a4a, spots.palm, treePlace(0.9, 1.4, 3.5));
    instanced(new THREE.ConeGeometry(3.8, 1.6, 8), 0x3f9e5f, spots.palm, treePlace(0.9, 1.4, 7.4));
    instanced(new THREE.CylinderGeometry(0.55, 0.7, 4.6, 8), 0x4e8a5a, spots.cactus, treePlace(0.8, 1.5, 2.3));
    instanced(new THREE.CylinderGeometry(0.34, 0.4, 2.2, 7), 0x57975f, spots.cactus,
      function (d, p, i) {
        var sc = 0.8 + ((i * 37) % 10) / 10 * 0.7;
        d.position.set(p[0] + 0.95 * sc, p[1] + 3.1 * sc, p[2]);
        d.rotation.set(0, (i * 2.39) % 6.28, -0.5);
        d.scale.set(sc, sc, sc);
      });
    instanced(new THREE.CylinderGeometry(0.12, 0.4, 6.5, 5), 0x4a3a30, spots.dead, treePlace(0.8, 1.5, 3.2));
    instanced(new THREE.IcosahedronGeometry(1.7, 0), 0x8a7f72, spots.rock, treePlace(0.5, 2.1, 0.7));
    instanced(new THREE.OctahedronGeometry(1.5), 0x7fd8e8, spots.crystal, treePlace(0.7, 1.8, 1.4));
    // Big scatter is solid: register trunks and boulders in a coarse grid
    // so collision stays cheap with thousands of props in the world.
    [['pine', 1.0], ['oak', 1.1], ['palm', 0.9], ['dead', 0.9], ['rock', 1.7]]
      .forEach(function (pair) {
        spots[pair[0]].forEach(function (pt) {
          var key = Math.round(pt[0] / 24) + ':' + Math.round(pt[2] / 24);
          (EV.propColliders[key] = EV.propColliders[key] || [])
            .push({ x: pt[0], z: pt[2], r: pair[1] });
        });
      });
    EV.placedCounts.trees = spots.pine.length + spots.oak.length + spots.palm.length +
      spots.cactus.length + spots.dead.length;
    EV.placedCounts.rocks = spots.rock.length + spots.crystal.length;
  }

  // ---- houses: one builder, many roof colours, used by village and harbor
  function buildHouse(parent, x, z, ry, wall, roof, scale) {
    var g = new THREE.Group();
    var s = scale || 1;
    g.position.set(x, groundY(x, z), z);
    g.rotation.y = ry;
    box(g, 9 * s, 6 * s, 8 * s, wall, 0, 3 * s, 0);
    var roofMesh = cone(g, 7.4 * s, 4.6 * s, roof, 0, 8.2 * s, 0, 4);
    roofMesh.rotation.y = Math.PI / 4;
    box(g, 1.8 * s, 3.4 * s, 0.3, 0x5d3d22, 0, 1.7 * s, 4.05 * s);
    box(g, 1.6 * s, 1.6 * s, 0.25, 0xffd98a, -2.6 * s, 3.6 * s, 4.05 * s);
    box(g, 1.6 * s, 1.6 * s, 0.25, 0xffd98a, 2.6 * s, 3.6 * s, 4.05 * s);
    box(g, 1.1 * s, 3 * s, 1.1 * s, 0x9a8a7a, 2.8 * s, 8.6 * s, -1.5 * s);
    parent.add(g);
    EV.colliders.push({ x: x, z: z, r: 5.1 * s });
    EV.placedCounts.houses++;
    return g;
  }
  EV.buildHouse = buildHouse;

  function buildLamp(parent, x, z) {
    var y = groundY(x, z);
    cyl(parent, 0.14, 0.2, 4.6, 0x3d2c1c, x, y + 2.3, z, 6);
    var bulb = ball(parent, 0.55, 0xffc460, x, y + 4.9, z);
    bulb.material = new THREE.MeshBasicMaterial({ color: 0xffd98a });
    EV.placedCounts.lamps++;
  }

  // ---- the beacon every main task lights: bowl, flame and a sky beam
  function buildBeacon(parent, lm) {
    var y = groundY(lm.x, lm.z);
    var g = new THREE.Group();
    g.position.set(lm.x + 13, y, lm.z + 9);
    cyl(g, 3.4, 4.4, 2.2, 0x8a7a68, 0, 1.1, 0, 8);
    cyl(g, 1.1, 1.7, 3.4, 0x6e5c4a, 0, 3.8, 0, 8);
    cyl(g, 2.5, 1.4, 1.3, 0x3d2c1c, 0, 6.1, 0, 10);
    var flame = cone(g, 1.5, 4.4, 0xff8a3d, 0, 8.8, 0, 8);
    flame.material = new THREE.MeshBasicMaterial({ color: 0xffa03d, transparent: true, opacity: 0.95 });
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 190, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffc460, transparent: true, opacity: 0.16,
        side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 100;
    g.add(beam);
    flame.visible = false; beam.visible = false;
    parent.add(g);
    EV.beaconMeshes[lm.id] = { group: g, flame: flame, beam: beam, x: lm.x + 13, z: lm.z + 9 };
    EV.colliders.push({ x: lm.x + 13, z: lm.z + 9, r: 4.6 });
  }
  EV.setBeaconLit = function (id, lit) {
    var b = EV.beaconMeshes[id];
    if (b) { b.flame.visible = lit; b.beam.visible = lit; }
  };

  // ---- one silhouette builder per landmark kind
  var BUILDERS = {
    tower: function (g, lm) {
      cyl(g, 5, 6.5, 30, 0xb8a88e, 0, 15, 0, 10);
      cone(g, 7.5, 9, 0x37586e, 0, 34.5, 0, 10);
      box(g, 2, 3.4, 0.4, 0xffd98a, 0, 24, 5.4);
      box(g, 0.3, 7, 0.3, 0x5d3d22, 0, 42, 0);
      box(g, 4.6, 2.2, 0.18, 0xe4573d, 2.4, 44, 0);
      EV.colliders.push({ x: lm.x, z: lm.z, r: 7.5 });
    },
    bell: function (g) {
      [[-6, -6], [6, -6], [-6, 6], [6, 6]].forEach(function (p) {
        cyl(g, 0.8, 1, 13, 0x8a7a68, p[0], 6.5, p[1], 8);
      });
      cone(g, 11, 5, 0x5d7a8a, 0, 15.5, 0, 4).rotation.y = Math.PI / 4;
      var bell = cyl(g, 1.2, 3, 4.6, 0xd9a441, 0, 9.5, 0, 12);
      bell.material = new THREE.MeshPhongMaterial({ color: 0xd9a441, shininess: 90 });
      ball(g, 1, 0x8a6428, 0, 6.8, 0);
    },
    observatory: function (g, lm) {
      cyl(g, 9, 10.5, 13, 0xcbb894, 0, 6.5, 0, 12);
      var dome = new THREE.Mesh(new THREE.SphereGeometry(9.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0x37586e));
      dome.position.y = 13; dome.castShadow = true; g.add(dome);
      var scope = cyl(g, 1.1, 1.5, 13, 0xd9a441, 4, 19, 0, 10);
      scope.rotation.z = -0.85;
      box(g, 3, 5, 0.4, 0x5d3d22, 0, 2.5, 10.2);
      EV.colliders.push({ x: lm.x, z: lm.z, r: 11 });
    },
    arch: function (g) {
      box(g, 5, 26, 6, 0x9a8a72, -11, 13, 0);
      box(g, 5, 26, 6, 0x9a8a72, 11, 13, 0);
      box(g, 30, 5.5, 6.5, 0x8a7a62, 0, 28.5, 0);
      box(g, 8, 3, 0.5, 0xd9a441, 0, 28.5, 3.4);
      ball(g, 2.6, 0xe4573d, 0, 34.5, 0);
    },
    caldera: function (g, lm) {
      for (var i = 0; i < 14; i++) {
        var a = i / 14 * Math.PI * 2;
        var rock = ball(g, 4 + (i % 3) * 1.6, 0x5d4a40, Math.cos(a) * 30, 2, Math.sin(a) * 30);
        rock.scale.y = 1.5;
      }
      var lava = new THREE.Mesh(new THREE.CircleGeometry(24, 24),
        new THREE.MeshBasicMaterial({ color: 0xff6a2a }));
      lava.rotation.x = -Math.PI / 2; lava.position.set(-16, 3.5, -14); g.add(lava);
      EV.animated.push({ object: lava, kind: 'lava' });
      box(g, 7, 2.4, 0.5, 0x3d2c1c, 0, 5, 16);
    },
    mine: function (g, lm) {
      box(g, 16, 13, 4, 0x6e5c4a, 0, 6.5, -4);
      box(g, 8, 8, 1, 0x1c1410, 0, 4, -1.8);
      box(g, 10, 1.4, 1.4, 0x8a6238, 0, 8.6, -1.6);
      box(g, 1.4, 9, 1.4, 0x8a6238, -4.6, 4.5, -1.6);
      box(g, 1.4, 9, 1.4, 0x8a6238, 4.6, 4.5, -1.6);
      box(g, 4.4, 2.4, 5, 0x5d4a34, 7, 1.6, 7, 0.4);
      ball(g, 1.6, 0x2c2c30, 7, 3.4, 7);
      for (var i = 0; i < 6; i++) box(g, 3.4, 0.35, 0.9, 0x77522f, 3 - i * 0.6, 0.3, 4 + i * 3.4, 0.18);
      EV.colliders.push({ x: lm.x, z: lm.z - 4, r: 9 });
    },
    eldertree: function (g, lm) {
      cyl(g, 3.2, 5.4, 30, 0x5d422a, 0, 15, 0, 9);
      ball(g, 15, 0x2f6b3a, 0, 38, 0);
      ball(g, 10.5, 0x3a7d46, -11, 31, 4);
      ball(g, 10, 0x35744a, 11, 32, -4);
      ball(g, 8, 0x46915a, 2, 47, 2);
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        var bulb = ball(g, 0.8, 0xffc460, Math.cos(a) * 12, 27 + (i % 3) * 3, Math.sin(a) * 12);
        bulb.material = new THREE.MeshBasicMaterial({ color: 0xffd98a });
      }
      EV.colliders.push({ x: lm.x, z: lm.z, r: 6.5 });
    },
    ruins: function (g) {
      var heights = [17, 11, 20, 8, 14, 19, 10, 15];
      heights.forEach(function (h, i) {
        var a = i / 8 * Math.PI * 2;
        cyl(g, 1.7, 2, h, 0xc4b498, Math.cos(a) * 15, h / 2, Math.sin(a) * 15, 10);
      });
      box(g, 15, 2.4, 4, 0xb8a88e, 0, 19.5, -15);
      ball(g, 3.4, 0x7fae62, 0, 2.4, 0);
      cyl(g, 2.6, 3.2, 1.6, 0x9a8a72, 0, 0.8, 0, 10);
    },
    village: function (g, lm) {
      var walls = [0xf2e2c4, 0xe8d3ae, 0xf6ead2, 0xecd8b8];
      var roofs = [0xb8502f, 0x37586e, 0x8a4a6e, 0x2e6b4f];
      for (var i = 0; i < 9; i++) {
        var a = i / 9 * Math.PI * 2 + 0.35;
        var r = 34 + (i % 3) * 13;
        buildHouse(g.parent, lm.x + Math.cos(a) * r, lm.z + Math.sin(a) * r,
          -a + Math.PI / 2, walls[i % 4], roofs[i % 4], 0.95 + (i % 3) * 0.14);
      }
      cyl(g, 4.2, 4.8, 2.6, 0x9a8a72, 0, 1.3, 0, 12);          // the well
      cone(g, 6, 3.6, 0xb8502f, 0, 7.6, 0, 6);
      cyl(g, 0.4, 0.4, 6.4, 0x5d3d22, -3.4, 3.2, 0, 6);
      cyl(g, 0.4, 0.4, 6.4, 0x5d3d22, 3.4, 3.2, 0, 6);
      for (var s = 0; s < 4; s++) {                              // market stalls
        var sa = s * 1.7 + 0.6;
        var sx = Math.cos(sa) * 17, sz = Math.sin(sa) * 17;
        box(g, 6, 2.2, 3.4, 0x8a6238, sx, 1.4, sz, -sa);
        var canopy = box(g, 7, 0.35, 4.6, [0xe4573d, 0x2d7ea6, 0xd9a441, 0x2e6b4f][s], sx, 4.6, sz, -sa);
        canopy.rotation.z = 0.16;
        ball(g, 0.9, 0xff8a3d, sx - 1.6, 2.9, sz);
        ball(g, 0.9, 0xa8e063, sx + 1.6, 2.9, sz);
      }
      EV.colliders.push({ x: lm.x, z: lm.z, r: 5.6 });
    },
    windmill: function (g, lm) {
      cyl(g, 4.6, 7, 24, 0xf0e0bc, 0, 12, 0, 10);
      cone(g, 6.4, 6, 0xb8502f, 0, 27, 0, 10);
      var blades = new THREE.Group();
      blades.position.set(0, 22, 6.4);
      for (var i = 0; i < 4; i++) {
        var blade = box(blades, 2.4, 13, 0.3, 0xf6ead2, 0, 7, 0);
        var holder = new THREE.Group();
        holder.rotation.z = i * Math.PI / 2 + 0.4;
        blades.remove(blade); holder.add(blade); blades.add(holder);
      }
      ball(blades, 1.3, 0xd9a441, 0, 0, 0.4);
      g.add(blades);
      EV.animated.push({ object: blades, kind: 'windmill' });
      EV.colliders.push({ x: lm.x, z: lm.z, r: 8 });
    },
    festival: function (g) {
      box(g, 22, 2.4, 14, 0x8a6238, 0, 1.2, -8);
      box(g, 22, 9, 1.2, 0xb8502f, 0, 6.5, -15);
      cone(g, 15, 5, 0xd9a441, 0, 13.5, -11, 4).rotation.y = Math.PI / 4;
      for (var i = 0; i < 6; i++) {
        var x = -26 + i * 10.4;
        cyl(g, 0.35, 0.45, 11, 0x5d3d22, x, 5.5, 12, 6);
        var bulb = ball(g, 1, [0xe4573d, 0xffc460, 0x2d9db8][i % 3], x, 11.4, 12);
        bulb.material = new THREE.MeshBasicMaterial({ color: [0xff7a5c, 0xffd98a, 0x6fd8e8][i % 3] });
      }
      for (var t = 0; t < 3; t++) {
        cone(g, 6, 8, [0xe4573d, 0xf6ead2, 0x2d7ea6][t], -20 + t * 20, 4, 26, 8);
      }
    },
    gate: function (g) {
      cyl(g, 6, 7.5, 30, 0xd8b878, -15, 15, 0, 10);
      cyl(g, 6, 7.5, 30, 0xd8b878, 15, 15, 0, 10);
      cone(g, 8, 8, 0xc46a2d, -15, 34, 0, 10);
      cone(g, 8, 8, 0xc46a2d, 15, 34, 0, 10);
      box(g, 38, 6, 7, 0xc9a45e, 0, 29, 0);
      box(g, 5, 13, 0.4, 0xe4573d, -7, 19, 3.8);
      box(g, 5, 13, 0.4, 0x2d7ea6, 7, 19, 3.8);
      ball(g, 3.2, 0xffc460, 0, 35.5, 0);
    },
    lookout: function (g) {
      [[-6, -6], [6, -6], [-6, 6], [6, 6]].forEach(function (p) {
        var leg = cyl(g, 0.6, 0.8, 24, 0x77522f, p[0] * 0.72, 12, p[1] * 0.72, 6);
        leg.rotation.z = p[0] > 0 ? 0.16 : -0.16;
      });
      box(g, 15, 1.4, 15, 0x8a6238, 0, 24.5, 0);
      cone(g, 12, 6, 0xc46a2d, 0, 33, 0, 4).rotation.y = Math.PI / 4;
      box(g, 15, 2.6, 0.5, 0x77522f, 0, 26.8, 7.2);
      box(g, 15, 2.6, 0.5, 0x77522f, 0, 26.8, -7.2);
    },
    lighthouse: function (g, lm) {
      cyl(g, 4.6, 6.4, 13, 0xf6ead2, 0, 6.5, 0, 12);
      cyl(g, 4, 4.6, 10, 0xe4573d, 0, 18, 0, 12);
      cyl(g, 3.4, 4, 10, 0xf6ead2, 0, 28, 0, 12);
      cyl(g, 3.8, 3.8, 1.6, 0x37586e, 0, 33.6, 0, 12);
      var lampRoom = cyl(g, 2.6, 2.6, 4.4, 0xffd98a, 0, 36.6, 0, 10);
      lampRoom.material = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
      cone(g, 4.4, 4.6, 0x37586e, 0, 41, 0, 10);
      var beam = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.13,
          side: THREE.DoubleSide, depthWrite: false }));
      beam.rotation.z = Math.PI / 2.25;
      beam.position.set(38, 34, 0);
      var pivot = new THREE.Group();
      pivot.position.y = 2;
      pivot.add(beam); g.add(pivot);
      EV.animated.push({ object: pivot, kind: 'lighthouse' });
      EV.colliders.push({ x: lm.x, z: lm.z, r: 7.6 });
    },
    docks: function (g, lm) {
      for (var i = 0; i < 4; i++) {
        buildHouse(g.parent, lm.x + 16 + i * 15, lm.z - 26 + (i % 2) * 9,
          2.6, [0xf2e2c4, 0xd8e4ea, 0xf6ead2, 0xe8d3ae][i],
          [0x2d7ea6, 0xb8502f, 0x37586e, 0x2e6b4f][i], 0.9);
      }
      box(g, 44, 1.2, 9, 0x8a6238, -8, 2.2, 16, 0.25);
      for (var b = 0; b < 3; b++) {
        var boat = new THREE.Group();
        boat.position.set(-26 + b * 17, EV.WATER_LEVEL + 0.4, 30 + (b % 2) * 9);
        boat.rotation.y = 0.5 + b * 0.7;
        box(boat, 4.4, 2, 11, [0xb8502f, 0x2d7ea6, 0xd9a441][b], 0, 1, 0);
        cyl(boat, 0.22, 0.3, 11, 0x5d3d22, 0, 6.4, 0, 6);
        var sail = box(boat, 0.18, 7.5, 5.4, 0xf6ead2, 0, 6.8, 1.4);
        sail.rotation.x = 0.1;
        g.add(boat);
        EV.animated.push({ object: boat, kind: 'boat', phase: b * 2.1 });
      }
      for (var c = 0; c < 7; c++) box(g, 2.6, 2.6, 2.6, 0xa87e4e, -14 + c * 4.4, 1.6, 6 + (c % 3) * 2.4, c);
    },
    bridge: function (g) {
      for (var i = 0; i < 7; i++) {
        var z = -42 + i * 14;
        cyl(g, 1.1, 1.4, 12, 0x77522f, -6.4, 2, z, 7);
        cyl(g, 1.1, 1.4, 12, 0x77522f, 6.4, 2, z, 7);
        ball(g, 0.85, 0xffc460, -6.4, 8.8, z).material =
          new THREE.MeshBasicMaterial({ color: 0xffd98a });
        ball(g, 0.85, 0xffc460, 6.4, 8.8, z).material =
          new THREE.MeshBasicMaterial({ color: 0xffd98a });
      }
      box(g, 0.7, 1, 92, 0x8a6238, -6.4, 6.4, 0);
      box(g, 0.7, 1, 92, 0x8a6238, 6.4, 6.4, 0);
      box(g, 15, 5, 1.4, 0xb8502f, 0, 11, -46);
      box(g, 15, 5, 1.4, 0xb8502f, 0, 11, 46);
    },
    falls: function (g) {
      ball(g, 15, 0x7a8a72, 0, 9, -13).scale.y = 1.5;
      ball(g, 11, 0x8a9a7e, -13, 6, -9).scale.y = 1.4;
      ball(g, 11, 0x6e7f66, 13, 6, -9).scale.y = 1.4;
      var fall = new THREE.Mesh(new THREE.PlaneGeometry(11, 30),
        new THREE.MeshBasicMaterial({ color: 0x9fe0f2, transparent: true, opacity: 0.72,
          side: THREE.DoubleSide }));
      fall.position.set(0, 13, -3.5); fall.rotation.x = 0.14;
      g.add(fall);
      EV.animated.push({ object: fall, kind: 'waterfall' });
      for (var i = 0; i < 6; i++) {
        var cry = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), mat(0x7fd8e8));
        cry.position.set(-12 + i * 4.8, 2.4, 7 + (i % 2) * 4);
        cry.castShadow = true; g.add(cry);
      }
    },
    caravanserai: function (g, lm) {
      box(g, 46, 9, 3, 0xd8b878, 0, 4.5, -20);
      box(g, 46, 9, 3, 0xd8b878, 0, 4.5, 20);
      box(g, 3, 9, 43, 0xd8b878, -22, 4.5, 0);
      box(g, 3, 9, 16, 0xd8b878, 22, 4.5, -13.5);
      box(g, 3, 9, 16, 0xd8b878, 22, 4.5, 13.5);
      [[-22, -20], [22, -20], [-22, 20], [22, 20]].forEach(function (p) {
        cyl(g, 4.6, 5.4, 15, 0xc9a45e, p[0], 7.5, p[1], 10);
        var dome = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          mat(0x2d7ea6));
        dome.position.set(p[0], 15, p[1]); dome.castShadow = true; g.add(dome);
      });
      cone(g, 6.5, 7, 0xe4573d, -9, 3.5, 4, 8);
      cone(g, 6.5, 7, 0xf6ead2, 8, 3.5, -5, 8);
      ball(g, 3, 0x3f9e5f, 0, 8, 10);
      cyl(g, 0.4, 0.55, 7, 0x9a7a4a, 0, 3.5, 10, 6);
      EV.colliders.push({ x: lm.x, z: lm.z - 20, r: 12 });
    },
    statue: function (g, lm) {
      cyl(g, 8, 10, 5, 0xd8cbb2, 0, 2.5, 0, 10);
      cyl(g, 3.4, 5.4, 22, 0xe6dcc4, 0, 16, 0, 9);
      ball(g, 4.4, 0xe6dcc4, 0, 30.5, 0);
      var arm = cyl(g, 1.5, 2, 17, 0xe6dcc4, 8.5, 27, 0, 8);
      arm.rotation.z = -0.9;
      ball(g, 3.4, 0xffc460, 15.5, 33.5, 0).material =
        new THREE.MeshBasicMaterial({ color: 0xffd98a });
      var arm2 = cyl(g, 1.5, 2, 15, 0xe6dcc4, -7.5, 20, 0, 8);
      arm2.rotation.z = 0.55;
      EV.colliders.push({ x: lm.x, z: lm.z, r: 9 });
    },
    sawmill: function (g, lm) {
      buildHouse(g.parent, lm.x, lm.z, 0.7, 0xe8d3ae, 0x6e4a2c, 1.25);
      var wheel = new THREE.Group();
      wheel.position.set(11, 6, 2);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.55, 8, 18), mat(0x77522f));
      rim.castShadow = true; wheel.add(rim);
      for (var i = 0; i < 6; i++) {
        var spoke = box(wheel, 0.6, 10.4, 0.6, 0x8a6238, 0, 0, 0);
        spoke.rotation.z = i * Math.PI / 3;
      }
      g.add(wheel);
      EV.animated.push({ object: wheel, kind: 'sawwheel' });
      for (var l = 0; l < 8; l++) {
        var log = cyl(g, 1.1, 1.1, 11, 0x9a6e42, -14 + (l % 4) * 2.6, 1.2 + Math.floor(l / 4) * 2.2, 10, 8);
        log.rotation.z = Math.PI / 2;
      }
    },
    shrine: function (g) {
      cyl(g, 1.1, 1.4, 17, 0xb8402c, -7, 8.5, 0, 9);
      cyl(g, 1.1, 1.4, 17, 0xb8402c, 7, 8.5, 0, 9);
      box(g, 22, 1.8, 2.2, 0xb8402c, 0, 17.6, 0);
      box(g, 17, 1.3, 1.7, 0xa83624, 0, 13.8, 0);
      box(g, 1.3, 4.4, 1.3, 0xb8402c, 0, 15.6, 0);
      cyl(g, 2.2, 2.8, 3.4, 0x8a7a68, 0, 1.7, 7, 9);
      ball(g, 1.15, 0xff8a3d, 0, 4.4, 7).material =
        new THREE.MeshBasicMaterial({ color: 0xffa03d });
    },
    farm: function (g, lm) {
      buildHouse(g.parent, lm.x - 8, lm.z - 6, 0.4, 0xb8502f, 0x6e4a2c, 1.3);
      for (var r = 0; r < 6; r++) {
        box(g, 42, 0.7, 3.2, r % 2 ? 0xd9a441 : 0x7fae3d, 8, 0.5, -14 + r * 6.4);
      }
      for (var f = 0; f < 9; f++) {
        box(g, 0.5, 2.6, 0.5, 0x8a6238, -16 + f * 6, 1.3, 24);
      }
      box(g, 50, 0.45, 0.45, 0x8a6238, 8, 2.1, 24);
      cyl(g, 3, 3.6, 15, 0xc4b498, -24, 7.5, -14, 10);
      cone(g, 4.2, 4, 0xb8502f, -24, 17, -14, 10);
    },
    ropebridge: function (g) {
      // Planks sag across the canyon on two rope lines, posts at both rims.
      var span = 96, steps = 26;
      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        var x = -span / 2 + t * span;
        var sag = Math.sin(t * Math.PI) * -7;
        var y = 15 + sag;
        box(g, 3.2, 0.45, 6.4, 0xa87e4e, x, y, 0);
        if (i % 2 === 0) {
          box(g, 0.35, 3.6, 0.35, 0x77522f, x, y + 1.8, -3);
          box(g, 0.35, 3.6, 0.35, 0x77522f, x, y + 1.8, 3);
        }
      }
      [-span / 2 - 3, span / 2 + 3].forEach(function (x) {
        cyl(g, 0.9, 1.2, 19, 0x5d422a, x, 9.5, -3.6, 7);
        cyl(g, 0.9, 1.2, 19, 0x5d422a, x, 9.5, 3.6, 7);
        box(g, 1.2, 1.2, 9.4, 0x5d422a, x, 18.6, 0);
      });
    },
    belltower: function (g, lm) {
      box(g, 9, 34, 9, 0xd8c4a0, 0, 17, 0);
      box(g, 11, 3, 11, 0xb8a88e, 0, 35.5, 0);
      cone(g, 8.6, 9, 0x2d7ea6, 0, 41.5, 0, 4).rotation.y = Math.PI / 4;
      var bell = cyl(g, 1, 2.6, 4, 0xd9a441, 0, 31.5, 4.8, 12);
      bell.material = new THREE.MeshPhongMaterial({ color: 0xd9a441, shininess: 90 });
      box(g, 3.4, 5.4, 0.4, 0x5d3d22, 0, 2.7, 4.6);
      box(g, 2, 3, 0.4, 0xffd98a, 0, 22, 4.6);
      EV.colliders.push({ x: lm.x, z: lm.z, r: 7.4 });
    }
  };

  function buildAllLandmarks(scene) {
    EV.LANDMARKS.forEach(function (lm) {
      var g = new THREE.Group();
      g.position.set(lm.x, groundY(lm.x, lm.z), lm.z);
      g.name = 'landmark-' + lm.name;
      scene.add(g);
      var builder = BUILDERS[lm.kind];
      if (builder) builder(g, lm);
      // A carved name stone at every landmark, so arrival feels discovered.
      var stone = box(g, 5.4, 3.2, 1, 0x9a8a72, 10, 1.6, 12, -0.6);
      stone.rotation.x = -0.12;
      // A signpost where the road meets the landmark, boards pointing
      // along each road out of here: navigation you can read in the world.
      var sign = new THREE.Group();
      sign.position.set(lm.x - 14, groundY(lm.x - 14, lm.z - 12), lm.z - 12);
      cyl(sign, 0.28, 0.38, 6.4, 0x5d422a, 0, 3.2, 0, 7);
      EV.roadNeighbours(lm.id).slice(0, 3).forEach(function (nextId, bi) {
        var n = EV.LANDMARKS[nextId];
        var board = box(sign, 4.6, 0.95, 0.28, bi % 2 ? 0xa87e4e : 0x8a6238, 0, 5.6 - bi * 1.25, 0);
        board.rotation.y = Math.atan2(n.x - lm.x, n.z - lm.z) + Math.PI / 2;
        board.position.x = Math.sin(board.rotation.y) * 1.4;
        board.position.z = Math.cos(board.rotation.y) * 1.4;
      });
      scene.add(sign);
      if (lm.beacon) buildBeacon(scene, lm);
      buildLamp(scene, lm.x + 16, lm.z - 10);
      buildLamp(scene, lm.x - 15, lm.z + 13);
    });
  }

  // ---- villagers who wander their home landmark and greet you by name
  function buildVillagers(scene) {
    var homes = [8, 8, 14, 14, 21, 10, 17, 8, 21, 23, 10, 14];
    var coats = [0xb8502f, 0x2d7ea6, 0x2e6b4f, 0xd9a441, 0x8a4a6e, 0x37586e];
    EV.villagers = EV.NPC_NAMES.map(function (name, i) {
      var home = EV.LANDMARKS[homes[i]];
      var g = new THREE.Group();
      var coat = coats[i % coats.length];
      cyl(g, 0.85, 1.25, 2.9, coat, 0, 1.85, 0, 9);
      ball(g, 0.78, 0xf0c8a0, 0, 3.95, 0);
      cone(g, 1.15, 1.1, coat, 0, 4.85, 0, 9);
      box(g, 0.55, 1.9, 0.55, coat, -1.25, 2.3, 0);
      box(g, 0.55, 1.9, 0.55, coat, 1.25, 2.3, 0);
      var x = home.x + (rand() - 0.5) * 44, z = home.z + (rand() - 0.5) * 44;
      g.position.set(x, groundY(x, z), z);
      g.name = 'villager-' + name;
      scene.add(g);
      return { name: name, group: g, home: home, tx: x, tz: z, wait: rand() * 4, phase: rand() * 9 };
    });
  }

  // ---- birds circling the thermals, pure horizon life
  function buildBirdFlocks(scene) {
    EV.birdFlocks = [];
    var centres = [[-300, -300], [350, -350], [-450, 350], [250, 350], [0, -80]];
    centres.forEach(function (c, fi) {
      var flock = new THREE.Group();
      for (var i = 0; i < 7; i++) {
        var bird = new THREE.Group();
        var wingL = box(bird, 2.6, 0.14, 0.9, 0x2c3440, -1.4, 0, 0);
        var wingR = box(bird, 2.6, 0.14, 0.9, 0x2c3440, 1.4, 0, 0);
        wingL.castShadow = wingR.castShadow = false;
        bird.position.set((i % 3) * 7 - 7, (i % 2) * 3, Math.floor(i / 3) * 8 - 8);
        bird.userData.wings = [wingL, wingR];
        flock.add(bird);
      }
      flock.position.set(c[0], 150 + fi * 14, c[1]);
      scene.add(flock);
      EV.birdFlocks.push({ group: flock, cx: c[0], cz: c[1], radius: 90 + fi * 26, phase: fi * 1.7 });
    });
  }

  EV.buildProps = function (scene) {
    scatterVegetation(scene);
    buildAllLandmarks(scene);
    buildVillagers(scene);
    buildBirdFlocks(scene);
  };
})();
