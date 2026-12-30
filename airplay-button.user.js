// ==UserScript==
// @name         AirPlay Button
// @description  Adds an AirPlay button to videos on web pages, including embedded players.
// @version      1.1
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
  // Only Safari can hand a video to an Apple TV.
  if (!('webkitShowPlaybackTargetPicker' in HTMLVideoElement.prototype)) return;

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

  // A blob: address means the page feeds the video in pieces from memory.
  // The Apple TV cannot fetch that, unless the player also lists a normal address.
  const canHandOver = (video) => {
    if (video.srcObject) return false;
    const src = video.currentSrc || video.src;
    if (!src.startsWith('blob:')) return true;
    return [...video.querySelectorAll('source')].some((s) => /^https?:/.test(s.src));
  };

  const allowAirPlay = (video) => {
    if (video.getAttribute('x-webkit-airplay') !== 'allow') video.setAttribute('x-webkit-airplay', 'allow');
    if (video.disableRemotePlayback) video.disableRemotePlayback = false;
  };

  const buildUi = () => {
    const host = document.createElement('airplay-button');
    const root = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    const note = document.createElement('div');
    Object.assign(host.style, {
      all: 'initial', position: 'fixed', zIndex: '2147483647', display: 'none', pointerEvents: 'none',
    });
    Object.assign(button.style, {
      font: '600 13px -apple-system, sans-serif', color: '#fff', background: 'rgba(0,0,0,.75)',
      border: '1px solid rgba(255,255,255,.45)', borderRadius: '8px', padding: '8px 12px',
      cursor: 'pointer', pointerEvents: 'auto',
    });
    Object.assign(note.style, {
      font: '13px/1.4 -apple-system, sans-serif', color: '#fff', background: 'rgba(0,0,0,.85)',
      borderRadius: '8px', padding: '8px 12px', marginTop: '6px', maxWidth: '280px', display: 'none',
    });
    button.type = 'button';
    note.setAttribute('role', 'status');
    // Keep the player underneath from also reacting (pausing, opening an advert).
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick']) {
      button.addEventListener(type, (e) => e.stopPropagation());
    }
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!current) return;
      if (!canHandOver(current)) {
        say('This player can’t send its video to the Apple TV. Use Screen Mirroring for this one.');
        return;
      }
      allowAirPlay(current);
      try {
        current.webkitShowPlaybackTargetPicker();
      } catch (err) {
        say('Safari could not open the AirPlay list. Start the video, then try again.');
      }
    });
    root.append(button, note);
    return { host, button, note };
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
