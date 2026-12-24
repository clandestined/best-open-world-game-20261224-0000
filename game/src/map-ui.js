// Maps: a round minimap that follows you, and the full parchment world map.
// Both are painted from the same height field as the 3D terrain, so the map
// matches the world district for district.
(function () {
  'use strict';
  var EV = window.EV;
  var HALF = EV.WORLD_HALF;

  var terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = 360; terrainCanvas.height = 360;
  var terrainPainted = false;

  function paintTerrainBase() {
    if (terrainPainted) return;
    terrainPainted = true;
    var ctx = terrainCanvas.getContext('2d');
    var cell = 3;
    for (var py = 0; py < 360; py += cell) {
      for (var px = 0; px < 360; px += cell) {
        var x = px / 360 * HALF * 2 - HALF;
        var z = py / 360 * HALF * 2 - HALF;
        var h = EV.heightAt(x, z);
        if (h < EV.WATER_LEVEL) {
          ctx.fillStyle = h < EV.WATER_LEVEL - 6 ? '#2e7ea6' : '#4aa8c8';
        } else {
          var c = EV.groundColorAt(x, z, h);
          ctx.fillStyle = 'rgb(' + Math.round(c.r * 255) + ',' +
            Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ')';
        }
        ctx.fillRect(px, py, cell, cell);
      }
    }
    // Roads on the base, so the minimap shows the network too.
    ctx.strokeStyle = 'rgba(146,108,58,0.85)';
    ctx.lineWidth = 1.6;
    EV.ROADS.forEach(function (edge) {
      var a = EV.LANDMARKS[edge[0]], b = EV.LANDMARKS[edge[1]];
      ctx.beginPath();
      for (var s = 0; s <= 16; s++) {
        var p = EV.roadPoint(a, b, s / 16);
        var mx = (p.x + HALF) / (HALF * 2) * 360;
        var mz = (p.z + HALF) / (HALF * 2) * 360;
        if (s === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
      }
      ctx.stroke();
    });
  }
  EV.paintTerrainBase = paintTerrainBase;

  function drawRoute(ctx, route, project, width) {
    if (!route || route.points.length < 2) return;
    ctx.strokeStyle = 'rgba(59,42,22,0.85)';
    ctx.lineWidth = width + 3.4;
    ctx.lineJoin = 'round';
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    route.points.forEach(function (p, i) {
      var m = project(p.x, p.z);
      if (i === 0) ctx.moveTo(m[0], m[1]); else ctx.lineTo(m[0], m[1]);
    });
    ctx.stroke();
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    route.points.forEach(function (p, i) {
      var m = project(p.x, p.z);
      if (i === 0) ctx.moveTo(m[0], m[1]); else ctx.lineTo(m[0], m[1]);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawMinimap(player, route, time) {
    paintTerrainBase();
    var canvas = document.getElementById('minimap');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, R = W / 2;
    var viewMetres = 620;                       // metres across the minimap
    var scale = W / viewMetres;
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(R, R, R - 2, 0, Math.PI * 2); ctx.clip();
    var srcSize = viewMetres / (HALF * 2) * 360;
    var srcX = (player.x + HALF) / (HALF * 2) * 360 - srcSize / 2;
    var srcZ = (player.z + HALF) / (HALF * 2) * 360 - srcSize / 2;
    ctx.drawImage(terrainCanvas, srcX, srcZ, srcSize, srcSize, 0, 0, W, W);
    function project(x, z) {
      return [R + (x - player.x) * scale, R + (z - player.z) * scale];
    }
    drawRoute(ctx, route, project, 4);
    EV.LANDMARKS.forEach(function (lm) {
      var m = project(lm.x, lm.z);
      if (m[0] < -8 || m[0] > W + 8 || m[1] < -8 || m[1] > W + 8) return;
      ctx.beginPath();
      ctx.arc(m[0], m[1], lm.beacon ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = lm.beacon ? '#1fb6a6' : '#fffdf4';
      ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#3b2a16'; ctx.stroke();
    });
    var task = EV.activeTask();
    if (task) {
      var t = EV.LANDMARKS[task.target];
      var m2 = project(t.x, t.z);
      var pulse = 8 + Math.sin(time * 4) * 2.4;
      ctx.beginPath(); ctx.arc(m2[0], m2[1], pulse, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(m2[0], m2[1], 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb02e'; ctx.fill();
    }
    // Player arrow, pointing along heading.
    ctx.save();
    ctx.translate(R, R);
    ctx.rotate(Math.atan2(Math.sin(player.heading), -Math.cos(player.heading)) + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(8.5, 10); ctx.lineTo(0, 4.5); ctx.lineTo(-8.5, 10);
    ctx.closePath();
    ctx.fillStyle = '#d63c2a'; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff7e6'; ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#fff7e6';
    ctx.font = '700 17px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', R, 24);
  }
  EV.drawMinimap = drawMinimap;

  function drawWorldMap(player, route) {
    paintTerrainBase();
    var canvas = document.getElementById('world-map');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var pad = 26;
    var size = Math.min(W, H) - pad * 2;
    var ox = (W - size) / 2, oy = (H - size) / 2;
    ctx.fillStyle = '#e9d9ae';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(terrainCanvas, ox, oy, size, size);
    ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 3;
    ctx.strokeRect(ox, oy, size, size);
    function project(x, z) {
      return [ox + (x + HALF) / (HALF * 2) * size, oy + (z + HALF) / (HALF * 2) * size];
    }
    // District names, large enough to read at thumbnail size.
    ctx.textAlign = 'center';
    EV.DISTRICTS.forEach(function (d) {
      // District names sit at the top edge of each cell, clear of the
      // landmark labels clustered around the district centres.
      var m = project(d.cx, d.cz - 258);
      ctx.font = '700 16.5px Georgia, serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(244,227,186,0.9)';
      var shortNames = ['FROSTPINE', 'STONEWATCH', 'EMBERPEAK', 'MISTWOOD',
        'HEARTFIELDS', 'SUNSCAR', 'BRINEHAVEN', 'LAKE MIRREN', 'SALTFLATS'];
      var label = shortNames[EV.DISTRICTS.indexOf(d)];
      ctx.strokeText(label, m[0], m[1]);
      ctx.fillStyle = '#4a3418';
      ctx.fillText(label, m[0], m[1]);
    });
    drawRoute(ctx, route, project, 5);
    var task = EV.activeTask();
    EV.LANDMARKS.forEach(function (lm) {
      var m = project(lm.x, lm.z);
      var isTarget = task && task.target === lm.id;
      ctx.beginPath();
      ctx.arc(m[0], m[1], isTarget ? 9 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isTarget ? '#ffb02e' : (lm.beacon ? '#1fb6a6' : '#fffdf4');
      ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#3b2a16'; ctx.stroke();
      ctx.font = (isTarget ? '700 ' : '') + '12.5px Verdana, sans-serif';
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(244,227,186,0.92)';
      ctx.strokeText(lm.name, m[0], m[1] - 11);
      ctx.fillStyle = '#3b2a16';
      ctx.fillText(lm.name, m[0], m[1] - 11);
    });
    var pm = project(player.x, player.z);
    ctx.save();
    ctx.translate(pm[0], pm[1]);
    ctx.rotate(Math.atan2(Math.sin(player.heading), -Math.cos(player.heading)) + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -15); ctx.lineTo(10, 12); ctx.lineTo(0, 5); ctx.lineTo(-10, 12);
    ctx.closePath();
    ctx.fillStyle = '#d63c2a'; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#fff7e6'; ctx.stroke();
    ctx.restore();
    ctx.font = '700 20px Georgia, serif';
    ctx.fillStyle = '#4a3418';
    ctx.fillText('N ↑', W - 52, 40);
    if (route) {
      ctx.font = '700 15px Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Plotted route: ' + route.metres + ' m by road', ox + 8, H - 12);
    }
    return project;
  }
  EV.drawWorldMap = drawWorldMap;

  function refreshJournal() {
    var list = document.getElementById('journal-list');
    var task = EV.activeTask();
    document.getElementById('journal-count').textContent =
      EV.quest.doneCount + ' / ' + EV.TASKS.length;
    // Show the active task plus its neighbours so the journal reads as a
    // journey, with the full 36 counted in the header.
    var start = Math.max(0, Math.min(EV.TASKS.length - 8, (task ? task.id : 35) - 3));
    var html = '';
    for (var i = start; i < Math.min(EV.TASKS.length, start + 8); i++) {
      var t = EV.TASKS[i];
      var cls = t.done ? 'done' : (task && t.id === task.id ? 'active' : '');
      var mark = t.done ? '✓ ' : (task && t.id === task.id ? '➤ ' : '· ');
      html += '<li class="' + cls + '">' + mark + t.title + '</li>';
    }
    list.innerHTML = html;
  }
  EV.refreshJournal = refreshJournal;
})();
