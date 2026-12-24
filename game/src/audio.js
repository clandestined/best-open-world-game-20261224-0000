// Procedural audio: wind, footsteps, chimes and a soft valley theme.
// Everything is synthesized; the game ships no audio files.
(function () {
  'use strict';
  var EV = window.EV;
  var ctx = null, master = null, muted = false, themeTimer = 0;

  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startWind();
    return true;
  }
  EV.ensureAudio = ensureAudio;

  function startWind() {
    var len = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    var src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    var gain = ctx.createGain(); gain.gain.value = 0.16;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
    EV.windGain = gain;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  EV.soundStep = function (sprinting) { tone(sprinting ? 96 : 82, 0.09, 'triangle', 0.05); };
  EV.soundJump = function () { tone(300, 0.22, 'sine', 0.1, 0, 520); };
  EV.soundLand = function () { tone(70, 0.16, 'triangle', 0.14); };
  EV.soundDiscover = function () {
    tone(523, 0.5, 'sine', 0.16); tone(784, 0.7, 'sine', 0.14, 0.12);
  };
  EV.soundTaskDone = function () {
    [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.65, 'triangle', 0.17, i * 0.11); });
  };
  EV.soundBeacon = function () {
    tone(196, 1.6, 'sine', 0.22); tone(294, 1.6, 'sine', 0.16, 0.08);
    tone(392, 1.9, 'triangle', 0.15, 0.16);
  };
  EV.soundMount = function () { tone(240, 0.3, 'triangle', 0.14, 0, 380); };
  EV.toggleMute = function () {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  };

  // A slow pentatonic drift, one note every few seconds, under the wind.
  var SCALE = [262, 294, 330, 392, 440, 523, 587];
  EV.tickTheme = function (dt) {
    if (!ctx || muted) return;
    themeTimer -= dt;
    if (themeTimer <= 0) {
      themeTimer = 2.6 + Math.random() * 2.4;
      var note = SCALE[Math.floor(Math.random() * SCALE.length)];
      tone(note, 2.4, 'sine', 0.045);
      if (Math.random() < 0.4) tone(note * 1.5, 2.2, 'sine', 0.03, 0.4);
    }
  };
})();
