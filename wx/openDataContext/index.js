'use strict';

/**
 * 《烽火三国：阵防奇谋》微信小游戏开放数据域（好友排行榜）
 * 纯 Canvas 2D 零 DOM 实现，仅在主域显式 postMessage 时触发绘制与拉取。
 */

var KEY_ENDLESS_WAVE = 'sanguo_endless_wave';
var KEY_TRIAL_BEST_SEC = 'sanguo_trial_best_sec';

var cachedHint = {
  endlessWave: 0,
  trialBestSec: 0,
  updatedAt: 0
};

var avatarCache = Object.create(null);

function getSharedCanvasSafe() {
  if (typeof wx === 'undefined' || typeof wx.getSharedCanvas !== 'function') {
    return null;
  }
  try {
    return wx.getSharedCanvas();
  } catch (_e) {
    return null;
  }
}

function parseCloudScore(kvList, targetKey) {
  if (!Array.isArray(kvList)) return 0;
  for (var i = 0; i < kvList.length; i++) {
    var item = kvList[i];
    if (!item || item.key !== targetKey) continue;
    var raw = item.value;
    if (typeof raw === 'number' && isFinite(raw)) return Math.max(0, Math.floor(raw));
    if (typeof raw === 'string') {
      var trimmed = raw.trim();
      if (!trimmed) return 0;
      try {
        var parsed = JSON.parse(trimmed);
        if (parsed && parsed.wxgame && typeof parsed.wxgame.score === 'number') {
          return Math.max(0, Math.floor(parsed.wxgame.score));
        }
        if (typeof parsed === 'number' && isFinite(parsed)) {
          return Math.max(0, Math.floor(parsed));
        }
      } catch (_err) {
        var n = Number(trimmed);
        if (isFinite(n)) return Math.max(0, Math.floor(n));
      }
    }
  }
  return 0;
}

function truncateText(text, maxChars) {
  var s = String(text || '无名主公');
  if (s.length <= maxChars) return s;
  return s.slice(0, Math.max(1, maxChars - 1)) + '…';
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  var radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawAvatar(ctx, url, nickname, cx, cy, radius, onReadyRedraw) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#3b241c';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#d4a656';
  ctx.stroke();

  if (url && typeof wx !== 'undefined' && typeof wx.createImage === 'function') {
    var cached = avatarCache[url];
    if (cached && cached.loaded && cached.img) {
      ctx.clip();
      ctx.drawImage(cached.img, cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.restore();
      return;
    }
    if (!cached) {
      var img = wx.createImage();
      avatarCache[url] = { img: img, loaded: false };
      img.onload = function () {
        avatarCache[url].loaded = true;
        if (typeof onReadyRedraw === 'function') {
          onReadyRedraw();
        }
      };
      img.onerror = function () {
        avatarCache[url].loaded = false;
      };
      img.src = url;
    }
  }

  ctx.fillStyle = '#f5d78e';
  ctx.font = 'bold ' + Math.max(12, Math.round(radius * 0.95)) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(nickname || '将').charAt(0), cx, cy + 1);
  ctx.restore();
}

function renderBoard(entries, mode, maxRows, redrawFn) {
  var canvas = getSharedCanvasSafe();
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var w = canvas.width || 560;
  var h = canvas.height || 640;

  ctx.clearRect(0, 0, w, h);

  // Dark lacquer backdrop
  var bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#1e1210');
  bgGrad.addColorStop(0.5, '#160d0b');
  bgGrad.addColorStop(1, '#100807');
  drawRoundedRect(ctx, 2, 2, w - 4, h - 4, 14);
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#c89b3c';
  ctx.stroke();

  // Header ribbon
  var headerH = 58;
  var headerGrad = ctx.createLinearGradient(0, 0, w, 0);
  headerGrad.addColorStop(0, '#4a1814');
  headerGrad.addColorStop(0.5, '#6e221b');
  headerGrad.addColorStop(1, '#4a1814');
  drawRoundedRect(ctx, 8, 8, w - 16, headerH, 10);
  ctx.fillStyle = headerGrad;
  ctx.fill();

  var title = mode === 'trial' ? '好友战绩榜 · 极速试炼' : '好友战绩榜 · 无尽征途';
  ctx.fillStyle = '#fce39d';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, 8 + headerH / 2);

  // Divider line
  ctx.strokeStyle = 'rgba(212, 166, 86, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, headerH + 18);
  ctx.lineTo(w - 18, headerH + 18);
  ctx.stroke();

  var startY = headerH + 28;
  var footerH = 38;
  var availH = Math.max(120, h - startY - footerH - 12);

  if (!entries || entries.length === 0) {
    ctx.fillStyle = '#d6c4a8';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('暂无好友上榜', w / 2, startY + availH * 0.42);
    ctx.fillStyle = '#9e8b70';
    ctx.font = '14px sans-serif';
    ctx.fillText('分享战报给微信好友，即可同榜切磋！', w / 2, startY + availH * 0.56);
  } else {
    var limit = Math.max(1, Math.min(maxRows || 7, entries.length));
    var rowGap = 8;
    var rowH = Math.max(46, Math.min(68, Math.floor((availH - rowGap * (limit - 1)) / limit)));

    for (var idx = 0; idx < limit; idx++) {
      var row = entries[idx];
      var ry = startY + idx * (rowH + rowGap);

      drawRoundedRect(ctx, 16, ry, w - 32, rowH, 10);
      ctx.fillStyle = idx === 0 ? 'rgba(200, 155, 60, 0.18)' : 'rgba(255, 240, 210, 0.06)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = idx === 0 ? 'rgba(245, 197, 66, 0.55)' : 'rgba(212, 166, 86, 0.18)';
      ctx.stroke();

      // Rank badge
      var rankColors = ['#f5c542', '#cbd5e1', '#d97706'];
      var badgeColor = idx < 3 ? rankColors[idx] : '#8a7965';
      ctx.beginPath();
      ctx.arc(44, ry + rowH / 2, 15, 0, Math.PI * 2);
      ctx.fillStyle = idx < 3 ? badgeColor : 'rgba(138, 121, 101, 0.25)';
      ctx.fill();
      ctx.fillStyle = idx < 3 ? '#1a0f0c' : '#e5d5b7';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), 44, ry + rowH / 2 + 1);

      // Avatar
      drawAvatar(ctx, row.avatarUrl, row.nickname, 88, ry + rowH / 2, Math.min(20, Math.floor(rowH * 0.34)), redrawFn);

      // Nickname
      ctx.fillStyle = '#f8ecd4';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateText(row.nickname, 9), 120, ry + rowH / 2);

      // Score value
      var scoreText = mode === 'trial' ? row.score + ' 秒' : '第 ' + row.score + ' 波';
      ctx.fillStyle = idx === 0 ? '#ffd166' : '#f3c567';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(scoreText, w - 30, ry + rowH / 2);
    }
  }

  // Footer note
  var hintText =
    cachedHint.endlessWave > 0 || cachedHint.trialBestSec > 0
      ? '我的战绩：无尽第 ' + cachedHint.endlessWave + ' 波 · 试炼 ' + cachedHint.trialBestSec + ' 秒'
      : '烽火三国：阵防奇谋 · 好友群雄榜';
  ctx.fillStyle = '#a8967c';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hintText, w / 2, h - footerH / 2 - 2);
}

function fetchAndRenderFriendRank(mode, maxRows) {
  var rankMode = mode === 'trial' ? 'trial' : 'endless';
  var targetKey = rankMode === 'trial' ? KEY_TRIAL_BEST_SEC : KEY_ENDLESS_WAVE;

  if (typeof wx === 'undefined' || typeof wx.getFriendCloudStorage !== 'function') {
    renderBoard([], rankMode, maxRows);
    return;
  }

  wx.getFriendCloudStorage({
    keyList: [KEY_ENDLESS_WAVE, KEY_TRIAL_BEST_SEC],
    success: function (res) {
      var list = Array.isArray(res && res.data) ? res.data : [];
      var normalized = [];
      for (var i = 0; i < list.length; i++) {
        var user = list[i];
        if (!user) continue;
        var score = parseCloudScore(user.KVDataList, targetKey);
        if (score <= 0) continue;
        normalized.push({
          nickname: user.nickname || '三国主公',
          avatarUrl: user.avatarUrl || '',
          score: score
        });
      }

      normalized.sort(function (a, b) {
        return rankMode === 'trial' ? a.score - b.score : b.score - a.score;
      });

      var redraw = function () {
        renderBoard(normalized, rankMode, maxRows);
      };
      renderBoard(normalized, rankMode, maxRows, redraw);
    },
    fail: function () {
      renderBoard([], rankMode, maxRows);
    }
  });
}

if (typeof wx !== 'undefined' && typeof wx.onMessage === 'function') {
  wx.onMessage(function (msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'UPDATE_SCORE_HINT') {
      cachedHint.endlessWave = Math.max(0, Math.floor(Number(msg.endlessWave) || 0));
      cachedHint.trialBestSec = Math.max(0, Math.round(Number(msg.trialBestSec) || 0));
      cachedHint.updatedAt = Number(msg.updatedAt) || Math.floor(Date.now() / 1000);
      return;
    }

    if (msg.type === 'CLEAR_RANK') {
      var canvas = getSharedCanvasSafe();
      if (canvas) {
        var ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width || 0, canvas.height || 0);
      }
      return;
    }

    if (msg.type === 'RENDER_FRIEND_RANK') {
      var shared = getSharedCanvasSafe();
      if (shared) {
        if (typeof msg.width === 'number' && msg.width > 0) shared.width = Math.round(msg.width);
        if (typeof msg.height === 'number' && msg.height > 0) shared.height = Math.round(msg.height);
      }
      fetchAndRenderFriendRank(msg.mode, msg.maxRows || 7);
    }
  });
}
