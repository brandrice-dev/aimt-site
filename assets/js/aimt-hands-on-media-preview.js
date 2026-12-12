/* AIMT Hands-On — owner-media insertion point.
 *
 * Edit this ONE file after approved, genuine ATRIUM/AIMT photos/videos are
 * uploaded to /assets/images/marketing/hands-on/. Empty src = placeholder.
 * Never substitute stock, synthetic class photos or other people's sessions.
 * Confirm consent, privacy rights, captions and exact clip identity.
 *
 * This is only a public DESIGN PREVIEW media helper. It performs no credential,
 * auth, seat, student progress or checkout requests.
 */
(function () {
  'use strict';

  // Fill an image's src AND specific alt description together.
  // For video, supply a real MP4, accurate poster, VTT captions and label.
  var approvedMedia = {
    H01: { kind: 'image', src: '', alt: '' }, // Hero wide training environment
    H02: { kind: 'image', src: '', alt: '' }, // Educator coaching student
    H03: { kind: 'image', src: '', alt: '' }, // Scalp observation
    H04: { kind: 'image', src: '', alt: '' }, // Practical station work
    H05: { kind: 'image', src: '', alt: '' }, // One-to-one feedback
    I01: { kind: 'image', src: '', alt: '' }, // Real portrait of Cady Brandt, lead instructor
    V01: { kind: 'video', src: '', poster: '', captions: '', label: '' } // Real instructor technique demo
  };
  function safeMediaPath(value, extensions) {
    return typeof value === 'string' &&
      new RegExp('^/assets/images/marketing/hands-on/[A-Za-z0-9_./-]+\\.(' + extensions + ')$', 'i').test(value) &&
      value.indexOf('..') === -1;
  }
  function buildMedia(entry, slot) {
    if (!entry || !entry.src) return null;
    if (entry.kind === 'image') {
      if (!safeMediaPath(entry.src, 'webp|png|jpg|jpeg') || !entry.alt || !entry.alt.trim()) return null;
      var image = document.createElement('img');
      image.className = 'real-media';
      image.src = entry.src;
      image.alt = entry.alt;
      image.decoding = 'async';
      image.loading = slot.getAttribute('data-media-slot') === 'H01' ? 'eager' : 'lazy';
      return image;
    }
    if (entry.kind === 'video') {
      if (!safeMediaPath(entry.src, 'mp4|webm') ||
          !safeMediaPath(entry.poster, 'webp|png|jpg|jpeg') ||
          !safeMediaPath(entry.captions, 'vtt') || !entry.label || !entry.label.trim()) return null;
      var video = document.createElement('video');
      video.className = 'real-media';
      video.setAttribute('controls', '');
      video.setAttribute('playsinline', '');
      video.preload = 'none';
      video.poster = entry.poster;
      video.setAttribute('aria-label', entry.label);
      var source = document.createElement('source');
      source.src = entry.src;
      source.type = /\.webm$/i.test(entry.src) ? 'video/webm' : 'video/mp4';
      video.appendChild(source);
      var captions = document.createElement('track');
      captions.kind = 'captions';
      captions.src = entry.captions;
      captions.srclang = 'en';
      captions.label = 'English';
      captions.default = true;
      video.appendChild(captions);
      return video;
    }
    return null;
  }
  document.querySelectorAll('[data-media-slot]').forEach(function (slot) {
    var entry = approvedMedia[slot.getAttribute('data-media-slot')];
    var content = buildMedia(entry, slot);
    if (!content) return; // Preserve labeled placeholder until verified media is ready.
    slot.removeAttribute('role');
    slot.removeAttribute('aria-label');
    slot.appendChild(content);
    slot.classList.add('has-real-media');
  });
}());
