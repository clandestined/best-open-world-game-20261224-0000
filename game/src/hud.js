// HUD: compass strip, quest tracker, bars, banners and toasts.
(function () {
  'use strict';
  var EV = window.EV;
  function el(id) { return document.getElementById(id); }

  var bannerTimer = 0, toastTimer = 0;

  function showBanner(title, sub, seconds) {
    el('banner-title').textContent = title;
    el('banner-sub').textContent = sub || '';
    el('banner').hidden = false;
    bannerTimer = seconds || 3.2;
  }
  function showToast(text, seconds) {
    el('toast').textContent = text;
    el('toast').hidden = false;
    toastTimer = seconds || 3.4;
  }
  EV.showBanner = showBanner;
  EV.showToast = showToast;

  function drawCompass(player) {
    var canvas = el('compass');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(24,17,11,0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(0, 4, W, H - 8, 18); else ctx.rect(0, 4, W, H - 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,96,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    // Heading: 0 faces north (-z), growing clockwise seen from above.
    var headingDeg = ((player.heading * 180 / Math.PI) % 360 + 360) % 360;
    var points = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'],
      [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
    ctx.textAlign = 'center';
    points.forEach(function (p) {
      var diff = ((p[0] - headingDeg + 540) % 360) - 180;
      if (Math.abs(diff) > 78) return;
      var x = W / 2 + diff / 78 * (W / 2 - 26);
      ctx.font = '700 ' + (p[1].length === 1 ? 21 : 15) + 'px Verdana, sans-serif';
      ctx.fillStyle = p[1] === 'N' ? '#ff8a5c' : '#fff7e6';
      ctx.fillText(p[1], x, 31);
    });
    for (var d = -75; d <= 75; d += 15) {
      var x2 = W / 2 + d / 78 * (W / 2 - 26);
      ctx.fillStyle = 'rgba(255,247,230,0.65)';
      ctx.fillRect(x2 - 1, H - 13, 2, 6);
    }
    // Active-task marker rides the compass, so navigation works eyes-up.
    var task = EV.activeTask();
    if (task) {
      var t = EV.LANDMARKS[task.target];
      var bearing = Math.atan2(t.x - player.x, -(t.z - player.z)) * 180 / Math.PI;
      var diff2 = ((bearing - headingDeg + 540) % 360) - 180;
      var clamped = Math.max(-76, Math.min(76, diff2));
      var mx = W / 2 + clamped / 78 * (W / 2 - 26);
      ctx.beginPath();
      ctx.moveTo(mx, 9); ctx.lineTo(mx - 8, 22); ctx.lineTo(mx + 8, 22);
      ctx.closePath();
      ctx.fillStyle = '#ffb02e'; ctx.fill();
    }
    ctx.fillStyle = '#ffc460';
    ctx.fillRect(W / 2 - 1.5, 4, 3, H - 8);
  }

  function refreshHud(player, clock) {
    drawCompass(player);
    var task = EV.activeTask();
    if (task) {
      var target = EV.LANDMARKS[task.target];
      var dist = Math.round(Math.hypot(target.x - player.x, target.z - player.z));
      el('quest-kind').textContent = task.kind.toUpperCase() + ' TASK · ' +
        (EV.quest.doneCount + 1) + ' OF ' + EV.TASKS.length;
      el('quest-title').textContent = task.title;
      var detail = task.detail;
      if (task.kind === 'delivery' && EV.quest.carrying === task.id &&
          EV.quest.parcelDeadline) {
        var left = EV.quest.parcelDeadline - (clock.day * 24 + clock.hour);
        detail += left > 0
          ? ' Parcel due in ' + Math.max(1, Math.round(left * 60)) + ' game-minutes for a bonus.'
          : ' The parcel is late; deliver it anyway.';
      }
      el('quest-detail').textContent = detail;
      el('quest-progress').textContent =
        'Beacons ' + EV.quest.beaconsLit + ' / ' + EV.SCOPE.beacons +
        ' · Tasks ' + EV.quest.doneCount + ' / ' + EV.TASKS.length +
        ' · Target ' + dist + ' m';
    } else {
      el('quest-kind').textContent = 'EMBER FESTIVAL';
      el('quest-title').textContent = 'Every beacon burns';
      el('quest-detail').textContent = 'The valley is lit. Roam free, or start again.';
      el('quest-progress').textContent = 'Tasks ' + EV.TASKS.length + ' / ' + EV.TASKS.length;
    }
    var district = EV.districtAt(player.x, player.z);
    if (el('district-name').textContent !== district.name) {
      el('district-name').textContent = district.name;
      if (EV.gameStarted && !EV.staging) {
        showBanner(district.name.toUpperCase(),
          'one of ' + EV.SCOPE.districts + ' districts · ' + district.weather, 2.6);
      }
    }
    el('hp-fill').style.width = Math.max(0, player.hp) + '%';
    el('st-fill').style.width = Math.max(0, player.stamina) + '%';
    var hh = Math.floor(clock.hour), mm = Math.floor((clock.hour - hh) * 60);
    el('clock-line').textContent = 'Day ' + clock.day + ' · ' +
      (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm +
      ' · ' + district.weather + ' · XP ' + EV.quest.xp;
    var speedo = el('speedometer');
    if (player.mounted) {
      speedo.hidden = false;
      el('speed-value').textContent = Math.round(Math.abs(player.speed) * 3.6);
    } else {
      speedo.hidden = true;
    }
  }
  EV.refreshHud = refreshHud;

  EV.tickHudTimers = function (dt) {
    if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) el('banner').hidden = true; }
    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) el('toast').hidden = true; }
  };
  EV.setInteractPrompt = function (text) {
    var p = el('interact-prompt');
    if (text) { p.textContent = text; p.hidden = false; } else p.hidden = true;
  };
})();
