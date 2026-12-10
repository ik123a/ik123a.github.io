/* ==========================================================================
   ISHAAN KUMAR — SYSTEM DOSSIER · behaviour layer
   No dependencies. Every DOM lookup is null-guarded so a markup change can
   never throw and strand the page. All motion is gated on
   prefers-reduced-motion, and the rAF loop parks itself when the tab is
   hidden.
   ========================================================================== */
(function () {
  'use strict';

  var $  = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------------ *
   * 1. BOOT PRELOADER
   * Ticks a mono counter while the page settles, then lifts. The
   * setTimeout fallback guarantees the overlay never traps the user if
   * some resource hangs.
   * ------------------------------------------------------------------ */
  (function boot() {
    var el   = document.getElementById('boot');
    var num  = document.getElementById('boot-count');
    var fill = document.getElementById('boot-fill');
    if (!el) return;

    var done = false;
    var shown = 0;

    function finish() {
      if (done) return;
      done = true;
      if (num)  num.textContent = '100';
      if (fill) fill.style.width = '100%';
      window.setTimeout(function () {
        el.classList.add('is-done');
        document.body.classList.remove('is-locked');
        window.setTimeout(function () { el.setAttribute('hidden', ''); }, 600);
      }, 180);
    }

    if (reduceMotion.matches) { finish(); return; }

    document.body.classList.add('is-locked');
    var start = performance.now();
    var SPAN = 1100;

    (function tick(now) {
      var t = Math.min((now - start) / SPAN, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      var val = Math.floor(eased * 100);
      if (val !== shown) {
        shown = val;
        if (num)  num.textContent = ('00' + val).slice(-3);
        if (fill) fill.style.width = val + '%';
      }
      if (t < 1) requestAnimationFrame(tick);
    })(start);

    window.addEventListener('load', function () { window.setTimeout(finish, 260); });
    window.setTimeout(finish, 2600);
  })();

  /* ------------------------------------------------------------------ *
   * 2. STAGGERED REVEALS
   * data-d becomes --d so CSS owns the delay maths. Without JS the
   * `.reveal` rules never apply, so every element is visible by default.
   * ------------------------------------------------------------------ */
  (function reveals() {
    var items = $$('.reveal');
    if (!items.length) return;

    items.forEach(function (el) {
      var d = el.getAttribute('data-d');
      if (d) el.style.setProperty('--d', d);
    });

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    var pending = items.slice();

    function sweep() {
      var h = window.innerHeight;
      for (var i = pending.length - 1; i >= 0; i--) {
        var el = pending[i];
        var r = el.getBoundingClientRect();
        if (r.top < h * 1.25 && r.bottom > -h * 0.25) {
          el.classList.add('is-in');
          io.unobserve(el);
          pending.splice(i, 1);
        }
      }
    }

    var queued = false;
    window.addEventListener('scroll', function () {
      if (queued || !pending.length) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; sweep(); });
    }, { passive: true });
    window.addEventListener('resize', sweep, { passive: true });

    items.forEach(function (el) { io.observe(el); });
    sweep();
  })();

  (function heroLines() {
    var lines = $$('.hero__title .line');
    if (!lines.length) return;

    lines.forEach(function (el) {
      var d = el.getAttribute('data-d');
      if (d) el.style.setProperty('--d', d);
    });

    if (reduceMotion.matches) {
      lines.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    window.requestAnimationFrame(function () {
      lines.forEach(function (el) { el.classList.add('is-in'); });
    });
  })();

  /* ------------------------------------------------------------------ *
   * 3. SIGNAL BUS
   * A sparse orthogonal schematic — square nodes joined by straight
   * horizontal/vertical traces, with a pulse travelling a random edge.
   * Reads as a dependency graph, not a particle field.
   * ------------------------------------------------------------------ */
  (function signalBus() {
    var cv = document.getElementById('signal-bus');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');

    var COLS = 7, ROWS = 9;
    var nodes = [];
    var edges = [];
    var pulses = [];
    var w = 0, h = 0;
    var raf = 0, running = false, spawnAt = 0;

    var INK_NODE = 'rgba(242,238,230,0.34)';
    var INK_EDGE = 'rgba(242,238,230,0.10)';
    var SIGNAL   = '#FF4A1C';
    var MINT     = '#5EE6C4';

    function build() {
      // Palette follows the ink/paper theme toggle.
      if (document.documentElement.getAttribute('data-theme') === 'light') {
        INK_NODE = 'rgba(23,20,16,0.36)';
        INK_EDGE = 'rgba(23,20,16,0.14)';
        SIGNAL   = '#C7330D';
        MINT     = '#0B6B52';
      } else {
        INK_NODE = 'rgba(242,238,230,0.34)';
        INK_EDGE = 'rgba(242,238,230,0.10)';
        SIGNAL   = '#FF4A1C';
        MINT     = '#5EE6C4';
      }
      var host = cv.parentElement;
      var rect = host.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      cv.width  = Math.floor(w * dpr);
      cv.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var padX = w * 0.11;
      var padY = h * 0.13;
      var iw = (w - padX * 2) / (COLS - 1);
      var ih = (h - padY * 2) / (ROWS - 1);

      nodes = [];
      for (var r = 0; r < ROWS; r++) {
        var row = [];
        for (var c = 0; c < COLS; c++) {
          // Jitter keeps the lattice from reading as a spreadsheet.
          row.push({
            x: padX + c * iw + (Math.random() - 0.5) * iw * 0.28,
            y: padY + r * ih + (Math.random() - 0.5) * ih * 0.28
          });
        }
        nodes.push(row);
      }

      edges = [];
      for (var r2 = 0; r2 < ROWS; r2++) {
        for (var c2 = 0; c2 < COLS; c2++) {
          if (c2 < COLS - 1 && Math.random() < 0.62) {
            edges.push({ a: nodes[r2][c2], b: nodes[r2][c2 + 1] });
          }
          if (r2 < ROWS - 1 && Math.random() < 0.5) {
            edges.push({ a: nodes[r2][c2], b: nodes[r2 + 1][c2] });
          }
        }
      }
      return true;
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 1;
      ctx.strokeStyle = INK_EDGE;
      ctx.beginPath();
      for (var i = 0; i < edges.length; i++) {
        var e = edges[i];
        ctx.moveTo(e.a.x, e.a.y);
        ctx.lineTo(e.b.x, e.b.y);
      }
      ctx.stroke();

      ctx.fillStyle = INK_NODE;
      for (var r = 0; r < nodes.length; r++) {
        for (var c = 0; c < nodes[r].length; c++) {
          var n = nodes[r][c];
          ctx.fillRect(n.x - 1.5, n.y - 1.5, 3, 3);
        }
      }

      for (var p = pulses.length - 1; p >= 0; p--) {
        var pu = pulses[p];
        var t = pu.t;
        var x = pu.e.a.x + (pu.e.b.x - pu.e.a.x) * t;
        var y = pu.e.a.y + (pu.e.b.y - pu.e.a.y) * t;

        // Trail: three fading squares behind the head.
        for (var k = 1; k <= 3; k++) {
          var tt = Math.max(0, t - k * 0.045);
          var tx = pu.e.a.x + (pu.e.b.x - pu.e.a.x) * tt;
          var ty = pu.e.a.y + (pu.e.b.y - pu.e.a.y) * tt;
          ctx.fillStyle = k === 1
            ? 'rgba(255,74,28,0.55)'
            : 'rgba(255,74,28,' + (0.2 / k) + ')';
          ctx.fillRect(tx - 1.5, ty - 1.5, 3, 3);
        }

        ctx.fillStyle = pu.alt ? MINT : SIGNAL;
        ctx.fillRect(x - 2.5, y - 2.5, 5, 5);

        pu.t += pu.speed;
        if (pu.t >= 1) pulses.splice(p, 1);
      }
    }

    function frame(now) {
      if (!running) return;
      if (now - spawnAt > 620 && edges.length && pulses.length < 5) {
        spawnAt = now;
        pulses.push({
          e: edges[(Math.random() * edges.length) | 0],
          t: 0,
          speed: 0.0075 + Math.random() * 0.0075,
          alt: Math.random() < 0.28
        });
      }
      draw();
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running || reduceMotion.matches || !edges.length) return;
      running = true;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    if (!build()) return;

    if (reduceMotion.matches) {
      draw();                       // static schematic, no rAF at all
    } else {
      start();
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { stop(); } else { start(); }
      });
    }

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        if (!build()) return;
        pulses.length = 0;
        if (reduceMotion.matches) { draw(); } else { start(); }
      }, 220);
    }, { passive: true });

    window.addEventListener('ik-theme', function () {
      if (!build()) return;
      pulses.length = 0;
      if (reduceMotion.matches) draw();
    });
  })();

  /* ------------------------------------------------------------------ *
   * 4. HEADER STATE + SCROLL PROGRESS + RAIL READOUT
   * ------------------------------------------------------------------ */
  (function scrollChrome() {
    var head    = document.getElementById('masthead');
    var bar     = document.getElementById('progress-fill');
    var pct     = document.getElementById('scroll-pct');
    var ticking = false;

    function frame() {
      var y = window.pageYOffset || document.documentElement.scrollTop;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(y / max, 1) : 0;

      if (head) head.classList.toggle('is-stuck', y > 24);
      if (bar)  bar.style.width = (ratio * 100).toFixed(2) + '%';
      if (pct)  pct.textContent = ('00' + Math.round(ratio * 100)).slice(-3);

      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(frame);
    }, { passive: true });

    frame();
  })();

  /* ------------------------------------------------------------------ *
   * 5. ACTIVE SECTION → left rail + nav underline
   * ------------------------------------------------------------------ */
  (function sectionSpy() {
    var marks = $$('.rail__mark');
    var links = $$('.nav a');
    if (!('IntersectionObserver' in window)) return;

    var map = {};
    marks.forEach(function (m) { map[m.getAttribute('data-rail')] = m; });
    var linkMap = {};
    links.forEach(function (a) {
      var id = (a.getAttribute('href') || '').replace('#', '');
      if (id) linkMap[id] = a;
    });

    var sections = $$('[data-sec]');
    if (!sections.length) return;

    function activate(id) {
      marks.forEach(function (m) { m.classList.toggle('is-active', m.getAttribute('data-rail') === id); });
      links.forEach(function (a) { a.classList.remove('is-on'); });
      if (linkMap[id]) linkMap[id].classList.add('is-on');
    }

    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var id = entry.target.getAttribute('data-sec');
        visible[id] = entry.isIntersecting ? entry.intersectionRatio : 0;
      });
      var best = null, bestVal = 0;
      Object.keys(visible).forEach(function (id) {
        if (visible[id] > bestVal) { bestVal = visible[id]; best = id; }
      });
      if (best) activate(best);
    }, { threshold: [0, 0.15, 0.4, 0.75], rootMargin: '-20% 0px -30% 0px' });

    sections.forEach(function (s) { io.observe(s); });
  })();

  /* ------------------------------------------------------------------ *
   * 6. MOBILE NAV
   * ------------------------------------------------------------------ */
  (function mobileNav() {
    var btn  = document.getElementById('burger');
    var menu = document.getElementById('mobile-nav');
    if (!btn || !menu) return;

    function set(open) {
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      menu.hidden = !open;
    }

    btn.addEventListener('click', function () {
      set(btn.getAttribute('aria-expanded') !== 'true');
    });

    $$('a', menu).forEach(function (a) {
      a.addEventListener('click', function () { set(false); });
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') set(false);
    });
  })();

  /* ------------------------------------------------------------------ *
   * 7. REPO FILTERS + SEARCH + SORT
   * Domain filter and free-text search compose; the empty state and the
   * live status line always describe the combined view. Pressing "/" 
   * anywhere outside a text field jumps to search.
   * ------------------------------------------------------------------ */
  (function filters() {
    var bar    = $('.filters');
    var grid   = document.getElementById('repos');
    var status = document.getElementById('filter-status');
    if (!bar || !grid) return;

    var buttons = $$('.filter', bar);
    var cards   = $$('.repo', grid);
    var search  = document.getElementById('repo-search');
    var clearBtn = document.getElementById('repo-search-clear');
    var sortSel = document.getElementById('repo-sort');
    var empty   = document.getElementById('repos-empty');
    var resetBtn = document.getElementById('repos-reset');
    var searchWrap = search ? search.closest('.repo-search') : null;

    var activeKey = 'all';

    cards.forEach(function (card, i) { card.setAttribute('data-order', String(i)); });

    function activeLabel() {
      var b = bar.querySelector('.filter.is-on');
      return b ? b.textContent.replace(/\s*\d+\s*$/, '').trim() : 'All';
    }

    function starCount(card) {
      var s = card.querySelector('.repo__stars');
      var m = s ? s.textContent.match(/\d+/) : null;
      return m ? parseInt(m[0], 10) : 0;
    }

    function repoName(card) {
      var a = card.querySelector('.repo__name a');
      return a ? a.textContent.trim().toLowerCase() : '';
    }

    function apply() {
      var q = search ? search.value.trim().toLowerCase() : '';
      var shown = 0;

      cards.forEach(function (card) {
        var matchDomain = activeKey === 'all' || card.getAttribute('data-domain') === activeKey;
        var matchSearch = !q || card.textContent.toLowerCase().indexOf(q) > -1;
        var show = matchDomain && matchSearch;
        card.classList.toggle('is-hidden', !show);
        if (show) shown++;
      });

      if (clearBtn) clearBtn.hidden = !q;
      if (searchWrap) searchWrap.classList.toggle('has-query', !!q);
      if (empty) empty.hidden = shown !== 0;

      if (status) {
        if (q) {
          status.textContent = 'Showing ' + shown + ' matching "' + search.value.trim() + '"' +
            (activeKey !== 'all' ? ' in ' + activeLabel() : '');
        } else {
          status.textContent = activeKey === 'all'
            ? 'Showing all ' + shown + ' repositories'
            : 'Showing ' + shown + ' in ' + activeLabel();
        }
      }
    }

    function applySort(mode) {
      var sorted = cards.slice();
      if (mode === 'stars') {
        sorted.sort(function (a, b) { return starCount(b) - starCount(a); });
      } else if (mode === 'name') {
        sorted.sort(function (a, b) {
          var na = repoName(a), nb = repoName(b);
          return na < nb ? -1 : (na > nb ? 1 : 0);
        });
      } else if (mode === 'updated') {
        sorted.sort(function (a, b) {
          var da = a.getAttribute('data-updated') || '';
          var db = b.getAttribute('data-updated') || '';
          return db < da ? -1 : (db > da ? 1 : 0);
        });
      } else {
        sorted.sort(function (a, b) {
          return parseInt(a.getAttribute('data-order'), 10) - parseInt(b.getAttribute('data-order'), 10);
        });
      }
      sorted.forEach(function (card) { grid.appendChild(card); });
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeKey = btn.getAttribute('data-filter');
        buttons.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        apply();
      });
    });

    if (search) search.addEventListener('input', apply);

    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!search) return;
      search.value = '';
      apply();
      search.focus();
    });

    if (sortSel) sortSel.addEventListener('change', function () { applySort(sortSel.value); });

    if (resetBtn) resetBtn.addEventListener('click', function () {
      activeKey = 'all';
      buttons.forEach(function (b, i) {
        b.classList.toggle('is-on', i === 0);
        b.setAttribute('aria-pressed', String(i === 0));
      });
      if (search) search.value = '';
      if (sortSel) { sortSel.value = 'curated'; applySort('curated'); }
      apply();
      if (search) search.focus();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || !search) return;
      var t = e.target;
      var tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      e.preventDefault();
      search.focus();
      if (search.select) search.select();
    });

    apply();
  })();

  /* ------------------------------------------------------------------ *
   * 8. STAT COUNTERS
   * ------------------------------------------------------------------ */
  (function counters() {
    var nums = $$('[data-count]');
    if (!nums.length) return;

    function run(el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (isNaN(target)) return;
      if (reduceMotion.matches) { el.textContent = String(target); return; }

      var dur = 1500;
      var t0 = performance.now();
      (function step(now) {
        var t = Math.min((now - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(step);
      })(t0);
    }

    if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        run(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.5 });

    nums.forEach(function (el) { io.observe(el); });
  })();

  /* ------------------------------------------------------------------ *
   * 9. CONTRIBUTION GRAPH FALLBACK
   * The external chart is a third-party service; if it 404s or is blocked,
   * swap in a CSS dot-matrix so the panel is never empty.
   * ------------------------------------------------------------------ */
  (function chart() {
    var img = document.getElementById('chart');
    var fb  = document.getElementById('chart-fallback');
    var note = document.getElementById('signal-note');
    if (!img) return;

    function fail() {
      if (img) img.style.display = 'none';
      if (fb)  fb.hidden = false;
      if (note) note.textContent = 'ik123a \u00b7 graph unavailable offline';
    }

    img.addEventListener('error', fail);
    // If the image never settles (blocked, offline), fail after a beat.
    window.setTimeout(function () {
      if (img.complete && img.naturalWidth === 0) fail();
    }, 6000);
  })();

  /* ------------------------------------------------------------------ *
   * 9. CARD SPOTLIGHT (fine pointers only)
   * ------------------------------------------------------------------ */
  (function spotlight() {
    if (reduceMotion.matches || !window.matchMedia('(pointer: fine)').matches) return;
    document.addEventListener('pointermove', function (e) {
      var t = e.target;
      var card = (t && t.closest) ? t.closest('.feat, .repo') : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  })();

  /* ------------------------------------------------------------------ *
   * 10. LIVE IST CLOCKS
   * ------------------------------------------------------------------ */
  (function clocks() {
    var els = $$('.js-clock');
    if (!els.length) return;

    function tick() {
      var txt;
      try {
        txt = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false
        }).format(new Date()) + ' IST';
      } catch (err) {
        var d = new Date();
        txt = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) +
              ':' + ('0' + d.getSeconds()).slice(-2);
      }
      els.forEach(function (el) { el.textContent = txt; });
    }

    tick();
    window.setInterval(tick, 1000);
  })();

  /* ------------------------------------------------------------------ *
   * 11. INK / PAPER THEME TOGGLE
   * ------------------------------------------------------------------ */
  (function themeToggle() {
    var btns = $$('.theme-toggle');
    if (!btns.length) return;

    function isLight() {
      return document.documentElement.getAttribute('data-theme') === 'light';
    }

    function sync() {
      var light = isLight();
      btns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(light));
        b.setAttribute('aria-label', light ? 'Switch to ink theme' : 'Switch to paper theme');
        var label = b.querySelector('.theme-toggle__label');
        if (label) {
          label.textContent = b.classList.contains('mnav__toggle')
            ? (light ? 'Ink theme' : 'Paper theme')
            : (light ? 'INK' : 'PAPER');
        }
      });
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var next = isLight() ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('ik-theme', next); } catch (e) {}
        sync();
        window.dispatchEvent(new window.CustomEvent('ik-theme'));
      });
    });

    sync();
  })();

  /* ------------------------------------------------------------------ *
   * 12. MARQUEE PAUSE
   * ------------------------------------------------------------------ */
  (function marqueeToggle() {
    var btn = document.getElementById('marquee-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var paused = document.body.classList.toggle('is-motion-paused');
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Play motion' : 'Pause motion';
    });
  })();

  /* ------------------------------------------------------------------ *
   * 13. COPY EMAIL
   * ------------------------------------------------------------------ */
  (function copyEmail() {
    var btn = document.getElementById('copy-email');
    var status = document.getElementById('copy-status');
    if (!btn) return;

    function done(email) {
      if (status) status.textContent = 'Copied — ' + email;
    }

    btn.addEventListener('click', function () {
      var email = btn.getAttribute('data-email') || 'ishaanka111@gmail.com';
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = email;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          done(email);
        } catch (e) {
          if (status) status.textContent = email;
        }
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function () { done(email); }, fallback);
      } else {
        fallback();
      }
    });
  })();

  /* ------------------------------------------------------------------ *
   * 14. COMMAND PALETTE (Ctrl/Cmd-K)
   * ------------------------------------------------------------------ */
  (function palette() {
    var root  = document.getElementById('palette');
    var input = document.getElementById('palette-input');
    var list  = document.getElementById('palette-list');
    var openBtn = document.getElementById('palette-open');
    if (!root || !input || !list) return;

    function go(hash) {
      close();
      window.location.hash = hash;
    }
    function openUrl(url) {
      close();
      window.open(url, '_blank', 'noopener');
    }
    function clickEl(sel) {
      var el = $(sel);
      if (el) el.click();
    }

    var items = [
      { label: 'Manifesto', hint: '01 · Section', run: function () { go('#manifesto'); } },
      { label: 'Selected work', hint: '02 · Section', run: function () { go('#work'); } },
      { label: 'Index of work — search the repos', hint: '03 · Section', run: function () { go('#index-of-work'); } },
      { label: 'Stack', hint: '04 · Section', run: function () { go('#stack'); } },
      { label: 'Services — what I can build', hint: '05 · Section', run: function () { go('#services'); } },
      { label: 'Signal & currently', hint: '06 · Section', run: function () { go('#signal'); } },
      { label: 'Contact', hint: '07 · Section', run: function () { go('#contact'); } },
      { label: 'VaultMind', hint: 'Repo · Featured', run: function () { openUrl('https://github.com/ik123a/VaultMind'); } },
      { label: 'TruePlumb', hint: 'Repo · Featured', run: function () { openUrl('https://github.com/ik123a/trueplumb'); } },
      { label: 'AMOS — Autonomous Manufacturing OS', hint: 'Repo · Featured', run: function () { openUrl('https://github.com/ik123a/AMOS-Autonomous-Manufacturing-OS'); } },
      { label: 'CA-HE', hint: 'Repo · Featured', run: function () { openUrl('https://github.com/ik123a/ca-he'); } },
      { label: 'private_agent', hint: 'Repo · New', run: function () { openUrl('https://github.com/ik123a/private_agent'); } },
      { label: 'othor-ai', hint: 'Repo · New', run: function () { openUrl('https://github.com/ik123a/othor-ai'); } },
      { label: 'View GitHub profile', hint: 'Action', run: function () { openUrl('https://github.com/ik123a'); } },
      { label: 'Email Ishaan', hint: 'Action', run: function () { close(); window.location.href = 'mailto:ishaanka111@gmail.com'; } },
      { label: 'Copy email address', hint: 'Action', run: function () { clickEl('#copy-email'); close(); } },
      { label: 'Toggle ink / paper theme', hint: 'Action', run: function () { clickEl('.masthead .theme-toggle'); close(); } },
      { label: 'Pause or play marquee motion', hint: 'Action', run: function () { clickEl('#marquee-toggle'); close(); } }
    ];

    var current = items.slice();
    var active = 0;
    var lastFocus = null;

    // The textbox owns keyboard focus; aria-activedescendant exposes the current
    // listbox option without making every result a separate tab stop.
    function syncActive(scroll) {
      var options = $$('.palette__item', list);
      var selected = options[active];
      options.forEach(function (option, i) {
        option.classList.toggle('is-active', i === active);
        option.setAttribute('aria-selected', String(i === active));
      });
      if (selected) {
        input.setAttribute('aria-activedescendant', selected.id);
        if (scroll) selected.scrollIntoView({ block: 'nearest' });
      } else {
        input.removeAttribute('aria-activedescendant');
      }
      input.setAttribute('aria-expanded', String(!root.hidden && !!selected));
    }

    function render() {
      list.innerHTML = '';
      if (!current.length) {
        var li = document.createElement('li');
        li.className = 'palette__empty';
        li.textContent = 'Nothing matches — try “work”, “stack” or “trueplumb”.';
        list.appendChild(li);
        syncActive(false);
        return;
      }
      if (active < 0) active = 0;
      if (active > current.length - 1) active = current.length - 1;

      current.forEach(function (item, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'palette__item';
        b.id = 'palette-option-' + i;
        b.tabIndex = -1;
        b.setAttribute('role', 'option');
        var name = document.createElement('span');
        name.textContent = item.label;
        var hint = document.createElement('span');
        hint.className = 'mono';
        hint.textContent = item.hint;
        b.appendChild(name);
        b.appendChild(hint);
        b.addEventListener('mouseenter', function () {
          if (active !== i) { active = i; syncActive(false); }
        });
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () { item.run(); });
        li.appendChild(b);
        list.appendChild(li);
      });
      syncActive(false);
    }

    function filter() {
      var q = input.value.trim().toLowerCase();
      current = q
        ? items.filter(function (it) { return (it.label + ' ' + it.hint).toLowerCase().indexOf(q) > -1; })
        : items.slice();
      active = 0;
      render();
    }

    function open() {
      if (!root.hidden) return;
      lastFocus = document.activeElement;
      root.hidden = false;
      document.body.classList.add('is-locked');
      input.value = '';
      filter();
      input.focus();
      if (input.select) input.select();
    }

    function close() {
      if (root.hidden) return;
      root.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      document.body.classList.remove('is-locked');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      else if (openBtn) openBtn.focus();
    }

    if (openBtn) openBtn.addEventListener('click', open);

    input.addEventListener('input', filter);

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (current.length) { active = Math.min(active + 1, current.length - 1); syncActive(true); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (current.length) { active = Math.max(active - 1, 0); syncActive(true); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (current[active]) current[active].run();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });

    root.addEventListener('click', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-palette-close')) close();
    });

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (root.hidden) open(); else close();
      } else if (e.key === 'Escape' && !root.hidden) {
        close();
      } else if (e.key === 'Tab' && !root.hidden) {
        e.preventDefault();
        input.focus();
      }
    });

    render();
  })();

  /* Repository metadata is curated into the markup rather than fetched at
     runtime: the unauthenticated GitHub API allows only 60 requests per hour
     per IP, so a static site would 403 for most visitors and the headline
     numbers would flip between live and fallback values. To refresh, update
     in index.html: the data-count attributes, the filter counts, the
     per-card star labels, the language text and --p values, and each
     card's data-updated date (used by the "Recently updated" sort). */

})();
