// ==UserScript==
// @name         AirPlay Button
// @description  Adds an AirPlay button to videos on web pages, including embedded players.
// @version      1.3
// @namespace    https://github.com/kristjanspan-cell/airplay-button
// @updateURL    https://raw.githubusercontent.com/kristjanspan-cell/airplay-button/main/airplay-button.user.js
// @downloadURL  https://raw.githubusercontent.com/kristjanspan-cell/airplay-button/main/airplay-button.user.js
// @match        *://*/*
// @run-at       document-start
// @inject-into  content
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (window.__airplayButton) return;
  window.__airplayButton = true;

  // Detect when the video lives in an iframe served from a different website.
  // The script must be allowed to run there, and the player can be opened in
  // its own tab as a reliable fallback.
  const isCrossOriginFrame = (() => {
    try {
      return window.top !== window.self && window.top.location.origin !== window.location.origin;
    } catch (err) {
      return window.top !== window.self;
    }
  })();

  console.info(`[AirPlay Button] v1.3 loaded in ${isCrossOriginFrame ? 'a cross-origin iframe' : (window.top === window.self ? 'the top frame' : 'a same-origin iframe')}`);

  // Only Safari can hand a video to an Apple TV.
  if (!('webkitShowPlaybackTargetPicker' in HTMLVideoElement.prototype)) {
    console.info('[AirPlay Button] AirPlay API unavailable in this context; aborting.');
    return;
  }

  const MIN_WIDTH = 200;
  const MIN_HEIGHT = 110;
  const HIDE_AFTER = 3000;
  const RESCAN_EVERY = 2000;
  const known = new WeakSet();
  const watched = new WeakSet();
  const videos = new Set();
  let current = null;
  let ui = null;
  let hideTimer = 0;

  // Most players (YouTube, Twitch, Vimeo, ...) feed the video through Media
  // Source Extensions, so the address is a blob:. Safari can still hand those
  // over to an Apple TV once x-webkit-airplay="allow" is set, so do not block
  // them. Only a live MediaStream (webcam, screen share) has no address the
  // TV could ever fetch.
  const canHandOver = (video) => {
    if (video.srcObject) return false;
    return !!(video.currentSrc || video.src);
  };

  const allowAirPlay = (video) => {
    if (video.getAttribute('x-webkit-airplay') !== 'allow') video.setAttribute('x-webkit-airplay', 'allow');
    if (video.disableRemotePlayback) video.disableRemotePlayback = false;
    if (video.webkitWirelessVideoPlaybackDisabled) video.webkitWirelessVideoPlaybackDisabled = false;
  };

  const buildUi = () => {
    const host = document.createElement('airplay-button');
    const root = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    const openBtn = document.createElement('button');
    const note = document.createElement('div');
    Object.assign(host.style, {
      all: 'initial', position: 'fixed', zIndex: '2147483647', display: 'none', pointerEvents: 'none',
    });
    Object.assign(button.style, {
      font: '600 13px -apple-system, sans-serif', color: '#fff', background: 'rgba(0,0,0,.75)',
      border: '1px solid rgba(255,255,255,.45)', borderRadius: '8px', padding: '8px 12px',
      cursor: 'pointer', pointerEvents: 'auto',
    });
    Object.assign(openBtn.style, {
      font: '600 12px -apple-system, sans-serif', color: '#9ecbff', background: 'rgba(0,0,0,.6)',
      border: '1px solid rgba(255,255,255,.3)', borderRadius: '8px', padding: '6px 10px',
      cursor: 'pointer', pointerEvents: 'auto', marginTop: '6px', display: 'none',
    });
    Object.assign(note.style, {
      font: '13px/1.4 -apple-system, sans-serif', color: '#fff', background: 'rgba(0,0,0,.85)',
      borderRadius: '8px', padding: '8px 12px', marginTop: '6px', maxWidth: '280px', display: 'none',
    });
    button.type = 'button';
    openBtn.type = 'button';
    openBtn.textContent = 'Open player in new tab ↗';
    note.setAttribute('role', 'status');
    // Keep the player underneath from also reacting (pausing, opening an advert).
    for (const el of [button, openBtn]) {
      for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick']) {
        el.addEventListener(type, (e) => e.stopPropagation());
      }
    }
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!current) return;
      allowAirPlay(current);
      if (current.srcObject) {
        say('This video is a live camera or screen share. Use Screen Mirroring for this one.');
        return;
      }
      if (!current.currentSrc && !current.src) {
        say('Start the video first, then try again.');
        return;
      }
      try {
        current.webkitShowPlaybackTargetPicker();
        if (isCrossOriginFrame) say('If the AirPlay list doesn’t open, tap “Open player in new tab”.');
      } catch (err) {
        say('Safari could not open the AirPlay list. Start the video, then try again.');
      }
    });
    openBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.open(window.location.href, '_blank');
    });
    root.append(button, openBtn, note);
    return { host, button, openBtn, note };
  };

  const say = (text) => {
    ui.note.textContent = text;
    ui.note.style.display = 'block';
    wake(7000);
  };

  const isUsable = (video) => {
    const r = video.getBoundingClientRect();
    return video.isConnected && r.width >= MIN_WIDTH && r.height >= MIN_HEIGHT
      && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };

  const place = () => {
    if (!ui || !current) return;
    const full = document.fullscreenElement || document.webkitFullscreenElement;
    const parent = full && full !== current ? (full.shadowRoot ?? full) : document.documentElement;
    if (ui.host.parentNode !== parent) parent.append(ui.host);
    const r = current.getBoundingClientRect();
    ui.host.style.left = `${Math.max(r.left, 0) + 12}px`;
    ui.host.style.top = `${Math.max(r.top, 0) + 12}px`;
    ui.button.textContent = current.webkitCurrentPlaybackTargetIsWireless ? 'On Apple TV' : 'AirPlay';
    ui.button.style.opacity = canHandOver(current) ? '1' : '.6';
    ui.openBtn.style.display = isCrossOriginFrame ? 'block' : 'none';
  };

  const hide = () => {
    if (!ui) return;
    ui.host.style.display = 'none';
    ui.note.style.display = 'none';
  };

  const wake = (ms = HIDE_AFTER) => {
    if (!current || !isUsable(current)) return hide();
    ui ??= buildUi();
    place();
    ui.host.style.display = 'block';
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, ms);
  };

  const pick = (video) => {
    if (video !== current && ui) ui.note.style.display = 'none';
    current = video;
    wake();
  };

  const adopt = (video) => {
    videos.add(video);
    if (known.has(video)) return;
    known.add(video);
    allowAirPlay(video);
    for (const type of ['play', 'playing', 'loadedmetadata']) video.addEventListener(type, () => pick(video));
    // Players can swap sources (ads, quality changes) and reset the flag.
    video.addEventListener('loadstart', () => {
      allowAirPlay(video);
      if (current === video) place();
    });
    video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () => pick(video));
    if (!current || !isUsable(current)) pick(video);
  };

  const watch = (root) => {
    if (watched.has(root)) return;
    watched.add(root);
    new MutationObserver((changes) => {
      for (const c of changes) c.addedNodes.forEach((n) => n.nodeType === 1 && n !== ui?.host && scan(n));
    }).observe(root, { childList: true, subtree: true });
  };

  // Many players keep their video inside a shadow root, so look in those too.
  const scan = (node) => {
    const elements = [node, ...node.querySelectorAll('*')];
    for (const el of elements) {
      if (el instanceof HTMLVideoElement) adopt(el);
      if (el.shadowRoot && el !== ui?.host) {
        watch(el.shadowRoot);
        scan(el.shadowRoot);
      }
    }
  };

  const videoAt = (x, y) => {
    const inside = (v) => {
      const r = v.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    if (current && isUsable(current) && inside(current)) return current;
    for (const v of videos) if (!v.isConnected) videos.delete(v);
    return [...videos].find((v) => isUsable(v) && inside(v));
  };

  let lastMove = 0;
  let lastScan = 0;
  document.addEventListener('mousemove', (e) => {
    if (e.timeStamp - lastMove < 150) return;
    lastMove = e.timeStamp;
    let video = videoAt(e.clientX, e.clientY);
    if (!video && e.timeStamp - lastScan > RESCAN_EVERY) {
      // A shadow root added to an existing element is not reported, so look again.
      lastScan = e.timeStamp;
      scan(document);
      video = videoAt(e.clientX, e.clientY);
    }
    if (!video) return;
    if (video !== current) return pick(video);
    if (ui?.note.style.display !== 'block') wake();
  }, { capture: true, passive: true });

  for (const type of ['scroll', 'resize', 'fullscreenchange', 'webkitfullscreenchange']) {
    addEventListener(type, place, { capture: true, passive: true });
  }

  watch(document);
  document.addEventListener('DOMContentLoaded', () => scan(document));
  scan(document);
})();
