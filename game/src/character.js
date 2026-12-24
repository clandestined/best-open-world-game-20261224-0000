// The traveler and the wind-cart: the two ways to cross Embervale.
(function () {
  'use strict';
  var EV = window.EV;
  var geo = EV.geo;

  // Hooded traveler with a red scarf, backpack and swinging lantern. Limbs
  // are pivoted groups so main.js can run a real walk cycle.
  function buildTraveler() {
    var g = new THREE.Group();
    g.name = 'embervale-traveler';
    var body = new THREE.Group();
    g.add(body);
    geo.cyl(body, 0.92, 1.35, 3.1, 0x2e6b6e, 0, 2.45, 0, 10);        // teal coat
    geo.box(body, 1.9, 0.55, 1.15, 0x8a6238, 0, 1.55, 0);            // belt
    geo.ball(body, 0.86, 0xf0c8a0, 0, 4.65, 0);                      // head
    var hood = geo.cone(body, 1.25, 2.1, 0x24565a, 0, 5.55, -0.18, 10);
    hood.rotation.x = 0.22;
    geo.cyl(body, 1.55, 1.65, 0.22, 0xd9a441, 0, 5.05, 0.1, 12);   // wide hat brim
    var scarf = geo.box(body, 1.7, 0.5, 1.7, 0xe4573d, 0, 4.05, 0);
    scarf.rotation.x = 0.12;
    EV.scarfTail = geo.box(body, 0.62, 2.1, 0.22, 0xd6452c, 0.55, 3.1, -0.95);
    geo.box(body, 1.7, 2.3, 0.95, 0x9a6e42, 0, 2.9, -1.05);          // backpack
    geo.cyl(body, 0.42, 0.42, 1.7, 0xd9a441, 0, 4.35, -1.05, 8).rotation.z = Math.PI / 2;
    function limb(x, y, color, len, boot) {
      var pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      geo.cyl(pivot, 0.34, 0.42, len, color, 0, -len / 2, 0, 8);
      if (boot) geo.box(pivot, 0.62, 0.45, 1.25, 0x4a3220, 0, -len - 0.1, 0.28);
      body.add(pivot);
      return pivot;
    }
    EV.limbs = {
      armL: limb(-1.35, 3.7, 0x2e6b6e, 2.3, false),
      armR: limb(1.35, 3.7, 0x2e6b6e, 2.3, false),
      legL: limb(-0.55, 1.45, 0x5d4a34, 1.5, true),
      legR: limb(0.55, 1.45, 0x5d4a34, 1.5, true)
    };
    // Lantern in the right hand: visible at dusk, a warm point of light.
    var lantern = new THREE.Group();
    lantern.position.set(0, -2.55, 0.3);
    geo.box(lantern, 0.85, 1.1, 0.85, 0x3d2c1c, 0, 0, 0);
    var glow = geo.ball(lantern, 0.42, 0xffd98a, 0, 0, 0);
    glow.material = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
    EV.limbs.armR.add(lantern);
    EV.lanternLight = new THREE.PointLight(0xffb04a, 0, 46, 1.6);
    EV.lanternLight.position.set(0, 3.4, 0);
    g.add(EV.lanternLight);
    EV.travelerBody = body;
    g.scale.setScalar(1.18);
    return g;
  }

  // The wind-cart: a sail cart with big spoked wheels. Fast on roads and
  // salt, hopeless on steep rock, which keeps route choice honest.
  function buildWindCart() {
    var g = new THREE.Group();
    g.name = 'wind-cart';
    geo.box(g, 3.4, 0.55, 6.4, 0x8a6238, 0, 1.75, 0);               // deck
    geo.box(g, 3.4, 1.1, 0.4, 0x77522f, 0, 2.5, -3.1);              // backrest
    geo.box(g, 3.4, 0.8, 0.4, 0x77522f, 0, 2.3, 3.1);
    geo.box(g, 2.6, 0.9, 2.2, 0xb8502f, 0, 2.45, -1.7);             // seat cushion
    geo.box(g, 1.8, 1.5, 1.8, 0xa87e4e, -0.7, 2.7, 1.9);            // cargo crate
    geo.cyl(g, 0.55, 0.65, 1.7, 0x9a6e42, 0.95, 2.85, 2, 9);        // barrel
    geo.cyl(g, 0.18, 0.26, 10.5, 0x5d422a, 0, 6.6, 0.7, 8);         // mast
    var sail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({
      color: 0xf6ead2, side: THREE.DoubleSide }));
    sail.geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 11.4, 0.7,  0, 3.4, 0.7,  2.6, 3.8, -4.6,
      0, 11.4, 0.7,  2.6, 3.8, -4.6, 1.7, 8.6, -2.4
    ], 3));
    sail.geometry.computeVertexNormals();
    sail.castShadow = true;
    g.add(sail);
    EV.cartSail = sail;
    var stripe = geo.box(g, 0.14, 3.4, 0.9, 0xe4573d, 0, 8.2, -1.55);
    stripe.rotation.x = 0.62;
    geo.box(g, 0.16, 1.5, 3.2, 0xe4573d, 0, 11.9, -0.9);            // pennant
    EV.cartWheels = [];
    [[-2.15, 2.1, 1.65], [2.15, 2.1, 1.65], [-2.3, -2.2, 2.15], [2.3, -2.2, 2.15]]
      .forEach(function (w) {
        var wheel = new THREE.Group();
        wheel.position.set(w[0], w[2], w[1]);
        var rim = new THREE.Mesh(new THREE.TorusGeometry(w[2] - 0.28, 0.3, 8, 18),
          EV.sharedMat(0x5d422a));
        rim.castShadow = true;
        wheel.add(rim);
        for (var i = 0; i < 4; i++) {
          var spoke = geo.box(wheel, 0.34, (w[2] - 0.3) * 2, 0.34, 0x8a6238, 0, 0, 0);
          spoke.rotation.z = i * Math.PI / 4;
        }
        geo.ball(wheel, 0.55, 0xd9a441, 0, 0, 0);
        wheel.rotation.y = Math.PI / 2;
        g.add(wheel);
        EV.cartWheels.push(wheel);
      });
    var lampL = geo.ball(g, 0.5, 0xffd98a, -1.7, 3.6, 3.3);
    lampL.material = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
    var lampR = geo.ball(g, 0.5, 0xffd98a, 1.7, 3.6, 3.3);
    lampR.material = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
    return g;
  }

  // Walk cycle with weight: body bob, counter-swinging arms, scarf flutter.
  function animateTraveler(speed, dt, time, airborne) {
    var limbs = EV.limbs;
    var stride = Math.min(1, speed / 9);
    var phase = time * (4 + speed * 0.85);
    var swing = Math.sin(phase) * 0.85 * stride;
    limbs.legL.rotation.x = swing;
    limbs.legR.rotation.x = -swing;
    limbs.armL.rotation.x = -swing * 0.8;
    limbs.armR.rotation.x = swing * 0.55 - 0.25;
    if (airborne) {
      limbs.legL.rotation.x = 0.7; limbs.legR.rotation.x = -0.45;
      limbs.armL.rotation.x = -2.4; limbs.armR.rotation.x = -2.1;
    }
    EV.travelerBody.position.y = Math.abs(Math.cos(phase)) * 0.34 * stride;
    EV.travelerBody.rotation.x = stride * 0.14;
    EV.scarfTail.rotation.x = 0.35 + stride * 0.9 + Math.sin(time * 7) * 0.14;
    void dt;
  }

  EV.buildTraveler = buildTraveler;
  EV.buildWindCart = buildWindCart;
  EV.animateTraveler = animateTraveler;
})();
