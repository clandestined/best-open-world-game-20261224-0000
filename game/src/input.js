// Input: WASD + mouse-drag look, wheel zoom, and the action keys.
(function () {
  'use strict';
  var EV = window.EV;
  EV.keys = {};
  EV.input = { lookDX: 0, lookDY: 0, zoomDelta: 0, dragging: false };

  window.addEventListener('keydown', function (e) {
    EV.keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    if (EV.onKeyDown) EV.onKeyDown(e.code);
  });
  window.addEventListener('keyup', function (e) { EV.keys[e.code] = false; });
  window.addEventListener('blur', function () { EV.keys = {}; });

  var canvas = document.getElementById('game');
  var lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', function (e) {
    EV.input.dragging = true;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!EV.input.dragging) return;
    EV.input.lookDX += e.clientX - lastX;
    EV.input.lookDY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  function endDrag() { EV.input.dragging = false; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', function (e) {
    EV.input.zoomDelta += Math.sign(e.deltaY);
    e.preventDefault();
  }, { passive: false });

  // Movement axes in camera space: forward is where the camera looks.
  EV.moveAxes = function () {
    var k = EV.keys;
    var forward = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    var strafe = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    return { forward: forward, strafe: strafe,
      sprint: !!(k.ShiftLeft || k.ShiftRight), jump: !!k.Space };
  };
})();
