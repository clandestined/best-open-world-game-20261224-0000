// Photo mode: press P in game to jump between four composed viewpoints of
// the valley (the same scenes ?shot=cover|map|cart|beacon opens on). Every
// scene is a real, playable moment; nothing here is a mock-up.
(function () {
  'use strict';
  var EV = window.EV;

  EV.PHOTO_SCENES = {
    // Cover: on the Heartfields ridge above Embervale Village, windmill and
    // Emberpeak on the horizon, gold route on the minimap, cart waiting.
    cover: {
      player: { x: -112, z: 178, heading: 0.58 },
      cameraYaw: 0.58, cameraPitch: 0.24, cameraDist: 25,
      hour: 9.4, doneTasks: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30],
      mounted: false,
      cartAt: { x: -98, z: 166, heading: 0.95 }
    },
    // The parchment map: 9 district names, 24 landmark labels, gold route
    // plotted from the village to Emberpeak, task journal beside it.
    map: {
      player: { x: -320, z: 320, heading: -2.2 },
      cameraYaw: -2.2, cameraPitch: 0.4, cameraDist: 34,
      hour: 10.2, doneTasks: [0, 1, 2, 3], mounted: false, carrying: true,
      openMap: true
    },
    // Crossing Sunscar by wind-cart toward the Sunscar Gate, sail full.
    cart: {
      player: { x: 491, z: -79, heading: 1.84 },
      cameraYaw: 1.84, cameraPitch: 0.3, cameraDist: 36,
      hour: 15.6, doneTasks: [0,1,2,3,4,5,6,7,8,9,10,11,12], mounted: true, carrying: true,
      speed: 11.5
    },
    // Dusk at Brinehaven: the lighthouse beacon just lit, beam in the sky,
    // lantern lit, boats in the harbor, banner announcing the task.
    beacon: {
      player: { x: -648, z: 552, heading: -2.32 },
      cameraYaw: -2.32, cameraPitch: 0.32, cameraDist: 36,
      hour: 18.15, doneTasks: [0, 1, 2, 3, 4], mounted: false,
      banner: ['BRINEHAVEN LIGHTHOUSE', 'LIGHT THE BEACON · SECOND OF EIGHT']
    }
  };

  EV.pendingShot = null;
  var match = /[?&]shot=([a-z]+)/.exec(window.location.search);
  if (match && EV.PHOTO_SCENES[match[1]]) {
    EV.pendingShot = match[1];
    EV.staging = true;
  }
})();
