// Embervale world data: the 9 districts, 24 landmarks, road graph and 36 tasks.
// Every number on the title screen is counted from the lists in this file.
(function () {
  'use strict';
  var EV = window.EV = window.EV || {};

  EV.WORLD_HALF = 900;          // the valley is 1800 m by 1800 m
  EV.WATER_LEVEL = 2.2;
  EV.START = { x: -60, z: 120, heading: -0.35 };

  // 3 by 3 districts. North is -z. Each district owns a biome, a palette and
  // the weather the HUD reports while you stand in it.
  EV.DISTRICTS = [
    { name: 'Frostpine Reach', cx: -600, cz: -600, biome: 'snowpine', weather: 'Snow flurries', ground: 0xdfe9ee, accent: 0x2e5d4f },
    { name: 'Stonewatch Highlands', cx: 0, cz: -600, biome: 'highland', weather: 'High wind', ground: 0x9aa578, accent: 0x6b7050 },
    { name: 'Emberpeak Caldera', cx: 600, cz: -600, biome: 'volcano', weather: 'Ash drift', ground: 0x6e5548, accent: 0xe4573d },
    { name: 'Mistwood Forest', cx: -600, cz: 0, biome: 'forest', weather: 'Low mist', ground: 0x527f42, accent: 0x2f5d33 },
    { name: 'Heartfields', cx: 0, cz: 0, biome: 'farmland', weather: 'Clear', ground: 0x67984a, accent: 0xd9a441 },
    { name: 'Sunscar Desert', cx: 600, cz: 0, biome: 'desert', weather: 'Heat haze', ground: 0xd6b274, accent: 0xc46a2d },
    { name: 'Brinehaven Coast', cx: -600, cz: 600, biome: 'coast', weather: 'Sea breeze', ground: 0xd8c491, accent: 0x2d7ea6 },
    { name: 'Lake Mirren', cx: 0, cz: 600, biome: 'lake', weather: 'Glass calm', ground: 0x7fae62, accent: 0x3d9db8 },
    { name: 'White Saltflats', cx: 600, cz: 600, biome: 'saltflat', weather: 'White glare', ground: 0xefe6d2, accent: 0xb08954 }
  ];

  function districtAt(x, z) {
    var col = x < -300 ? 0 : (x > 300 ? 2 : 1);
    var row = z < -300 ? 0 : (z > 300 ? 2 : 1);
    return EV.DISTRICTS[row * 3 + col];
  }
  EV.districtAt = districtAt;

  // 24 named landmarks. `kind` picks the silhouette props.js builds, so the
  // horizon reads differently in every direction. Eight carry a beacon.
  EV.LANDMARKS = [
    { name: 'Frostpine Watchtower', x: -640, z: -620, kind: 'tower', beacon: true },
    { name: 'Frozen Bell Shrine', x: -430, z: -760, kind: 'bell' },
    { name: 'Stonewatch Observatory', x: -120, z: -680, kind: 'observatory', beacon: true },
    { name: "Giant's Stair Arch", x: 170, z: -560, kind: 'arch' },
    { name: 'Emberpeak Caldera Rim', x: 620, z: -640, kind: 'caldera', beacon: true },
    { name: 'Ashforge Mine', x: 430, z: -430, kind: 'mine' },
    { name: 'Elder Mistwood Tree', x: -650, z: -120, kind: 'eldertree', beacon: true },
    { name: 'Mistwood Ruins', x: -430, z: 90, kind: 'ruins' },
    { name: 'Embervale Village', x: -60, z: 40, kind: 'village', beacon: true },
    { name: 'Windmill of Bells', x: 210, z: -140, kind: 'windmill' },
    { name: 'Festival Green', x: 60, z: 210, kind: 'festival' },
    { name: 'Sunscar Gate', x: 560, z: -60, kind: 'gate', beacon: true },
    { name: 'Glass Dune Lookout', x: 740, z: 150, kind: 'lookout' },
    { name: 'Brinehaven Lighthouse', x: -720, z: 620, kind: 'lighthouse', beacon: true },
    { name: 'Brinehaven Docks', x: -470, z: 560, kind: 'docks' },
    { name: 'Lake Mirren Bridge', x: -80, z: 470, kind: 'bridge' },
    { name: 'Mirren Crystal Falls', x: 190, z: 650, kind: 'falls', beacon: true },
    { name: 'Saltflat Caravanserai', x: 520, z: 520, kind: 'caravanserai' },
    { name: 'White Salt Statue', x: 730, z: 700, kind: 'statue' },
    { name: 'Pinefall Sawmill', x: -760, z: -330, kind: 'sawmill' },
    { name: 'Ember Shrine', x: 330, z: -760, kind: 'shrine' },
    { name: 'Foxglove Farm', x: -300, z: 300, kind: 'farm' },
    { name: 'Canyon Rope Crossing', x: 430, z: 250, kind: 'ropebridge' },
    { name: 'Harbor Bell Tower', x: -610, z: 380, kind: 'belltower' }
  ];
  EV.LANDMARKS.forEach(function (lm, i) { lm.id = i; lm.district = districtAt(lm.x, lm.z).name; });

  // The road graph: edges between landmark indices. Roads are fast and safe;
  // cutting across country is shorter but climbs, swims and burns stamina,
  // which is the route choice the whole game is built around.
  EV.ROADS = [
    [8, 10], [8, 9], [9, 3], [3, 2], [2, 1], [1, 0], [0, 19], [19, 6],
    [6, 7], [7, 8], [8, 21], [21, 23], [23, 14], [14, 13], [10, 15],
    [15, 16], [16, 17], [17, 18], [10, 22], [22, 11], [11, 12], [11, 5],
    [5, 4], [5, 20], [20, 3], [9, 11], [22, 17], [21, 15], [7, 21],
    [12, 22], [14, 21], [4, 20], [6, 0], [13, 23]
  ];

  function roadNeighbours(id) {
    var out = [];
    EV.ROADS.forEach(function (e) {
      if (e[0] === id) out.push(e[1]);
      if (e[1] === id) out.push(e[0]);
    });
    return out;
  }
  EV.roadNeighbours = roadNeighbours;

  // 36 tasks in four families. Beacon tasks light the fast-travel network,
  // relics reward detours, deliveries force a route choice under a clock,
  // surveys send you to read the horizon from a named place.
  function buildThirtySixTasks() {
    var tasks = [];
    EV.LANDMARKS.forEach(function (lm) {
      if (lm.beacon) tasks.push({
        kind: 'beacon', target: lm.id,
        title: 'Light the ' + lm.name + ' beacon',
        detail: 'Climb to the beacon bowl and press E to set it burning.'
      });
    });
    var relicNames = ['Amber Fox', 'Tide Pearl', 'First Bell', 'Ember Seed', 'Salt Crown',
      'Mist Lantern', 'Glass Feather', 'Stone Acorn', 'Harbor Key', 'Dune Compass',
      'Frost Antler', 'Festival Ribbon'];
    var relicSpots = [1, 3, 6, 7, 9, 12, 14, 16, 18, 19, 21, 23];
    relicSpots.forEach(function (id, i) {
      tasks.push({
        kind: 'relic', target: id,
        title: 'Recover the ' + relicNames[i],
        detail: 'A lost relic glints somewhere at ' + EV.LANDMARKS[id].name + '. Walk into its glow.'
      });
    });
    var deliveries = [[8, 14, 'salted fish'], [14, 8, 'harbor lanterns'], [21, 10, 'foxglove honey'],
      [5, 8, 'ashforge nails'], [17, 11, 'caravan silk'], [19, 8, 'pine planks'],
      [9, 17, 'milled flour'], [8, 13, 'festival oil']];
    deliveries.forEach(function (d) {
      tasks.push({
        kind: 'delivery', target: d[1], from: d[0],
        title: 'Deliver ' + d[2] + ' to ' + EV.LANDMARKS[d[1]].name,
        detail: 'Pick the parcel up at ' + EV.LANDMARKS[d[0]].name + ', then choose: road or shortcut?'
      });
    });
    var surveys = [0, 2, 4, 6, 11, 13, 16, 18];
    surveys.forEach(function (id) {
      tasks.push({
        kind: 'survey', target: id,
        title: 'Survey the valley from ' + EV.LANDMARKS[id].name,
        detail: 'Stand at the marker and drag the mouse to scan the whole horizon.'
      });
    });
    tasks.forEach(function (t, i) { t.id = i; t.done = false; });
    return tasks;
  }
  // Order the 36 tasks as one journey: start at Embervale Village and always
  // take the nearest next task, so the journal tours district by district
  // instead of zig-zagging across the valley. The village beacon is first:
  // it stands 80 m from where every traveler wakes up.
  function orderTasksAsJourney(tasks) {
    var remaining = tasks.slice();
    var ordered = [];
    var here = EV.LANDMARKS[8];
    var first = remaining.filter(function (t) { return t.kind === 'beacon' && t.target === 8; })[0];
    ordered.push(first);
    remaining.splice(remaining.indexOf(first), 1);
    while (remaining.length) {
      var best = null, bestD = Infinity;
      remaining.forEach(function (t) {
        var anchor = EV.LANDMARKS[t.kind === 'delivery' ? t.from : t.target];
        var d = Math.hypot(anchor.x - here.x, anchor.z - here.z);
        if (d < bestD) { bestD = d; best = t; }
      });
      ordered.push(best);
      remaining.splice(remaining.indexOf(best), 1);
      here = EV.LANDMARKS[best.target];
    }
    // 2-opt pass: uncross the greedy tour so no leg zig-zags across the
    // valley when a shorter ordering of the same tasks exists.
    function anchorOf(t) { return EV.LANDMARKS[t.kind === 'delivery' ? t.from : t.target]; }
    function tourLength(list) {
      var total = 0, from = EV.LANDMARKS[8];
      list.forEach(function (t) {
        var a = anchorOf(t);
        var end = EV.LANDMARKS[t.target];
        total += Math.hypot(a.x - from.x, a.z - from.z);
        total += Math.hypot(end.x - a.x, end.z - a.z);
        from = end;
      });
      return total;
    }
    var improved = true, guard = 0;
    while (improved && guard++ < 8) {
      improved = false;
      for (var i = 1; i < ordered.length - 1; i++) {
        for (var j = i + 1; j < ordered.length; j++) {
          var candidate = ordered.slice(0, i)
            .concat(ordered.slice(i, j + 1).reverse(), ordered.slice(j + 1));
          if (tourLength(candidate) < tourLength(ordered) - 1) {
            ordered = candidate;
            improved = true;
          }
        }
      }
    }
    ordered.forEach(function (t, i) { t.id = i; });
    return ordered;
  }
  EV.TASKS = orderTasksAsJourney(buildThirtySixTasks());

  EV.NPC_NAMES = ['Mara the ferryman', 'Old Tobin', 'Sister Wren', 'Bram the smith',
    'Pell the mapmaker', 'Aunt Sable', 'Kito the runner', 'Mother Lume',
    'Fenn the shepherd', 'Ilsa the bell-ringer', 'Corin the carter', 'Vale the fisher'];

  EV.SCOPE = {
    districts: EV.DISTRICTS.length,
    landmarks: EV.LANDMARKS.length,
    tasks: EV.TASKS.length,
    beacons: EV.LANDMARKS.filter(function (l) { return l.beacon; }).length,
    roads: EV.ROADS.length,
    worldMetres: EV.WORLD_HALF * 2
  };
})();
