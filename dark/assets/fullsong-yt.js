/* 히어로 「엄마와 딸」 자동재생 + 다른 노래 라이트 임베드 (draft t448).
   후렴 시작 64.75초 근거:
   - /workspace/mv-sample/v4/work/cfg/seoyul.json L[8] "엄마, 미안해요 참 많이 미안해요" start 56.75 (음원 시각)
   - make_full.py off=8.0 → 영상 시각 = 음원 + 8 = 64.75
   - 로컬 전곡 MP4(유튜브 cLGlngmYsLk와 동일, 270.5초) 64.75~66초 프레임에 해당 가사 자막 확인
   실패해도 페이지에 영향 없음. */
(function () {
  'use strict';
  var YT_ID = 'cLGlngmYsLk';
  var LABEL = 'mom';
  var HIGHLIGHT_START = 64.75;
  var HIGHLIGHT_END = 97.3; /* 첫 후렴 끝(음원 89.35 + 8). 무음 자동재생일 때만 이 구간 반복 */
  var START_INT = 64; /* IFrame start 파라미터는 정수. 첫 소절이 잘리지 않게 약간 앞 */

  var started = {}, ended = {};
  function ev(name, label, ms) {
    try {
      if (window.BLOOME_TRACK && typeof window.BLOOME_TRACK.ev === 'function') {
        window.BLOOME_TRACK.ev(name, label || '', ms);
      }
    } catch (e) {}
  }
  function onState(label, data) {
    if (data === 1 && !started[label]) { started[label] = true; ev('video_play', label); }
    if (data === 0 && !ended[label]) { ended[label] = true; ev('video_complete', label); }
  }

  function disableCaptions(p) {
    try { if (p && typeof p.unloadModule === 'function') p.unloadModule('captions'); } catch (e) {}
    try { if (p && typeof p.unloadModule === 'function') p.unloadModule('cc'); } catch (e) {}
  }

  var pending = [];
  function whenApi(fn) {
    if (window.YT && YT.Player) { try { fn(); } catch (e) {} return; }
    pending.push(fn);
  }
  function hook(id, label) {
    whenApi(function () {
      new YT.Player(id, {
        events: {
          onReady: function (e) { try { disableCaptions(e.target); } catch (x) {} },
          onStateChange: function (e) {
            try { disableCaptions(e.target); } catch (x) {}
            try { onState(label, e.data); } catch (x) {}
          }
        }
      });
    });
  }

  var prevReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = function () {
    if (typeof prevReady === 'function' && prevReady !== window.onYouTubeIframeAPIReady) {
      try { prevReady(); } catch (e) {}
    }
    var q = pending.slice();
    pending.length = 0;
    q.forEach(function (fn) { try { fn(); } catch (e) {} });
  };
  if (!(window.YT && YT.Player)) {
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    document.head.appendChild(s);
  } else if (pending.length) {
    window.onYouTubeIframeAPIReady();
  }

  /* ---------- 히어로 자동재생 ---------- */
  var box = document.getElementById('hero-ytwrap');
  var mount = document.getElementById('hero-yt');
  var btnUnmute = document.getElementById('hero-unmute');
  var btnStart = document.getElementById('hero-fromstart');
  var heroPlayer = null;
  var loopOn = true;
  var autoplaySent = false;
  var unlocked = false;
  var tickTimer = 0;
  var watchedMs = 0;
  var lastTick = 0;
  var timeMarks = [15000, 30000, 60000];
  var timeSent = {};
  var reduceMotion = false;
  try { reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  function showPlaying() {
    if (box) box.classList.add('is-on');
  }
  function markWatched() {
    var now = Date.now();
    if (lastTick) {
      var add = now - lastTick;
      if (add > 0 && add < 2000) watchedMs += add;
    }
    lastTick = now;
    for (var i = 0; i < timeMarks.length; i++) {
      var m = timeMarks[i];
      if (!timeSent[m] && watchedMs >= m) {
        timeSent[m] = true;
        ev('video_time', LABEL, m);
      }
    }
  }
  function stopWatch() { lastTick = 0; }

  function inHighlightLoop() {
    if (!loopOn || !heroPlayer || typeof heroPlayer.getCurrentTime !== 'function') return;
    try {
      var t = heroPlayer.getCurrentTime();
      if (t >= HIGHLIGHT_END) heroPlayer.seekTo(HIGHLIGHT_START, true);
    } catch (e) {}
  }

  function startTicks() {
    if (tickTimer) return;
    tickTimer = setInterval(function () {
      try {
        if (!heroPlayer || typeof heroPlayer.getPlayerState !== 'function') return;
        var st = heroPlayer.getPlayerState();
        if (st === 1) { markWatched(); inHighlightLoop(); }
        else stopWatch();
      } catch (e) { stopWatch(); }
    }, 250);
  }

  function unlockLoop() { loopOn = false; unlocked = true; }

  function doUnmute() {
    if (!heroPlayer) return;
    try {
      unlockLoop();
      heroPlayer.unMute();
      if (typeof heroPlayer.setVolume === 'function') heroPlayer.setVolume(100);
      heroPlayer.playVideo();
      ev('unmute', LABEL);
      if (btnUnmute) btnUnmute.hidden = true;
    } catch (e) {}
  }

  function playFromStart() {
    if (!heroPlayer) return;
    try {
      unlockLoop();
      heroPlayer.unMute();
      if (typeof heroPlayer.setVolume === 'function') heroPlayer.setVolume(100);
      heroPlayer.seekTo(0, true);
      heroPlayer.playVideo();
      ev('play_from_start', LABEL);
      if (btnUnmute) btnUnmute.hidden = true;
    } catch (e) {}
  }

  function initHero() {
    if (!mount || heroPlayer) return;
    whenApi(function () {
      heroPlayer = new YT.Player('hero-yt', {
        host: 'https://www.youtube-nocookie.com',
        videoId: YT_ID,
        playerVars: {
          autoplay: reduceMotion ? 0 : 1,
          mute: 1,
          playsinline: 1,
          start: START_INT,
          rel: 0,
          modestbranding: 1,
          controls: 0,
          fs: 1,
          cc_load_policy: 0,
          iv_load_policy: 3,
          origin: location.origin
        },
        events: {
          onReady: function (e) {
            try {
              var p = e.target;
              disableCaptions(p);
              p.mute();
              if (reduceMotion) {
                try { p.cueVideoById({ videoId: YT_ID, startSeconds: HIGHLIGHT_START }); } catch (x) {}
                return;
              }
              p.seekTo(HIGHLIGHT_START, true);
              var pr = p.playVideo();
              if (pr && typeof pr.catch === 'function') pr.catch(function () {});
            } catch (x) {}
          },
          onStateChange: function (e) {
            try {
              disableCaptions(e.target);
              var data = e.data;
              if (data === 1) {
                showPlaying();
                startTicks();
                lastTick = Date.now();
                if (!autoplaySent) {
                  autoplaySent = true;
                  ev('hero_video_autoplay', LABEL);
                }
                onState(LABEL, 1);
              } else if (data === 0) {
                stopWatch();
                if (!loopOn) onState(LABEL, 0);
                else if (heroPlayer) {
                  try { heroPlayer.seekTo(HIGHLIGHT_START, true); heroPlayer.playVideo(); } catch (x) {}
                }
              } else {
                stopWatch();
              }
            } catch (x) {}
          }
        }
      });
    });
  }

  if (box && mount) initHero();
  if (btnUnmute) btnUnmute.addEventListener('click', function () { doUnmute(); });
  if (btnStart) btnStart.addEventListener('click', function () { playFromStart(); });

  /* lite embeds: thumbnail until tap, then youtube-nocookie iframe */
  var active = null;
  function pauseHero() {
    try { if (heroPlayer && typeof heroPlayer.pauseVideo === 'function') heroPlayer.pauseVideo(); } catch (e) {}
  }
  function loadLite(btn) {
    var id = btn.getAttribute('data-ytid');
    var label = btn.getAttribute('data-ytlabel') || id;
    if (!id || btn.getAttribute('data-loaded') === '1') return;
    if (active && active !== btn) {
      try {
        var old = active.querySelector('iframe');
        if (old && old.contentWindow) old.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
      } catch (e) {}
    }
    pauseHero();
    var iframeId = 'ytlite-' + id;
    var iframe = document.createElement('iframe');
    iframe.id = iframeId;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.title = btn.getAttribute('aria-label') || '영상';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
      '?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&autoplay=1&cc_load_policy=0&iv_load_policy=3';
    btn.innerHTML = '';
    btn.appendChild(iframe);
    btn.setAttribute('data-loaded', '1');
    active = btn;
    hook(iframeId, label);
  }
  document.querySelectorAll('.ytlite[data-ytid]').forEach(function (btn) {
    btn.addEventListener('click', function () { loadLite(btn); });
  });

  /* carousel snap + dots */
  var rail = document.getElementById('song-rail');
  var dots = document.getElementById('song-dots');
  if (rail && dots) {
    var cards = [].slice.call(rail.querySelectorAll('.song-card'));
    var dotBtns = [].slice.call(dots.querySelectorAll('button'));
    function current() {
      var left = rail.scrollLeft, w = rail.clientWidth, best = 0, bestD = Infinity;
      cards.forEach(function (c, i) {
        var d = Math.abs(c.offsetLeft - left);
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    }
    function paint(i) {
      dotBtns.forEach(function (b, n) {
        var on = n === i;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    function go(i) {
      if (!cards[i]) return;
      rail.scrollTo({ left: cards[i].offsetLeft, behavior: 'smooth' });
      paint(i);
    }
    var timer = 0;
    rail.addEventListener('scroll', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { paint(current()); }, 60);
    }, { passive: true });
    dotBtns.forEach(function (b, i) {
      b.addEventListener('click', function () { go(i); });
    });
    rail.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var n = current() + (e.key === 'ArrowRight' ? 1 : -1);
      go(Math.max(0, Math.min(cards.length - 1, n)));
    });
  }
})();
