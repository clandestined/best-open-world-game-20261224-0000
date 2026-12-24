// Embervale main loop: weighted movement on foot and by wind-cart, a
// following camera that frames the horizon, day cycle and task flow.
(function () {
  'use strict';
  var EV = window.EV;

  var canvas = document.getElementById('game');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0e8, 420, 2100);
  var camera = new THREE.PerspectiveCamera(58, 1, 0.5, 4200);

  var sun = new THREE.DirectionalLight(0xfff2d8, 1.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
  sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
  sun.shadow.camera.far = 1400;
  scene.add(sun); scene.add(sun.target);
  var hemi = new THREE.HemisphereLight(0xbfe0f2, 0x6e7a52, 0.58);
  scene.add(hemi);

  scene.add(EV.buildWaterAndSky());
  scene.add(EV.buildTerrainMesh());
  scene.add(EV.buildRoadRibbons());
  EV.buildProps(scene);
  EV.buildRelicGlows(scene);

  var traveler = EV.buildTraveler();
  scene.add(traveler);
  var cart = EV.buildWindCart();
  scene.add(cart);

  // Gold route markers standing in the world along the plotted road.
  var routeMarkers = new THREE.Group();
  routeMarkers.name = 'plotted-route-markers';
  scene.add(routeMarkers);
  var markerMat = new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.85 });

  // Dust pool for footsteps and cart wheels.
  var DUST_N = 240;
  var dustPos = new Float32Array(DUST_N * 3);
  var dustVel = new Float32Array(DUST_N * 3);
  var dustLife = new Float32Array(DUST_N);
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xe8d8b0, size: 2.3, transparent: true, opacity: 0.7, depthWrite: false }));
  dust.frustumCulled = false;
  scene.add(dust);
  var dustCursor = 0;
  function puffDust(x, y, z, spread, up) {
    for (var i = 0; i < 3; i++) {
      var j = dustCursor; dustCursor = (dustCursor + 1) % DUST_N;
      dustPos[j * 3] = x + (Math.random() - 0.5) * spread;
      dustPos[j * 3 + 1] = y + Math.random() * 0.7;
      dustPos[j * 3 + 2] = z + (Math.random() - 0.5) * spread;
      dustVel[j * 3] = (Math.random() - 0.5) * 2.4;
      dustVel[j * 3 + 1] = up + Math.random() * 1.6;
      dustVel[j * 3 + 2] = (Math.random() - 0.5) * 2.4;
      dustLife[j] = 0.9;
    }
  }

  var player = {
    x: EV.START.x, z: EV.START.z, y: 0, vy: 0,
    heading: EV.START.heading, speed: 0, hp: 100, stamina: 100,
    mounted: false, grounded: true, stepAcc: 0, exhausted: false
  };
  var cartState = { x: EV.START.x + 14, z: EV.START.z + 8, heading: 0.9, speed: 0 };
  var cam = { yaw: EV.START.heading, pitch: 0.36, dist: 34 };
  var clock = { day: 1, hour: 9.2 };
  var route = null, routeTimer = 0, mapOpen = false;
  var time = 0, greetCooldown = 0;
  EV.gameStarted = false;

  function dirOf(heading) { return { x: Math.sin(heading), z: -Math.cos(heading) }; }
  function groundAt(x, z) { return EV.heightAt(x, z); }

  function routeTargetId() {
    var task = EV.activeTask();
    if (!task) return null;
    if (task.kind === 'delivery' && EV.quest.carrying !== task.id) return task.from;
    return task.target;
  }

  function refreshRoute() {
    var targetId = routeTargetId();
    if (targetId === null) { route = null; routeMarkers.clear(); return; }
    route = EV.plotRoute(player.x, player.z, targetId);
    routeMarkers.clear();
    for (var i = 3; i < route.points.length - 1; i += 3) {
      var p = route.points[i];
      var m = new THREE.Mesh(new THREE.OctahedronGeometry(0.95), markerMat);
      m.position.set(p.x, groundAt(p.x, p.z) + 2.6, p.z);
      routeMarkers.add(m);
    }
  }

  function announceTask(task, next) {
    if (task.kind === 'delivery' && EV.quest.parcelDeadline) {
      var nowHours = clock.day * 24 + clock.hour;
      if (nowHours <= EV.quest.parcelDeadline) {
        EV.quest.xp += 50;
        setTimeout(function () { EV.showToast('Delivered in time: +50 XP bonus.', 3); }, 500);
      } else {
        EV.quest.xp = Math.max(0, EV.quest.xp - 30);
        setTimeout(function () { EV.showToast('Delivered late: -30 XP. The road was faster.', 3); }, 500);
      }
      EV.quest.parcelDeadline = 0;
    }
    if (task.kind === 'beacon') EV.soundBeacon(); else EV.soundTaskDone();
    EV.showToast('Task complete: ' + task.title +
      '  (' + EV.quest.doneCount + ' / ' + EV.TASKS.length + ')', 4.2);
    if (next) {
      setTimeout(function () {
        EV.showBanner('NEXT TASK', next.title.toUpperCase(), 2.6);
      }, 900);
    }
    refreshRoute();
    EV.refreshJournal();
  }
  EV.onDiscover = function (lm) {
    EV.soundDiscover();
    EV.showToast('Discovered: ' + lm.name + ' · ' + lm.district + '  (+25 XP)', 3.6);
  };
  EV.onFestival = function () {
    EV.showBanner('EMBER FESTIVAL', 'ALL 36 TASKS COMPLETE · THE VALLEY IS LIT', 7);
    EV.soundTaskDone();
  };

  function toggleMount() {
    if (player.mounted) {
      player.mounted = false;
      cartState.x = player.x; cartState.z = player.z;
      cartState.heading = player.heading; cartState.speed = 0;
      var d = dirOf(player.heading);
      player.x += d.x * 5; player.z += d.z * 5;
      var clamped = collide(player.x, player.z);
      player.x = clamped.x; player.z = clamped.z;
      player.speed = Math.abs(cartState.speed) * 0.45;
      EV.showToast('You hop down from the wind-cart.', 2.2);
    } else if (Math.hypot(player.x - cartState.x, player.z - cartState.z) < 13) {
      player.mounted = true;
      player.x = cartState.x; player.z = cartState.z;
      player.heading = cartState.heading;
      player.speed = cartState.speed;
      EV.soundMount();
      EV.showToast('Wind-cart: W sails, A/D steer, E hops down. Roads are fastest.', 3.4);
    }
  }

  EV.onKeyDown = function (code) {
    if (!EV.gameStarted) return;
    if (code === 'KeyM') {
      mapOpen = !mapOpen;
      document.getElementById('map-overlay').hidden = !mapOpen;
      if (mapOpen) { refreshRoute(); EV.drawWorldMap(player, route); EV.refreshJournal(); }
    }
    if (code === 'KeyP' && !mapOpen) {
      var names = Object.keys(EV.PHOTO_SCENES);
      EV.photoIndex = ((EV.photoIndex || -1) + 1) % names.length;
      applyShotScene(names[EV.photoIndex], true);
      EV.staging = false;
      EV.showToast('Photo mode: ' + names[EV.photoIndex] + ' viewpoint (P for next)', 2.6);
    }
    if (code === 'KeyE' && !mapOpen) {
      var offer = EV.interactOffer(player);
      if (offer && !offer.survey) {
        if (offer.pickup) {
          EV.quest.carrying = offer.task.id;
          var dueRoute = EV.plotRoute(player.x, player.z, offer.task.target);
          EV.quest.parcelDeadline = clock.day * 24 + clock.hour +
            dueRoute.metres / 1100;  // road pace with about 1.5x slack
          EV.showToast('Parcel aboard. Deliver it to ' +
            EV.LANDMARKS[offer.task.target].name + ' — road or shortcut?', 4);
          EV.soundDiscover();
          refreshRoute();
        } else {
          EV.completeTask(offer.task, announceTask);
        }
      } else {
        toggleMount();
      }
    }
    if (code === 'KeyF') EV.showToast('Lantern ' + (EV.lanternForced ? 'dimmed' : 'raised') + '.', 1.6),
      EV.lanternForced = !EV.lanternForced;
    if (code === 'KeyN') EV.showToast(EV.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  };

  // Fast travel: click a lit beacon on the parchment map.
  document.getElementById('world-map').addEventListener('click', function (e) {
    if (!mapOpen) return;
    var rect = e.target.getBoundingClientRect();
    var px = (e.clientX - rect.left) / rect.width * e.target.width;
    var py = (e.clientY - rect.top) / rect.height * e.target.height;
    var size = Math.min(e.target.width, e.target.height) - 52;
    var ox = (e.target.width - size) / 2, oy = (e.target.height - size) / 2;
    var wx = (px - ox) / size * EV.WORLD_HALF * 2 - EV.WORLD_HALF;
    var wz = (py - oy) / size * EV.WORLD_HALF * 2 - EV.WORLD_HALF;
    var best = null, bestD = 70;
    EV.LANDMARKS.forEach(function (lm) {
      if (!lm.beacon) return;
      var lit = EV.TASKS.some(function (t) {
        return t.kind === 'beacon' && t.target === lm.id && t.done;
      });
      if (!lit) return;
      var d = Math.hypot(wx - lm.x, wz - lm.z);
      if (d < bestD) { bestD = d; best = lm; }
    });
    if (best && EV.quest.carrying !== null) {
      EV.showToast('Parcel aboard: fast travel would break the delivery. Ride it there.', 3.6);
      return;
    }
    if (best) {
      player.x = best.x + 16; player.z = best.z + 14; player.speed = 0;
      cartState.x = player.x + 9; cartState.z = player.z + 7; cartState.speed = 0;
      if (player.mounted) { cartState.x = player.x; cartState.z = player.z; }
      mapOpen = false;
      document.getElementById('map-overlay').hidden = true;
      EV.showBanner(best.name.toUpperCase(), 'FAST TRAVEL · LIT BEACON', 2.6);
      refreshRoute();
    }
  });

  function collide(x, z) {
    var hit = false;
    function pushOut(c) {
      var dx = x - c.x, dz = z - c.z;
      var d = Math.hypot(dx, dz);
      if (d < c.r && d > 0.001) {
        x = c.x + dx / d * c.r;
        z = c.z + dz / d * c.r;
        hit = true;
      }
    }
    // Structures block you on the ground; a good jump clears low walls,
    // and trunks and boulders from the scatter grid are solid too.
    var airHeight = player.y - groundAt(x, z);
    if (airHeight < 5.5) {
      for (var i = 0; i < EV.colliders.length; i++) pushOut(EV.colliders[i]);
    }
    if (airHeight < 1.8) {   // a jump (apex 2.2 m) clears trunks and boulders
      var cx = Math.round(x / 24), cz = Math.round(z / 24);
      for (var gx = -1; gx <= 1; gx++) {
        for (var gz = -1; gz <= 1; gz++) {
          var cell = EV.propColliders[(cx + gx) + ':' + (cz + gz)];
          if (cell) cell.forEach(pushOut);
        }
      }
    }
    collide.hit = hit;
    var lim = EV.WORLD_HALF - 18;
    x = Math.max(-lim, Math.min(lim, x));
    z = Math.max(-lim, Math.min(lim, z));
    return { x: x, z: z };
  }

  function stepOnFoot(dt, axes) {
    var camDir = dirOf(cam.yaw);
    var right = { x: Math.cos(cam.yaw), z: Math.sin(cam.yaw) };
    var mx = camDir.x * axes.forward + right.x * axes.strafe;
    var mz = camDir.z * axes.forward + right.z * axes.strafe;
    var mag = Math.hypot(mx, mz);
    var ground = groundAt(player.x, player.z);
    // Standing on the causeway plank is not swimming, even over deep water.
    var inWater = ground < EV.WATER_LEVEL - 0.4 &&
      EV.surfaceAt(player.x, player.z) < EV.WATER_LEVEL;
    var slope = EV.slopeAt(player.x, player.z);
    if (player.stamina <= 0) player.exhausted = true;
    if (player.exhausted && player.stamina > 50) player.exhausted = false;
    var wantSprint = axes.sprint && !player.exhausted && player.stamina > 0 && mag > 0;
    var topSpeed = inWater ? 3.4 : (wantSprint ? 12.6 : 7.6);
    // Feet obey the mountain too: steep rock slows a climb to a scramble,
    // so the road and the cart keep their reason to exist.
    topSpeed *= slope > 1.0 ? 0.18
      : slope > 0.55 ? Math.max(0.3, 1 - (slope - 0.55) * 1.1)
      : Math.max(0.55, 1 - slope * 0.18);
    if (mag > 0) {
      mx /= mag; mz /= mag;
      var targetHeading = Math.atan2(mx, -mz);
      var turn = ((targetHeading - player.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.heading += turn * Math.min(1, dt * 9);
      player.speed += (topSpeed - player.speed) * Math.min(1, dt * 3.4);
      if (wantSprint) player.stamina = Math.max(0, player.stamina - dt * 11);
      else player.stamina = Math.min(100, player.stamina + dt * (player.exhausted ? 4 : 9));
    } else {
      player.speed += (0 - player.speed) * Math.min(1, dt * 5.5);
      player.stamina = Math.min(100, player.stamina + dt * 13);
    }
    var d = dirOf(player.heading);
    var nx = player.x + d.x * player.speed * dt;
    var nz = player.z + d.z * player.speed * dt;
    // Steep rock refuses: slide along it instead of climbing the volcano wall.
    if (groundAt(nx, nz) - ground > 3.4 && player.grounded) {
      player.speed *= 0.55;
      nx = player.x; nz = player.z;
    }
    var fixed = collide(nx, nz);
    player.x = fixed.x; player.z = fixed.z;
    if (axes.jump && player.grounded) {
      player.vy = 11.5; player.grounded = false; EV.soundJump();
    }
    player.vy -= 30 * dt;
    player.y += player.vy * dt;
    var floor = EV.surfaceAt(player.x, player.z);
    if (player.y <= floor) {
      if (!player.grounded && player.vy < -7) { EV.soundLand(); puffDust(player.x, floor + 0.4, player.z, 4, 1.4); }
      if (!player.grounded && player.vy < -17) {
        var hurt = Math.round((-player.vy - 17) * 1.6);
        player.hp = Math.max(12, player.hp - hurt);
        EV.showToast('Hard landing: -' + hurt + ' HP. The valley is not soft.', 3);
      }
      player.y = floor; player.vy = 0; player.grounded = true;
    }
    if (player.speed > 1.5 && player.grounded) {
      player.stepAcc += player.speed * dt;
      if (player.stepAcc > 3.4) {
        player.stepAcc = 0;
        EV.soundStep(wantSprint);
        puffDust(player.x, player.y + 0.3, player.z, 2.2, 0.8);
      }
    }
  }

  function stepCart(dt, axes) {
    var ground = groundAt(player.x, player.z);
    var slope = EV.slopeAt(player.x, player.z);
    var inWater = ground < EV.WATER_LEVEL - 0.4;
    var onRoad = EV.isOnRoad(player.x, player.z);
    var topSpeed = inWater && !onRoad ? 4
      : (onRoad ? 17.5 : 10.5) - Math.max(0, slope - 0.25) * 11;
    topSpeed = Math.max(3.2, topSpeed);
    if (axes.forward > 0) player.speed += dt * 6.2;
    else if (axes.forward < 0) player.speed -= dt * (player.speed > 0.5 ? 13 : 4.5);
    else player.speed -= player.speed * dt * 0.55;
    player.speed = Math.max(-5.5, Math.min(topSpeed, player.speed));
    var steer = axes.strafe * Math.min(1, Math.abs(player.speed) / 7) * 1.25;
    player.heading += steer * dt * (player.speed < 0 ? -1 : 1);
    var d = dirOf(player.heading);
    var nx = player.x + d.x * player.speed * dt;
    var nz = player.z + d.z * player.speed * dt;
    var aheadSlope = (groundAt(player.x + d.x * 9, player.z + d.z * 9) -
      groundAt(player.x - d.x * 9, player.z - d.z * 9)) / 18;
    if (aheadSlope > 0.85 && player.speed > 0) {
      player.speed = Math.max(0, player.speed - dt * 20);
      if (Math.random() < dt * 0.5) {
        EV.showToast('Too steep for the wind-cart. Find the road, or go on foot.', 2.4);
      }
    }
    var fixed = collide(nx, nz);
    player.x = fixed.x; player.z = fixed.z;
    if (collide.hit && Math.abs(player.speed) > 7 && !player.crashCooldown) {
      EV.showToast('Crash! The cart shudders to a halt.', 2.2);
      EV.soundLand();
      player.speed *= 0.18;
      player.crashCooldown = 1.2;
    } else if (collide.hit) {
      player.speed *= 0.92;
    }
    if (player.crashCooldown > 0) player.crashCooldown -= dt;
    player.y = EV.surfaceAt(player.x, player.z);
    player.grounded = true;
    cartState.x = player.x; cartState.z = player.z;
    cartState.heading = player.heading; cartState.speed = player.speed;
    if (Math.abs(player.speed) > 4) {
      puffDust(player.x - d.x * 3, player.y + 0.5, player.z - d.z * 3, 3.4, 1.8);
    }
    player.stamina = Math.min(100, player.stamina + dt * 10);
  }

  function syncMeshes(dt) {
    var d = dirOf(player.heading);
    if (player.mounted) {
      cart.position.set(player.x, player.y, player.z);
      cart.rotation.y = Math.atan2(d.x, d.z);
      var slopePitch = (groundAt(player.x + d.x * 6, player.z + d.z * 6) -
        groundAt(player.x - d.x * 6, player.z - d.z * 6)) / 12;
      cart.rotation.x = -Math.atan(slopePitch) * 0.8;
      cart.rotation.z = THREE.MathUtils.clamp(-EV.moveAxes().strafe * player.speed * 0.006, -0.09, 0.09);
      EV.cartWheels.forEach(function (w) { w.rotation.x += player.speed * dt / 1.9; });
      EV.cartSail.rotation.y = Math.sin(time * 2.6) * 0.05 + player.speed * 0.004;
      traveler.position.set(player.x - d.x * 1.7, player.y + 2.9, player.z - d.z * 1.7);
      traveler.rotation.y = Math.atan2(d.x, d.z);
      EV.animateTraveler(0, dt, time, false);
      EV.limbs.armL.rotation.x = -0.9; EV.limbs.armR.rotation.x = -0.9;
      EV.travelerBody.position.y = Math.sin(time * 9) * 0.07 * Math.min(1, Math.abs(player.speed) / 10);
    } else {
      traveler.position.set(player.x, player.y, player.z);
      traveler.rotation.y = Math.atan2(d.x, d.z);
      EV.animateTraveler(player.speed, dt, time, !player.grounded);
      var cd = dirOf(cartState.heading);
      cart.position.set(cartState.x, groundAt(cartState.x, cartState.z), cartState.z);
      cart.rotation.y = Math.atan2(cd.x, cd.z);
      cart.rotation.x = 0; cart.rotation.z = 0;
    }
    // Camera: drag look, wheel zoom, gentle lag so movement has weight.
    cam.yaw -= EV.input.lookDX * 0.0052;
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + EV.input.lookDY * 0.004, 0.06, 1.15);
    cam.dist = THREE.MathUtils.clamp(cam.dist + EV.input.zoomDelta * 4, 15, 64);
    EV.input.lookDX = 0; EV.input.lookDY = 0; EV.input.zoomDelta = 0;
    var cd2 = dirOf(cam.yaw);
    var camX = player.x - cd2.x * Math.cos(cam.pitch) * cam.dist;
    var camZ = player.z - cd2.z * Math.cos(cam.pitch) * cam.dist;
    var camY = player.y + 5 + Math.sin(cam.pitch) * cam.dist;
    camY = Math.max(camY, groundAt(camX, camZ) + 3.2);
    camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 7));
    camera.lookAt(player.x + cd2.x * 13, player.y + 5.2, player.z + cd2.z * 13);
    var fov = 58 + (player.mounted ? Math.abs(player.speed) * 0.55 : player.speed * 0.22);
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
      camera.updateProjectionMatrix();
    }
  }

  function tickDayCycle(dt) {
    clock.hour += dt / 95;                       // a game day in about 38 minutes
    if (clock.hour >= 24) { clock.hour -= 24; clock.day++; }
    var sunAngle = (clock.hour - 6) / 12 * Math.PI;   // 06:00 east, 18:00 west
    var elevation = Math.sin(sunAngle);
    var azimuth = Math.cos(sunAngle);
    sun.position.set(player.x + azimuth * 700, Math.max(40, elevation * 760),
      player.z - 320);
    sun.target.position.set(player.x, player.y, player.z);
    var dayness = THREE.MathUtils.clamp(elevation * 1.6 + 0.25, 0.08, 1);
    var duskness = Math.max(0, 1 - Math.abs(elevation) * 2.6);
    sun.intensity = 0.25 + dayness * 1.05;
    sun.color.setHSL(0.1 - duskness * 0.045, 0.75, 0.72 - duskness * 0.1);
    hemi.intensity = 0.34 + dayness * 0.45;
    scene.fog.color.setHSL(0.58 - duskness * 0.42, 0.42, 0.32 + dayness * 0.42);
    if (EV.skyMaterial) {
      EV.skyMaterial.uniforms.top.value.setHSL(0.6 - duskness * 0.08, 0.62, 0.24 + dayness * 0.34);
      EV.skyMaterial.uniforms.horizon.value.setHSL(0.09, 0.42 + duskness * 0.3, 0.5 + dayness * 0.28);
    }
    var lanternOn = EV.lanternForced || dayness < 0.55;
    EV.lanternLight.intensity += ((lanternOn ? 1.5 : 0) - EV.lanternLight.intensity) * dt * 4;
    if (EV.windGain) EV.windGain.gain.value = 0.1 + Math.abs(player.speed) * 0.008;
  }

  function tickWorldLife(dt) {
    EV.animated.forEach(function (a) {
      if (a.kind === 'windmill') a.object.rotation.z += dt * 0.85;
      else if (a.kind === 'lighthouse') a.object.rotation.y += dt * 0.42;
      else if (a.kind === 'sawwheel') a.object.rotation.z += dt * 1.4;
      else if (a.kind === 'boat') {
        a.object.position.y = EV.WATER_LEVEL + 0.4 + Math.sin(time * 1.3 + a.phase) * 0.32;
        a.object.rotation.z = Math.sin(time * 1.1 + a.phase) * 0.045;
      } else if (a.kind === 'waterfall') {
        a.object.material.opacity = 0.62 + Math.sin(time * 6) * 0.12;
      } else if (a.kind === 'lava') {
        a.object.material.color.setHSL(0.045, 1, 0.5 + Math.sin(time * 2.2) * 0.07);
      }
    });
    EV.villagers.forEach(function (v) {
      var dx = v.tx - v.group.position.x, dz = v.tz - v.group.position.z;
      var dist = Math.hypot(dx, dz);
      if (dist < 2 || v.wait > 6) {
        v.wait = 0;
        v.tx = v.home.x + (Math.random() - 0.5) * 52;
        v.tz = v.home.z + (Math.random() - 0.5) * 52;
      } else {
        v.wait += dt;
        var sp = 2.6;
        v.group.position.x += dx / dist * sp * dt;
        v.group.position.z += dz / dist * sp * dt;
        v.group.rotation.y = Math.atan2(dx, dz);
        v.group.position.y = groundAt(v.group.position.x, v.group.position.z) +
          Math.abs(Math.sin(time * 6 + v.phase)) * 0.16;
      }
      if (greetCooldown <= 0 && EV.gameStarted && !EV.staging &&
          Math.hypot(player.x - v.group.position.x, player.z - v.group.position.z) < 11) {
        greetCooldown = 14;
        EV.showToast(v.name + ': "Roads are fast, ' +
          (player.mounted ? 'sailor' : 'traveler') + '. Shortcuts are honest."', 3.6);
      }
    });
    greetCooldown -= dt;
    EV.birdFlocks.forEach(function (f) {
      var a = time * 0.045 + f.phase;
      f.group.position.x = f.cx + Math.cos(a) * f.radius;
      f.group.position.z = f.cz + Math.sin(a) * f.radius;
      f.group.rotation.y = -a;
      f.group.children.forEach(function (bird, i) {
        var flap = Math.sin(time * 9 + i * 1.3) * 0.65;
        bird.userData.wings[0].rotation.z = flap;
        bird.userData.wings[1].rotation.z = -flap;
      });
    });
    if (EV.cloudGroup) {
      EV.cloudGroup.position.x = (time * 2.2) % 240 - 120;
    }
    if (EV.waterMesh) EV.waterMesh.position.y = EV.WATER_LEVEL + Math.sin(time * 0.8) * 0.14;
    Object.keys(EV.relicMeshes).forEach(function (id) {
      var r = EV.relicMeshes[id];
      if (r.gem.visible) {
        r.gem.rotation.y += dt * 2.2;
        r.gem.position.y = groundAt(r.x, r.z) + 3.2 + Math.sin(time * 2.6 + Number(id)) * 0.55;
      }
    });
    Object.keys(EV.beaconMeshes).forEach(function (id) {
      var b = EV.beaconMeshes[id];
      if (b.flame.visible) {
        b.flame.scale.set(1 + Math.sin(time * 11) * 0.16, 1 + Math.sin(time * 13) * 0.22, 1);
        b.beam.material.opacity = 0.13 + Math.sin(time * 2.4) * 0.035;
      }
    });
    routeMarkers.children.forEach(function (m, i) {
      m.rotation.y += dt * 2.4;
      m.position.y += Math.sin(time * 3 + i) * dt * 0.7;
    });
    for (var j = 0; j < DUST_N; j++) {
      if (dustLife[j] <= 0) { dustPos[j * 3 + 1] = -60; continue; }
      dustLife[j] -= dt;
      dustPos[j * 3] += dustVel[j * 3] * dt;
      dustPos[j * 3 + 1] += dustVel[j * 3 + 1] * dt;
      dustPos[j * 3 + 2] += dustVel[j * 3 + 2] * dt;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  function stepGame(dt) {
    time += dt;
    var axes = EV.moveAxes();
    if (EV.gameStarted && !mapOpen) {
      if (player.mounted) stepCart(dt, axes); else stepOnFoot(dt, axes);
      EV.checkQuestProximity(player, announceTask);
      player.hp = Math.min(100, player.hp + dt * 0.55);
      var surveyTask = EV.activeTask();
      if (surveyTask && surveyTask.kind === 'survey') {
        var st = EV.LANDMARKS[surveyTask.target];
        if (Math.hypot(player.x - st.x, player.z - st.z) < 22) {
          // Eight compass sectors must actually be looked at; wiggling
          // the mouse back and forth in one direction proves nothing.
          var sector = Math.floor(((cam.yaw % (Math.PI * 2)) + Math.PI * 2) /
            (Math.PI / 4)) % 8;
          EV.quest.surveySectors[sector] = true;
          if (Object.keys(EV.quest.surveySectors).length >= 8) {
            EV.quest.surveySectors = {};
            EV.completeTask(surveyTask, announceTask);
          }
        }
      }
    }
    routeTimer -= dt;
    if (routeTimer <= 0) { routeTimer = 1.4; refreshRoute(); }
    syncMeshes(dt);
    tickDayCycle(dt);
    tickWorldLife(dt);
    EV.tickHudTimers(dt);
    EV.tickTheme(dt);
    var offer = EV.gameStarted ? EV.interactOffer(player) : null;
    if (!offer && EV.gameStarted && !player.mounted &&
        Math.hypot(player.x - cartState.x, player.z - cartState.z) < 13) {
      offer = { label: 'Press E — mount the wind-cart' };
    }
    if (!offer && player.mounted) offer = { label: 'E hops down · M opens the map' };
    EV.setInteractPrompt(offer ? offer.label : null);
    EV.refreshHud(player, clock);
    EV.drawMinimap(player, route, time);
    if (mapOpen) EV.drawWorldMap(player, route);
  }
  EV.stepGame = stepGame;

  function applyShotScene(name, forPhoto) {
    var s = EV.PHOTO_SCENES[name];
    if (!s) return;
    EV.gameStarted = true;
    document.getElementById('title-card').hidden = true;
    player.x = s.player.x; player.z = s.player.z;
    player.heading = s.player.heading;
    player.y = groundAt(player.x, player.z);
    player.speed = s.speed || 0;
    player.mounted = !!s.mounted;
    cam.yaw = s.cameraYaw; cam.pitch = s.cameraPitch; cam.dist = s.cameraDist;
    clock.hour = s.hour;
    if (s.cartAt) {
      cartState.x = s.cartAt.x; cartState.z = s.cartAt.z;
      cartState.heading = s.cartAt.heading;
    }
    if (s.mounted) {
      cartState.x = player.x; cartState.z = player.z;
      cartState.heading = player.heading;
    }
    // Complete the staged tasks for real, so counters and beams agree.
    var doneIds = forPhoto ? [] : Array.isArray(s.doneTasks) ? s.doneTasks
      : Array.from({ length: s.doneTasks || 0 }, function (_, i) { return i; });
    doneIds.forEach(function (id) { EV.completeTask(EV.TASKS[id], null); });
    (s.litBeacons || []).forEach(function (id) { EV.setBeaconLit(id, true); });
    EV.LANDMARKS.forEach(function (lm) {
      if (Math.hypot(player.x - lm.x, player.z - lm.z) < 420) {
        EV.quest.discovered[lm.id] = true;
      }
    });
    if (s.carrying && !forPhoto) {
      var active = EV.activeTask();
      if (active) EV.quest.carrying = active.id;
    }
    refreshRoute();
    if (s.openMap && !forPhoto) {
      mapOpen = true;
      document.getElementById('map-overlay').hidden = false;
      EV.refreshJournal();
    }
    if (s.banner && !forPhoto) EV.showBanner(s.banner[0], s.banner[1], 30);
    if (EV.villagers && EV.villagers[2]) {
      var companion = EV.villagers[2];
      var side = dirOf(s.player.heading + Math.PI / 2);
      companion.group.position.set(player.x + side.x * 7,
        groundAt(player.x + side.x * 7, player.z + side.z * 7),
        player.z + side.z * 7);
      companion.tx = companion.group.position.x;
      companion.tz = companion.group.position.z;
    }
    // Settle camera and HUD in one frame, then hold the pose for the shutter.
    if (s.mounted) EV.keys.KeyW = true;
    for (var f = 0; f < 24; f++) stepGame(1 / 30);
    EV.keys = {};
    if (s.banner && !forPhoto) EV.showBanner(s.banner[0], s.banner[1], 30);
    document.getElementById('controls-hint').textContent =
      'WASD move · SHIFT sprint · E mount / interact · M world map';
    window.__shotReady = name;
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  document.getElementById('start-button').addEventListener('click', function () {
    EV.gameStarted = true;
    document.getElementById('title-card').hidden = true;
    EV.ensureAudio();
    EV.showBanner('EMBERVALE', '9 DISTRICTS · 24 LANDMARKS · 36 TASKS', 3.4);
    refreshRoute();
  });

  player.y = groundAt(player.x, player.z);
  camera.position.set(player.x - 20, player.y + 22, player.z + 30);
  refreshRoute();
  EV.refreshJournal();
  if (EV.pendingShot) applyShotScene(EV.pendingShot);

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!EV.staging) stepGame(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // Probe surface for playtests: real state, real stepping, no shortcuts.
  window.__embervale = {
    scope: EV.SCOPE,
    placed: EV.placedCounts,
    state: function () {
      return {
        x: Math.round(player.x), z: Math.round(player.z),
        heading: Number(player.heading.toFixed(2)),
        speed: Number(player.speed.toFixed(2)),
        mounted: player.mounted, stamina: Math.round(player.stamina),
        district: EV.districtAt(player.x, player.z).name,
        hour: Number(clock.hour.toFixed(2)),
        tasksDone: EV.quest.doneCount, beaconsLit: EV.quest.beaconsLit,
        activeTask: EV.activeTask() ? EV.activeTask().title : null,
        routeMetres: route ? route.metres : null,
        discovered: Object.keys(EV.quest.discovered).length
      };
    },
    simulate: function (seconds, codes) {
      EV.gameStarted = true;
      document.getElementById('title-card').hidden = true;
      EV.keys = {};
      (codes || []).forEach(function (c) { EV.keys[c] = true; });
      var steps = Math.round(seconds * 30);
      for (var i = 0; i < steps; i++) stepGame(1 / 30);
      EV.keys = {};
      return this.state();
    },
    pressE: function () { EV.onKeyDown('KeyE'); return this.state(); },
    teleport: function (x, z, heading) {
      player.x = x; player.z = z;
      if (heading !== undefined) { player.heading = heading; cam.yaw = heading; }
      player.y = groundAt(x, z); player.speed = 0;
      refreshRoute();
      return this.state();
    }
  };
})();
