// Quests: 36 tasks, a plotted road route to the active one, and the
// discovery system that rewards leaving the road.
(function () {
  'use strict';
  var EV = window.EV;

  EV.quest = {
    activeId: 0,
    carrying: null,          // delivery task id whose parcel is in the backpack
    doneCount: 0,
    beaconsLit: 0,
    discovered: {},          // landmark id -> true
    xp: 0,
    parcelDeadline: 0,       // game-clock hour the parcel is due
    surveyLook: 0            // radians of horizon scanned for a survey
  };

  function activeTask() {
    for (var i = 0; i < EV.TASKS.length; i++) {
      if (!EV.TASKS[i].done) { EV.quest.activeId = i; return EV.TASKS[i]; }
    }
    EV.quest.activeId = -1;
    return null;
  }
  EV.activeTask = activeTask;

  function nearestLandmark(x, z) {
    var best = 0, bestD = Infinity;
    EV.LANDMARKS.forEach(function (lm) {
      var d = Math.hypot(x - lm.x, z - lm.z);
      if (d < bestD) { bestD = d; best = lm.id; }
    });
    return best;
  }
  EV.nearestLandmark = nearestLandmark;

  // Dijkstra over the road graph, then sample each leg's S-curve so the gold
  // route on the map is the same road the player can actually drive.
  function plotRoute(fromX, fromZ, targetId) {
    var start = nearestLandmark(fromX, fromZ);
    var dist = {}, prev = {}, open = [start];
    EV.LANDMARKS.forEach(function (lm) { dist[lm.id] = Infinity; });
    dist[start] = 0;
    while (open.length) {
      open.sort(function (a, b) { return dist[a] - dist[b]; });
      var cur = open.shift();
      if (cur === targetId) break;
      EV.roadNeighbours(cur).forEach(function (next) {
        var a = EV.LANDMARKS[cur], b = EV.LANDMARKS[next];
        var w = Math.hypot(a.x - b.x, a.z - b.z);
        if (dist[cur] + w < dist[next]) {
          dist[next] = dist[cur] + w;
          prev[next] = cur;
          open.push(next);
        }
      });
    }
    var chain = [targetId];
    var node = targetId;
    while (node !== start && prev[node] !== undefined) {
      node = prev[node];
      chain.unshift(node);
    }
    var points = [{ x: fromX, z: fromZ }];
    // First leg goes to the nearest point ON a road, not cross-country to
    // the nearest landmark, so the gold line is a route you can follow.
    var nearRoad = null, nearRoadD = Infinity;
    EV.ROADS.forEach(function (edge) {
      var a2 = EV.LANDMARKS[edge[0]], b2 = EV.LANDMARKS[edge[1]];
      for (var k = 0; k <= 20; k++) {
        var rp = EV.roadPoint(a2, b2, k / 20);
        var rd = Math.hypot(rp.x - fromX, rp.z - fromZ);
        if (rd < nearRoadD) { nearRoadD = rd; nearRoad = rp; }
      }
    });
    if (nearRoad && nearRoadD > 24) points.push(nearRoad);
    for (var i = 0; i < chain.length - 1; i++) {
      var a = EV.LANDMARKS[chain[i]], b = EV.LANDMARKS[chain[i + 1]];
      for (var s = 1; s <= 14; s++) points.push(EV.roadPoint(a, b, s / 14));
    }
    var target = EV.LANDMARKS[targetId];
    points.push({ x: target.x, z: target.z });
    var metres = 0;
    for (var j = 1; j < points.length; j++) {
      metres += Math.hypot(points[j].x - points[j - 1].x, points[j].z - points[j - 1].z);
    }
    return { points: points, metres: Math.round(metres), chain: chain };
  }
  EV.plotRoute = plotRoute;

  // Relics glint in the world whether or not their task is active: noticing
  // one off-route and detouring is the discovery loop.
  EV.relicMeshes = {};
  function buildRelicGlows(scene) {
    EV.TASKS.forEach(function (task) {
      if (task.kind !== 'relic') return;
      var lm = EV.LANDMARKS[task.target];
      var x = lm.x + 18, z = lm.z - 14;
      var gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.7),
        new THREE.MeshBasicMaterial({ color: 0xffc460 }));
      gem.position.set(x, EV.heightAt(x, z) + 3.2, z);
      gem.name = 'relic-glow-' + task.id;
      scene.add(gem);
      var halo = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.6, 26, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffc460, transparent: true, opacity: 0.14,
          side: THREE.DoubleSide, depthWrite: false }));
      halo.position.set(x, EV.heightAt(x, z) + 15, z);
      scene.add(halo);
      EV.relicMeshes[task.id] = { gem: gem, halo: halo, x: x, z: z };
    });
  }
  EV.buildRelicGlows = buildRelicGlows;

  function completeTask(task, announce) {
    if (task.done) return;
    task.done = true;
    EV.quest.doneCount++;
    EV.quest.xp += task.kind === 'beacon' ? 120 : 60;
    if (task.kind === 'beacon') {
      EV.quest.beaconsLit++;
      EV.setBeaconLit(task.target, true);
    }
    if (task.kind === 'relic' && EV.relicMeshes[task.id]) {
      EV.relicMeshes[task.id].gem.visible = false;
      EV.relicMeshes[task.id].halo.visible = false;
    }
    if (EV.quest.carrying === task.id) EV.quest.carrying = null;
    var next = activeTask();
    if (announce) announce(task, next);
    if (EV.quest.doneCount === EV.TASKS.length && EV.onFestival) EV.onFestival();
  }
  EV.completeTask = completeTask;

  // What pressing E does here, or null. Main.js shows the prompt text.
  function interactOffer(player) {
    var task = activeTask();
    if (!task) return null;
    var target = EV.LANDMARKS[task.target];
    if (task.kind === 'beacon') {
      var b = EV.beaconMeshes[task.target];
      if (b && Math.hypot(player.x - b.x, player.z - b.z) < 13) {
        return { label: 'Press E — light the ' + target.name + ' beacon', task: task };
      }
    }
    if (task.kind === 'survey' &&
        Math.hypot(player.x - target.x, player.z - target.z) < 22) {
      var pct = Math.min(100, Math.round(EV.quest.surveyLook / (Math.PI * 1.6) * 100));
      return { label: pct > 0
        ? 'Surveying ' + target.name + ' — keep turning to scan the horizon (' + pct + '%)'
        : 'Drag the mouse to scan the whole horizon from ' + target.name,
        task: task, survey: true };
    }
    if (task.kind === 'delivery') {
      var from = EV.LANDMARKS[task.from];
      if (EV.quest.carrying !== task.id &&
          Math.hypot(player.x - from.x, player.z - from.z) < 20) {
        return { label: 'Press E — pick up the parcel at ' + from.name, task: task, pickup: true };
      }
      if (EV.quest.carrying === task.id &&
          Math.hypot(player.x - target.x, player.z - target.z) < 20) {
        return { label: 'Press E — deliver to ' + target.name, task: task };
      }
    }
    return null;
  }
  EV.interactOffer = interactOffer;

  function checkProximity(player, announce) {
    // Relics complete by touch; landmarks are discovered by arrival.
    EV.TASKS.forEach(function (task) {
      if (task.kind !== 'relic' || task.done) return;
      var r = EV.relicMeshes[task.id];
      if (r && Math.hypot(player.x - r.x, player.z - r.z) < 6) completeTask(task, announce);
    });
    EV.LANDMARKS.forEach(function (lm) {
      if (EV.quest.discovered[lm.id]) return;
      if (Math.hypot(player.x - lm.x, player.z - lm.z) < 46) {
        EV.quest.discovered[lm.id] = true;
        EV.quest.xp += 25;
        if (EV.onDiscover) EV.onDiscover(lm);
      }
    });
  }
  EV.checkQuestProximity = checkProximity;
})();
