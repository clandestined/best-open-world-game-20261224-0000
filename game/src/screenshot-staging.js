// Screenshot staging: ?shot=cover|map|cart|beacon parks the game in a real,
// playable moment that shows the whole open world at a glance. The same
// scenes are reachable in normal play; nothing here is a mock-up.
(function () {
  'use strict';
  var EV = window.EV;

  EV.SHOT_SCENES = {
    // Cover: on the Heartfields ridge above Embervale Village, windmill and
    // Emberpeak on the horizon, gold route on the minimap, cart waiting.
    cover: {
      player: { x: -128, z: 196, heading: 0.62 },
      cameraYaw: 0.62, cameraPitch: 0.32, cameraDist: 34,
      hour: 9.4, doneTasks: [0, 1, 3, 4], mounted: false,
      cartAt: { x: -108, z: 178, heading: 0.95 }
    },
    // The parchment map: 9 district names, 24 landmark labels, gold route
    // plotted from the village to Emberpeak, task journal beside it.
    map: {
      player: { x: -60, z: 60, heading: 0.4 },
      cameraYaw: 0.4, cameraPitch: 0.4, cameraDist: 34,
      hour: 10.2, doneTasks: [0, 1, 3, 4], mounted: false,
      openMap: true
    },
    // Crossing Sunscar by wind-cart toward the Sunscar Gate, sail full.
    cart: {
      player: { x: 492, z: -6, heading: 1.12 },
      cameraYaw: 1.12, cameraPitch: 0.3, cameraDist: 36,
      hour: 15.6, doneTasks: [0, 1, 2, 3, 4], mounted: true,
      speed: 11.5
    },
    // Dusk at Brinehaven: the lighthouse beacon just lit, beam in the sky,
    // lantern lit, boats in the harbor, banner announcing the task.
    beacon: {
      player: { x: -648, z: 552, heading: -2.32 },
      cameraYaw: -2.32, cameraPitch: 0.32, cameraDist: 36,
      hour: 18.15, doneTasks: [0, 1, 2, 3, 4, 5, 6], mounted: false,
      banner: ['BEACON LIT', 'BRINEHAVEN LIGHTHOUSE · 7 OF 8 BEACONS BURNING']
    }
  };

  EV.pendingShot = null;
  var match = /[?&]shot=([a-z]+)/.exec(window.location.search);
  if (match && EV.SHOT_SCENES[match[1]]) {
    EV.pendingShot = match[1];
    EV.staging = true;
  }
})();
