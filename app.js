/* ==========================================================================
   Greendew — сцена, время суток, навигация, доступность
   Без внешних библиотек. Работает и при открытии с диска.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hotspotMedia = window.matchMedia('(min-width: 1200px) and (hover: hover) and (pointer: fine)');
  var PHASES = ['day', 'sunset', 'night'];

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  /* ---------------- Время суток: только автоцикл ---------------- */
  var PHASES = ['day', 'sunset', 'night'];
  // ?phase= — стартовая фаза для отладки/скриншотов; ручного выбора фаз нет.
  var phaseState = { phase: root.dataset.phase || 'day' };
  var autoTimer = null;
  var autoPreloadTimer = null;
  var AUTO_INTERVAL = 10000;

  function nextPhase(phase) {
    var i = PHASES.indexOf(phase);
    return PHASES[(i + 1 + PHASES.length) % PHASES.length];
  }

  var sceneArt = $('.scene__art');
  var sceneAmbient = $('.scene__ambient');
  var phaseImages = { day: $('.scene__img--day') };

  function updateAmbient(phase) {
    if (sceneAmbient && hotspotMedia.matches) {
      var inline = window.__INLINE_BG && window.__INLINE_BG[phase];
      if (!inline && window.CSS && CSS.supports && CSS.supports('background-image', 'image-set(url("a.avif") type("image/avif"))')) {
        sceneAmbient.style.backgroundImage = 'image-set(url(assets/bg-' + phase + '-1344.avif) type("image/avif"), url(assets/bg-' + phase + '-1344.webp) type("image/webp"))';
      } else {
        sceneAmbient.style.backgroundImage = 'url("' + (inline || 'assets/bg-' + phase + '-1344.webp') + '")';
      }
    }
  }

  function ensurePhaseImage(phase) {
    if (PHASES.indexOf(phase) === -1) return Promise.resolve(null);
    var existing = phaseImages[phase];
    if (existing) {
      if (existing.complete && existing.naturalWidth) existing.classList.add('is-ready');
      return Promise.resolve(existing);
    }
    if (!sceneArt) return Promise.resolve(null);
    var img = document.createElement('img');
    var base = 'assets/bg-' + phase;
    img.className = 'scene__img scene__img--' + phase;
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'eager';
    img.width = 1344;
    img.height = 756;
    var inline = window.__INLINE_BG && window.__INLINE_BG[phase];
    if (inline) {
      img.src = inline;
    } else {
      img.srcset = base + '-960.webp 960w, ' + base + '-1344.webp 1344w';
      img.sizes = '100vw';
      img.src = base + '-1344.webp';
    }
    img.fetchPriority = 'high';
    phaseImages[phase] = img;
    var ready = function () { if (img.naturalWidth) img.classList.add('is-ready'); };
    img.addEventListener('load', ready, { once: true });
    img.addEventListener('error', function () { img.classList.add('is-ready'); }, { once: true });
    if (!inline && document.createElement) {
      var picture = document.createElement('picture');
      picture.className = 'scene__picture';
      var source = document.createElement('source');
      source.type = 'image/avif';
      source.srcset = base + '-960.avif 960w, ' + base + '-1344.avif 1344w';
      source.sizes = '100vw';
      picture.appendChild(source);
      picture.appendChild(img);
      sceneArt.appendChild(picture);
    } else {
      sceneArt.appendChild(img);
    }
    if (img.complete && img.naturalWidth) ready();
    return Promise.resolve(img);
  }

  function applyPhase(phase) {
    if (PHASES.indexOf(phase) === -1) phase = 'day';
    phaseState.phase = phase;
    root.dataset.phase = phase;
    updateAmbient(phase);
  }

  function scheduleAuto() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (autoPreloadTimer) { clearTimeout(autoPreloadTimer); autoPreloadTimer = null; }
    var next = nextPhase(phaseState.phase);
    autoPreloadTimer = setTimeout(function () { ensurePhaseImage(next); }, 6000);
    autoTimer = setTimeout(function () {
      var target = nextPhase(phaseState.phase);
      ensurePhaseImage(target);
      applyPhase(target);
      scheduleAuto();
    }, AUTO_INTERVAL);
  }

  applyPhase(phaseState.phase);
  ensurePhaseImage(phaseState.phase);
  scheduleAuto();

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) scheduleAuto();
  });

  function onHotspotMediaChange(e) {
    if (!sceneAmbient) return;
    if (e.matches) updateAmbient(phaseState.phase);
    else sceneAmbient.style.backgroundImage = '';
  }
  if (hotspotMedia.addEventListener) hotspotMedia.addEventListener('change', onHotspotMediaChange);
  else if (hotspotMedia.addListener) hotspotMedia.addListener(onHotspotMediaChange);

  /* ---------------- Мобильное меню ---------------- */
  var menuBtn = $('#menu-btn');
  var mobileMenu = $('#mobile-menu');
  var header = $('#site-header');
  var lastFocusBeforeMenu = null;

  function menuFocusables() {
    var items = [];
    if (menuBtn) items.push(menuBtn);
    if (mobileMenu) items = items.concat($$('a[href], button:not([disabled])', mobileMenu));
    return items.filter(function (el) { return el.offsetParent !== null || el === menuBtn; });
  }
  function openMenu() {
    if (!mobileMenu || !menuBtn) return;
    lastFocusBeforeMenu = document.activeElement;
    mobileMenu.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Закрыть меню');
    if (header) header.classList.add('is-menu-open');
    document.body.classList.add('is-locked');
    var first = $('a[href]', mobileMenu);
    if (first) first.focus({ preventScroll: true });
  }
  function closeMenu(restoreFocus) {
    if (!mobileMenu || mobileMenu.hidden) return;
    mobileMenu.hidden = true;
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.setAttribute('aria-label', 'Открыть меню');
    }
    if (header) header.classList.remove('is-menu-open');
    document.body.classList.remove('is-locked');
    if (restoreFocus !== false) {
      var target = lastFocusBeforeMenu && document.contains(lastFocusBeforeMenu) ? lastFocusBeforeMenu : menuBtn;
      if (target) target.focus({ preventScroll: true });
    }
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      if (mobileMenu.hidden) openMenu();
      else closeMenu();
    });
  }
  if (mobileMenu) {
    mobileMenu.addEventListener('click', function (e) {
      if (e.target === mobileMenu) closeMenu();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (mobileMenu && !mobileMenu.hidden) { closeMenu(); return; }
    }
    if (e.key === 'Tab' && mobileMenu && !mobileMenu.hidden) {
      var items = menuFocusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (items.indexOf(document.activeElement) === -1) { e.preventDefault(); first.focus(); }
    }
  });

  var desktopMq = window.matchMedia('(min-width: 1260px)');
  function onDesktopChange(e) { if (e.matches) closeMenu(false); }
  if (desktopMq.addEventListener) desktopMq.addEventListener('change', onDesktopChange);
  else if (desktopMq.addListener) desktopMq.addListener(onDesktopChange);

  /* ---------------- Шапка и активный раздел ---------------- */
  var navLinks = $$('[data-nav]');
  var sections = navLinks.map(function (a) { return document.getElementById(a.getAttribute('data-nav')); }).filter(Boolean);
  var ticking = false;

  function updateHeader() {
    if (!header) return;
    var scrolled = window.scrollY > 28;
    header.classList.toggle('is-scrolled', scrolled);
    var current = null;
    var marker = window.scrollY + window.innerHeight * 0.35;
    sections.forEach(function (section) {
      var top = section.getBoundingClientRect().top + window.scrollY;
      if (marker >= top) current = section;
    });
    navLinks.forEach(function (link) {
      var active = !!current && link.getAttribute('data-nav') === current.id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateHeader);
    }
  }, { passive: true });
  updateHeader();

  /* ---------------- Плавные переходы по якорям ---------------- */
  /* Цели: секции — к их заголовкам, контакты — к панели/списку контактов.
     Позиция считается по layout (offsetTop), а не по getBoundingClientRect:
     reveal-анимации со сдвигом не должны сдвигать точку посадки. */
  var mainEl = $('#main');
  if (mainEl && !mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');

  var canHistory = !!(window.history && history.pushState && history.replaceState);
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}

  function layoutTop(el) {
    var y = 0;
    var node = el;
    while (node) {
      y += node.offsetTop || 0;
      node = node.offsetParent;
    }
    return y;
  }
  function maxScrollY() {
    var doc = document.documentElement;
    var body = document.body;
    return Math.max(0, Math.max(doc.scrollHeight || 0, body ? body.scrollHeight : 0) - window.innerHeight);
  }
  function clampScroll(y) {
    return Math.max(0, Math.min(Math.round(y || 0), maxScrollY()));
  }
  function instantScrollTo(y) {
    /* CSS scroll-behavior: smooth превращает и behavior:'auto' в анимацию.
       Для восстановления истории/стартового hash нужен мгновенный прыжок. */
    var html = document.documentElement;
    var prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, clampScroll(y));
    window.setTimeout(function () { html.style.scrollBehavior = prev; }, 0);
  }
  function headerOffset() {
    return (header ? header.offsetHeight : 0) + 12;
  }
  function currentTargetId() {
    return (window.location.hash || '').replace(/^#/, '') || null;
  }
  function resolveScrollTarget(id) {
    var section = document.getElementById(id);
    if (!section) return null;
    if (id === 'top') return { id: id, anchor: section, scrollEl: section, focusEl: null, top: 0 };
    if (id === 'main') return { id: id, anchor: section, scrollEl: section, focusEl: section, top: 0 };
    if (id === 'contacts') {
      var panel = section.querySelector('.contact__panel');
      var list = section.querySelector('.contact__list');
      if (panel) {
        var offset = headerOffset();
        var panelTop = layoutTop(panel);
        var listRelBottom = list ? (layoutTop(list) + list.offsetHeight - panelTop) : panel.offsetHeight;
        var space = window.innerHeight - offset;
        /* Если панель/список не помещаются под шапкой — целимся в список контактов,
           чтобы кнопка «Обсудить проект» всегда показывала способы связи. */
        var useList = list && panel.offsetHeight > space && listRelBottom > space;
        return { id: id, anchor: section, scrollEl: useList ? list : panel, focusEl: section };
      }
    }
    if (id === 'about') {
      var copy = section.querySelector('.about__copy');
      if (copy) return { id: id, anchor: section, scrollEl: copy, focusEl: section };
    }
    var head = section.querySelector('.section-head');
    if (head) return { id: id, anchor: section, scrollEl: head, focusEl: section };
    return { id: id, anchor: section, scrollEl: section, focusEl: section };
  }
  function scrollYForTarget(r) {
    if (!r) return 0;
    if (r.id === 'top' || r.id === 'main') return 0;
    return clampScroll(layoutTop(r.scrollEl) - headerOffset());
  }
  function focusTarget(r) {
    if (!r || !r.focusEl) return;
    try { r.focusEl.focus({ preventScroll: true }); }
    catch (e) { try { r.focusEl.focus(); } catch (e2) {} }
  }
  function saveScrollState() {
    if (!canHistory) return;
    try {
      var prev = history.state && typeof history.state === 'object' ? history.state : {};
      var next = { scrollY: Math.round(window.scrollY), target: prev.target || currentTargetId() };
      history.replaceState(next, '', window.location.href);
    } catch (e) {}
  }
  function pushHistory(id, y) {
    if (!canHistory) {
      try { if (window.location.hash !== '#' + id) window.location.hash = id; } catch (e) {}
      return;
    }
    saveScrollState();
    try { history.pushState({ scrollY: y, target: id }, '', '#' + id); }
    catch (e) { try { window.location.hash = id; } catch (e2) {} }
  }
  function scrollToResolved(id, opts) {
    opts = opts || {};
    var anchorEl = document.getElementById(id);
    if (anchorEl && anchorEl.tagName === 'DETAILS') anchorEl.open = true;
    var r = resolveScrollTarget(id);
    if (!r) return false;
    var y = scrollYForTarget(r);
    if (opts.focus !== false) focusTarget(r);
    if (opts.updateHash !== false) pushHistory(id, y);
    if (opts.instant || reduceMotion.matches) instantScrollTo(y);
    else window.scrollTo({ top: y, behavior: 'smooth' });
    return true;
  }
  function restoreHistoryState(state) {
    if (!state || typeof state.scrollY !== 'number') return false;
    var r = state.target ? resolveScrollTarget(state.target) : null;
    if (r) focusTarget(r);
    instantScrollTo(state.scrollY);
    return true;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var href = link.getAttribute('href');
    if (!href || href === '#') return;
    var id = href.slice(1);
    if (!id || !document.getElementById(id)) return;
    e.preventDefault();
    initialHashCancelled = true;
    closeMenu(false);
    scrollToResolved(id);
  });

  var ignoreHashChange = false;
  var historySettleState = null;
  var historyUserInteracted = false;
  function applyHistorySettlement() {
    if (historyUserInteracted) return;
    if (restoreHistoryState(historySettleState)) return;
    var id = currentTargetId();
    if (id && document.getElementById(id)) scrollToResolved(id, { instant: true, updateHash: false });
    else instantScrollTo(0);
  }
  function scheduleHistorySettle() {
    [250, 650, 1100].forEach(function (ms) {
      window.setTimeout(applyHistorySettlement, ms);
    });
  }
  window.addEventListener('popstate', function (e) {
    ignoreHashChange = true;
    window.setTimeout(function () { ignoreHashChange = false; }, 140);
    historyUserInteracted = false;
    historySettleState = e.state || null;
    if (restoreHistoryState(e.state)) {
      scheduleHistorySettle();
      return;
    }
    var id = currentTargetId();
    if (id && document.getElementById(id)) scrollToResolved(id, { instant: true, updateHash: false });
    else instantScrollTo(0);
    scheduleHistorySettle();
  });

  var hashSettleId = null;
  var hashUserInteracted = false;
  function settleHashTarget(id) {
    if (!id || hashUserInteracted || currentTargetId() !== id) return;
    scrollToResolved(id, { instant: true, updateHash: false });
  }
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (evt) {
    window.addEventListener(evt, function () {
      hashUserInteracted = true;
      historyUserInteracted = true;
      initialHashCancelled = true;
    }, { passive: true });
  });
  window.addEventListener('hashchange', function () {
    if (ignoreHashChange) return;
    var id = currentTargetId();
    if (!id || !document.getElementById(id)) return;
    /* Браузер уже начал свой прыжок к секции; дожидаемся его и ставим
       заголовок/панель под шапку. */
    hashSettleId = id;
    hashUserInteracted = false;
    scrollToResolved(id, { instant: true, updateHash: false });
    [250, 650, 1100].forEach(function (ms) {
      window.setTimeout(function () { settleHashTarget(hashSettleId); }, ms);
    });
  });

  /* Сохраняем позицию для текущей записи истории, чтобы «назад» возвращал
     ровно туда, где пользователь был, включая ручную прокрутку. */
  var stateTimer = null;
  window.addEventListener('scroll', function () {
    if (!canHistory || stateTimer) return;
    stateTimer = window.setTimeout(function () { stateTimer = null; saveScrollState(); }, 180);
  }, { passive: true });

  var initialHashId = currentTargetId();
  var initialHashCancelled = false;
  if (initialHashId) {
    /* Убираем hash до load: иначе браузер сам прыгнет на верх секции (ещё и
       smooth-анимацией) и будет конкурировать с нашей посадкой на контент.
       Вернём hash сразу после того, как встанем на нужную точку. */
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
  }
  var initialHashRestored = false;
  function restoreInitialUrl() {
    if (!initialHashId || initialHashRestored) return;
    initialHashRestored = true;
    var url = window.location.pathname + window.location.search + '#' + initialHashId;
    if (canHistory) {
      try { history.replaceState({ scrollY: Math.round(window.scrollY), target: initialHashId }, '', url); } catch (e) {}
    } else {
      try { window.location.hash = initialHashId; } catch (e) {}
    }
  }
  function applyInitialHash(restoreUrl) {
    if (!initialHashId || initialHashCancelled) return;
    var initialAnchor = document.getElementById(initialHashId);
    if (initialAnchor && initialAnchor.tagName === 'DETAILS') initialAnchor.open = true;
    var r = resolveScrollTarget(initialHashId);
    if (!r) return;
    focusTarget(r);
    instantScrollTo(scrollYForTarget(r));
    if (restoreUrl) restoreInitialUrl();
  }
  if (initialHashId) {
    /* Пока браузер не закончил собственный (smooth) прыжок к #якорю, hash в
       адресе не возвращаем — иначе он снова и снова инициирует прыжок на верх
       секции. Держим нужную точку и возвращаем hash последним шагом. */
    var initialApplyTimes = [0, 260, 650, 1100];
    function scheduleInitialApplies() {
      initialApplyTimes.forEach(function (ms) { window.setTimeout(function () { applyInitialHash(false); }, ms); });
      window.setTimeout(function () { applyInitialHash(true); }, 1450);
    }
    if (document.readyState === 'complete') scheduleInitialApplies();
    else window.addEventListener('load', scheduleInitialApplies);
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (evt) {
      window.addEventListener(evt, function () {
        initialHashCancelled = true;
        restoreInitialUrl();
      }, { passive: true });
    });
  } else {
    saveScrollState();
  }

  /* ---------------- Появление блоков ---------------- */
  var revealEls = $$('.reveal');
  function showAllReveal() { revealEls.forEach(function (el) { el.classList.add('is-in'); }); }
  if (reduceMotion.matches) {
    showAllReveal();
  } else if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
    setTimeout(showAllReveal, 4500);
  } else {
    showAllReveal();
  }

  /* ---------------- Лёгкий параллакс сцены ---------------- */
  var hero = $('.hero');
  if (hero && hotspotMedia.matches) {
    var parTicking = false;
    var parX = 0, parY = 0;
    function applyParallax() {
      hero.style.setProperty('--par-x', parX.toFixed(2) + 'px');
      hero.style.setProperty('--par-y', parY.toFixed(2) + 'px');
      parTicking = false;
    }
    hero.addEventListener('pointermove', function (e) {
      if (reduceMotion.matches) return;
      var r = hero.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      var ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      parX = Math.max(-1, Math.min(1, nx)) * -5;
      parY = Math.max(-1, Math.min(1, ny)) * -3.5;
      if (!parTicking) { parTicking = true; window.requestAnimationFrame(applyParallax); }
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      parX = 0; parY = 0;
      if (!parTicking) { parTicking = true; window.requestAnimationFrame(applyParallax); }
    });
  }

  /* ---------------- Мелкие детали ---------------- */
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  var heroHint = $('.hero__hint');
  if (hero && heroHint) {
    $$('.hotspot').forEach(function (h) {
      var once = function () { hero.classList.add('is-explored'); };
      h.addEventListener('pointerenter', once, { once: true });
      h.addEventListener('focus', once, { once: true });
    });
  }

  /* ---------------- Языковое меню ---------------- */
  var langSwitches = $$('.lang-switch');
  if (langSwitches.length) {
    document.addEventListener('click', function (e) {
      langSwitches.forEach(function (d) {
        if (d.open && !d.contains(e.target)) d.open = false;
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      langSwitches.forEach(function (d) {
        if (!d.open) return;
        d.open = false;
        var sm = d.querySelector('summary');
        if (sm) sm.focus({ preventScroll: true });
      });
    });
    langSwitches.forEach(function (d) {
      d.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('a[href]')) d.open = false;
      });
    });
  }

  /* ---------------- Яндекс.Метрика (после согласия) ----------------
     Счётчик 115172569 (Яндекс.Метрика, 17.12.2026). Загружается только после
     согласия в cookie-уведомлении; до согласия сторонних запросов нет. */
  var METRIKA_ID = '115172569';
  var ANALYTICS_CONSENT_KEY = 'greendew.analytics.v1';
  function analyticsConsent() {
    try { return localStorage.getItem(ANALYTICS_CONSENT_KEY); } catch (e) { return null; }
  }
  function setAnalyticsConsent(value) {
    try {
      if (value) localStorage.setItem(ANALYTICS_CONSENT_KEY, value);
      else localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    } catch (e) {}
  }
  function loadMetrika(id) {
    if (!id || window.__gdMetrikaLoaded) return;
    window.__gdMetrikaLoaded = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
    window.ym(id, 'init', { ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer', referrer: document.referrer, url: window.location.href, accurateTrackBounce: true, trackLinks: true });
  }
  function showCookieBar() {
    if (document.querySelector('.cookie-bar')) return;
    var bar = document.createElement('div');
    bar.className = 'cookie-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Уведомление об аналитике');
    bar.innerHTML = '<p>Аналитика сайта — Яндекс.Метрика. Подключим её только с вашего согласия. Подробнее — в <a href="#privacy">политике конфиденциальности</a>.</p>' +
      '<div class="cookie-bar__actions"><button type="button" data-cookie="no">Только необходимые</button><button type="button" data-cookie="yes">Принять</button></div>';
    document.body.appendChild(bar);
    /* Cookie-баннер не должен перекрывать fixed-кнопку звука (#sound-dock):
       пока он показан, поднимаем звук на высоту баннера + 12px. */
    var cookieBarRO = null;
    function syncSoundOffset() {
      document.body.classList.add('has-cookie-bar');
      document.documentElement.style.setProperty('--cookie-bar-space', (bar.offsetHeight + 12) + 'px');
    }
    syncSoundOffset();
    requestAnimationFrame(syncSoundOffset);
    if (typeof ResizeObserver !== 'undefined') {
      cookieBarRO = new ResizeObserver(syncSoundOffset);
      cookieBarRO.observe(bar);
    }
    window.addEventListener('resize', syncSoundOffset);
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-cookie]') : null;
      if (!btn) return;
      var value = btn.getAttribute('data-cookie');
      setAnalyticsConsent(value);
      window.removeEventListener('resize', syncSoundOffset);
      if (cookieBarRO) cookieBarRO.disconnect();
      document.body.classList.remove('has-cookie-bar');
      document.documentElement.style.removeProperty('--cookie-bar-space');
      bar.remove();
      if (value === 'yes') loadMetrika(METRIKA_ID);
    });
  }
  /* ---------------- Живой код в «Обо мне» ---------------- */
  (function () {
    var codeEl = $('#about-code-live');
    var fig = $('.about__visual--code');
    if (!codeEl || !fig || reduceMotion.matches || !('IntersectionObserver' in window)) return;

    var LINES = [
      "const site = await createSite({",
      "  idea:   'сайт, который ведёт к цели',  // ✨ смысл",
      "  design: 'премиальный минимализм',      // 🎨 вкус",
      "  code:   ['HTML', 'CSS', 'JS'],         // ⚡ 100/100",
      "  seo:    true,                         // 🔥 видимость",
      "});",
      "",
      "build(site);                            // 🔨 чистая вёрстка",
      "launch(site);                           // 🚀 готово к запуску"
    ];
    var fallbackHTML = codeEl.innerHTML;
    var lineEls = [], tokenEls = [], caretEl = null;
    var li = 0, ti = 0, ci = 0, typing = false, visible = false, timer = null, holdTimer = null;
    var word = /\b(?:const|let|var|await|async|return|new|function|true|false|null)\b/;

    function tokensFor(line) {
      var out = [], cut = line.indexOf('//');
      var code = cut >= 0 ? line.slice(0, cut) : line, i = 0;
      while (i < code.length) {
        var ch = code[i], rest = code.slice(i), m;
        if (ch === "'" || ch === '"') {
          m = rest.match(new RegExp('^' + (ch === "'" ? "'(?:\\\\.|[^'\\\\])*'" : '"(?:\\\\.|[^"\\\\])*"')));
          if (m) { out.push({ cls: 'str', text: m[0] }); i += m[0].length; continue; }
        }
        m = rest.match(/^\s+/); if (m) { out.push({ cls: 'pln', text: m[0] }); i += m[0].length; continue; }
        m = rest.match(/^\d+(?:\.\d+)?/); if (m) { out.push({ cls: 'str', text: m[0] }); i += m[0].length; continue; }
        m = rest.match(/^[A-Za-z_$][\w$]*/);
        if (m) {
          var w = m[0], after = rest.slice(w.length);
          var cls = word.test(w) ? 'kw' : (/^\s*\(/.test(after) ? 'fn' : 'var');
          out.push({ cls: cls, text: w }); i += w.length; continue;
        }
        out.push({ cls: 'punc', text: ch }); i += 1;
      }
      if (cut >= 0) out.push({ cls: 'cm', text: line.slice(cut) });
      return out;
    }

    function build() {
      codeEl.textContent = '';
      lineEls = []; tokenEls = [];
      LINES.forEach(function (line) {
        var el = document.createElement('div');
        el.className = 'code-line';
        var toks = tokensFor(line);
        toks.forEach(function (t) {
          var sp = document.createElement('span');
          sp.className = 'tok tok-' + t.cls;
          el.appendChild(sp);
          tokenEls.push({ el: sp, text: t.text });
        });
        codeEl.appendChild(el);
        lineEls.push(el);
      });
      caretEl = document.createElement('span');
      caretEl.className = 'about-code__caret';
      caretEl.setAttribute('aria-hidden', 'true');
    }

    function clearTimers() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    }
    function reset() {
      clearTimers();
      build();
      li = 0; ti = 0; ci = 0;
      lineEls.forEach(function (l) { l.classList.remove('is-current'); });
      if (caretEl) codeEl.appendChild(caretEl);
    }
    function schedule(ms) {
      timer = window.setTimeout(step, ms);
    }
    function step() {
      timer = null;
      if (!typing) return;
      if (li >= LINES.length) {
        var lastLine = lineEls[lineEls.length - 1];
        if (lastLine && caretEl) lastLine.appendChild(caretEl);
        if (lineEls.length) lineEls[lineEls.length - 1].classList.remove('is-current');
        typing = false;
        holdTimer = window.setTimeout(function () { holdTimer = null; if (visible) start(); }, 4200);
        return;
      }
      var lineEl = lineEls[li];
      if (ci === 0 && ti === 0) {
        lineEls.forEach(function (l, idx) { l.classList.toggle('is-current', idx === li); });
      }
      // пустая строка
      if (!tokenEls.some(function (t) { return t.el.parentNode === lineEl; })) {
        if (caretEl && caretEl.parentNode !== lineEl) lineEl.appendChild(caretEl);
        li += 1; ti = 0; ci = 0;
        schedule(70);
        return;
      }
      // пропускаем строки, у которых токены уже все набраны
      var current = null;
      while (ti < tokenEls.length) {
        if (tokenEls[ti].el.parentNode === lineEl) { current = tokenEls[ti]; break; }
        ti += 1;
      }
      if (!current) { li += 1; ti = 0; ci = 0; schedule(55); return; }
      // если токен закончился, переходим к следующему
      if (ci >= current.text.length) {
        var next = null;
        for (var j = ti + 1; j < tokenEls.length; j++) {
          if (tokenEls[j].el.parentNode === lineEl) { next = j; break; }
        }
        if (next !== null) { ti = next; ci = 0; schedule(0); return; }
        li += 1; ti = 0; ci = 0;
        schedule(40);
        return;
      }
      current.el.textContent += current.text.charAt(ci);
      ci += 1;
      if (caretEl && caretEl.parentNode !== lineEl) lineEl.appendChild(caretEl);
      schedule(5 + Math.floor(Math.random() * 4));
    }
    function start() {
      if (typing || !visible || reduceMotion.matches) return;
      clearTimers();
      reset();
      typing = true;
      schedule(220);
    }
    function stop() {
      typing = false;
      clearTimers();
      lineEls.forEach(function (l) { l.classList.remove('is-current'); });
    }
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else stop();
    }, { threshold: 0.16 });
    io.observe(fig);

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', function (e) {
        if (e.matches) { stop(); codeEl.innerHTML = fallbackHTML; lineEls = []; tokenEls = []; caretEl = null; }
        else start();
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (visible) start();
    });
  })();

  /* ---------------- Текст ниже героя собирается из букв ---------------- */
  (function () {
    if (reduceMotion.matches) return;
    var EXCLUDE = 'script,style,noscript,template,svg,canvas,pre,code,textarea,select,option,.site-header,.hero,.sound-dock,.skip-link,.cookie-banner,.analytics-modal,[role="dialog"],[hidden],.work,.about-code,.contact__panel,.as-run,.as-word,.as-letter,.as-sr';
    var lang = (document.documentElement.lang || 'ru').split('-')[0];
    var isCJK = /^(zh|ja|ko)$/.test(lang);
    var segmenter = null;
    if (window.Intl && Intl.Segmenter) {
      try { segmenter = new Intl.Segmenter(lang, { granularity: 'word' }); } catch (e) { segmenter = null; }
    }

    function tokenize(text) {
      if (isCJK && segmenter) {
        return Array.from(segmenter.segment(text), function (s) { return s.segment; });
      }
      return text.split(/(\s+)/);
    }

    var restoreInfo = new WeakMap();

    function jitter(el, i) {
      el.style.setProperty('--i', String(i));
      el.style.setProperty('--dx', ((((i * 37) % 11) - 5) * 0.055).toFixed(3) + 'em');
      el.style.setProperty('--dy', (0.28 + ((i * 13) % 4) * 0.13).toFixed(2) + 'em');
      el.style.setProperty('--rot', ((((i * 17) % 9) - 4) * 1.7).toFixed(1) + 'deg');
    }

    function wrapRun(node, isHeading, rtl) {
      var raw = node.nodeValue;
      if (!raw || !raw.trim()) return null;
      var parts = tokenize(raw);
      if (!parts || !parts.length) return null;
      var run = document.createElement('span');
      run.className = 'as-run' + (isHeading ? ' as-run--heading' : '');
      var frag = document.createDocumentFragment();
      var serial = 0;
      parts.forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var word = document.createElement('span');
        word.className = 'as-word';
        var chars = rtl ? [part] : Array.from(part);
        chars.forEach(function (ch) {
          var l = document.createElement('span');
          l.className = 'as-letter';
          l.textContent = ch;
          jitter(l, serial++);
          word.appendChild(l);
        });
        frag.appendChild(word);
      });
      run.appendChild(frag);
      run.setAttribute('aria-hidden', 'true');
      var step = Math.min(isHeading ? 38 : 9, 900 / Math.max(serial, 1));
      run.style.setProperty('--step', step.toFixed(2) + 'ms');
      run.classList.add('is-lettering');
      var sr = document.createElement('span');
      sr.className = 'as-sr';
      sr.textContent = raw.replace(/\s+/g, ' ').trim();
      var parent = node.parentNode;
      parent.replaceChild(sr, node);
      parent.insertBefore(run, sr);
      restoreInfo.set(run, { raw: raw, sr: sr, count: serial });
      return run;
    }

    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var pe = node.parentElement;
        if (!pe || pe.closest(EXCLUDE)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);

    var runsByTrigger = new Map();
    nodes.forEach(function (node) {
      var pe = node.parentElement;
      if (!pe) return;
      var isHeading = !!pe.closest('h1,h2,h3,h4,h5,h6');
      var rtl = window.getComputedStyle(pe).direction === 'rtl';
      var run = wrapRun(node, isHeading, rtl);
      if (!run) return;
      var trigger = pe.closest('h1,h2,h3,h4,h5,h6,p,li,dt,dd,summary,a,button,blockquote,figcaption,div');
      if (!trigger) trigger = pe;
      if (!runsByTrigger.has(trigger)) runsByTrigger.set(trigger, []);
      runsByTrigger.get(trigger).push(run);
    });

    function restoreRun(run) {
      var info = restoreInfo.get(run);
      if (!info || !run.parentNode) return;
      run.parentNode.replaceChild(document.createTextNode(info.raw), run);
      if (info.sr && info.sr.parentNode) info.sr.parentNode.removeChild(info.sr);
      restoreInfo.delete(run);
    }

    function assemble(trigger) {
      var runs = runsByTrigger.get(trigger);
      if (!runs) return;
      runs.forEach(function (run) {
        run.classList.add('is-assembled');
        var info = restoreInfo.get(run);
        var step = parseFloat(run.style.getPropertyValue('--step')) || 9;
        var wait = step * Math.max(0, (info ? info.count : 1) - 1) + 780;
        window.setTimeout(function () { restoreRun(run); }, wait);
      });
      runsByTrigger.delete(trigger);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { assemble(en.target); io.unobserve(en.target); }
        });
      }, { threshold: 0.08 });
      runsByTrigger.forEach(function (runs, trigger) { io.observe(trigger); });
    } else {
      runsByTrigger.forEach(function (runs, trigger) { assemble(trigger); });
    }

    function sweep() {
      if (!runsByTrigger.size) return;
      runsByTrigger.forEach(function (runs, trigger) {
        var r = trigger.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) assemble(trigger);
      });
    }
    document.addEventListener('toggle', function () { window.setTimeout(sweep, 40); }, true);
    document.addEventListener('click', function () { window.setTimeout(sweep, 140); }, true);
    window.addEventListener('scroll', sweep, { passive: true });
    window.addEventListener('resize', sweep, { passive: true });
    sweep();
  })();

  /* ---------------- 3D-наклон карточек работ ---------------- */
  var tiltQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var workCards = $$('.work');
  if (workCards.length) {
    workCards.forEach(function (card) {
      var raf = 0, px = 0, py = 0;
      var touchActive = false, touchMoved = false, suppressClick = false, sx = 0, sy = 0;

      function applyTilt() {
        raf = 0;
        if (!tiltQuery.matches || reduceMotion.matches) return;
        card.style.setProperty('--ry', (px * 4.8).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-py * 3.8).toFixed(2) + 'deg');
        card.style.setProperty('--mx', ((px + 1) * 50).toFixed(1) + '%');
        card.style.setProperty('--my', ((py + 1) * 50).toFixed(1) + '%');
      }
      function clearVars() {
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      }
      function touchTilt(e) {
        if (reduceMotion.matches) return;
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        var ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
        card.style.setProperty('--ry', (tx * 4.8).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-ty * 3.8).toFixed(2) + 'deg');
        card.style.setProperty('--mx', ((tx + 1) * 50).toFixed(1) + '%');
        card.style.setProperty('--my', ((ty + 1) * 50).toFixed(1) + '%');
      }
      function releaseTouch(immediate) {
        if (!touchActive) return;
        touchActive = false;
        if (touchMoved) {
          suppressClick = true;
          window.setTimeout(function () { suppressClick = false; }, 450);
        }
        window.setTimeout(function () {
          if (touchActive) return;
          card.classList.remove('is-pressing');
          clearVars();
        }, immediate ? 0 : 150);
      }

      /* мышь: наклон следует за курсором */
      card.addEventListener('pointermove', function (e) {
        if ((e.pointerType && e.pointerType !== 'mouse') || !tiltQuery.matches || reduceMotion.matches) return;
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
        if (!raf) raf = window.requestAnimationFrame(applyTilt);
      }, { passive: true });
      card.addEventListener('pointerleave', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        clearVars();
      });

      /* сенсор/стилус: карточка наклоняется к пальцу; вертикальный скролл не блокируется */
      card.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' || !e.isPrimary || reduceMotion.matches) return;
        touchActive = true;
        touchMoved = false;
        suppressClick = false;
        sx = e.clientX;
        sy = e.clientY;
        card.classList.add('is-pressing');
        touchTilt(e);
      }, { passive: true });
      card.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'mouse' || !touchActive || reduceMotion.matches) return;
        if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) touchMoved = true;
        touchTilt(e);
      }, { passive: true });
      card.addEventListener('pointerup', function (e) {
        if (e.pointerType !== 'mouse') releaseTouch(false);
      }, { passive: true });
      card.addEventListener('pointercancel', function (e) {
        if (e.pointerType !== 'mouse') releaseTouch(true);
      }, { passive: true });
      /* горизонтальный свайп-наклон не должен случайно открыть сайт */
      card.addEventListener('click', function (e) {
        if (!suppressClick) return;
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      });
    });
  }

  /* ---------------- 3D-наклон окна с кодом в «Обо мне» ---------------- */
  var aboutCode = $('.about-code');
  if (aboutCode) {
    var codeRaf = 0, codePx = 0, codePy = 0;
    var codeTouch = false, codeTouchMoved = false, codeSX = 0, codeSY = 0;
    function codeClear() {
      aboutCode.style.removeProperty('--rx');
      aboutCode.style.removeProperty('--ry');
      aboutCode.style.removeProperty('--mx');
      aboutCode.style.removeProperty('--my');
    }
    function codeApply() {
      codeRaf = 0;
      if (!tiltQuery.matches || reduceMotion.matches) return;
      aboutCode.style.setProperty('--ry', (codePx * 3.6).toFixed(2) + 'deg');
      aboutCode.style.setProperty('--rx', (-codePy * 2.8).toFixed(2) + 'deg');
      aboutCode.style.setProperty('--mx', ((codePx + 1) * 50).toFixed(1) + '%');
      aboutCode.style.setProperty('--my', ((codePy + 1) * 50).toFixed(1) + '%');
    }
    function codePoint(e) {
      if (reduceMotion.matches) return;
      var r = aboutCode.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      var ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      aboutCode.style.setProperty('--ry', (tx * 3.6).toFixed(2) + 'deg');
      aboutCode.style.setProperty('--rx', (-ty * 2.8).toFixed(2) + 'deg');
      aboutCode.style.setProperty('--mx', ((tx + 1) * 50).toFixed(1) + '%');
      aboutCode.style.setProperty('--my', ((ty + 1) * 50).toFixed(1) + '%');
    }
    aboutCode.addEventListener('pointermove', function (e) {
      if ((e.pointerType && e.pointerType !== 'mouse') || !tiltQuery.matches || reduceMotion.matches) return;
      var r = aboutCode.getBoundingClientRect();
      if (!r.width || !r.height) return;
      codePx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      codePy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      if (!codeRaf) codeRaf = window.requestAnimationFrame(codeApply);
    }, { passive: true });
    aboutCode.addEventListener('pointerleave', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      codeClear();
    });
    aboutCode.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || !e.isPrimary || reduceMotion.matches) return;
      codeTouch = true; codeTouchMoved = false; codeSX = e.clientX; codeSY = e.clientY;
      aboutCode.classList.add('is-pressing');
      codePoint(e);
    }, { passive: true });
    aboutCode.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' || !codeTouch || reduceMotion.matches) return;
      if (Math.abs(e.clientX - codeSX) > 8 || Math.abs(e.clientY - codeSY) > 8) codeTouchMoved = true;
      codePoint(e);
    }, { passive: true });
    function codeRelease(immediate) {
      if (!codeTouch) return;
      codeTouch = false;
      window.setTimeout(function () {
        if (codeTouch) return;
        aboutCode.classList.remove('is-pressing');
        codeClear();
      }, immediate ? 0 : 150);
    }
    aboutCode.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') codeRelease(false); }, { passive: true });
    aboutCode.addEventListener('pointercancel', function (e) { if (e.pointerType !== 'mouse') codeRelease(true); }, { passive: true });
  }

  /* ---------------- 3D-наклон контактной панели ---------------- */
  var contactPanel = $('.contact__panel');
  if (contactPanel) {
    var contactRaf = 0, contactPx = 0, contactPy = 0;
    var contactTouch = false, contactMoved = false, contactSuppress = false, contactSX = 0, contactSY = 0;

    function contactVars(e) {
      if (reduceMotion.matches) return;
      var r = contactPanel.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      var ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      contactPanel.style.setProperty('--ry', (tx * 4.8).toFixed(2) + 'deg');
      contactPanel.style.setProperty('--rx', (-ty * 3.8).toFixed(2) + 'deg');
      contactPanel.style.setProperty('--mx', ((tx + 1) * 50).toFixed(1) + '%');
      contactPanel.style.setProperty('--my', ((ty + 1) * 50).toFixed(1) + '%');
    }
    function contactClear() {
      contactPanel.style.removeProperty('--rx');
      contactPanel.style.removeProperty('--ry');
      contactPanel.style.removeProperty('--mx');
      contactPanel.style.removeProperty('--my');
    }
    function contactApply() {
      contactRaf = 0;
      if (!tiltQuery.matches || reduceMotion.matches) return;
      contactPanel.style.setProperty('--ry', (contactPx * 4.8).toFixed(2) + 'deg');
      contactPanel.style.setProperty('--rx', (-contactPy * 3.8).toFixed(2) + 'deg');
      contactPanel.style.setProperty('--mx', ((contactPx + 1) * 50).toFixed(1) + '%');
      contactPanel.style.setProperty('--my', ((contactPy + 1) * 50).toFixed(1) + '%');
    }
    function contactRelease(immediate) {
      if (!contactTouch) return;
      contactTouch = false;
      if (contactMoved) {
        contactSuppress = true;
        window.setTimeout(function () { contactSuppress = false; }, 450);
      }
      window.setTimeout(function () {
        if (contactTouch) return;
        contactPanel.classList.remove('is-pressing');
        contactClear();
      }, immediate ? 0 : 150);
    }

    /* мышь: наклон следует за курсором */
    contactPanel.addEventListener('pointermove', function (e) {
      if ((e.pointerType && e.pointerType !== 'mouse') || !tiltQuery.matches || reduceMotion.matches) return;
      var r = contactPanel.getBoundingClientRect();
      if (!r.width || !r.height) return;
      contactPx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      contactPy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      if (!contactRaf) contactRaf = window.requestAnimationFrame(contactApply);
    }, { passive: true });
    contactPanel.addEventListener('pointerleave', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      contactClear();
    });

    /* сенсор/стилус: панель наклоняется к пальцу; вертикальный скролл не блокируется */
    contactPanel.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || !e.isPrimary || reduceMotion.matches) return;
      contactTouch = true;
      contactMoved = false;
      contactSuppress = false;
      contactSX = e.clientX;
      contactSY = e.clientY;
      contactPanel.classList.add('is-pressing');
      contactVars(e);
    }, { passive: true });
    contactPanel.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' || !contactTouch || reduceMotion.matches) return;
      if (Math.abs(e.clientX - contactSX) > 8 || Math.abs(e.clientY - contactSY) > 8) contactMoved = true;
      contactVars(e);
    }, { passive: true });
    contactPanel.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'mouse') contactRelease(false);
    }, { passive: true });
    contactPanel.addEventListener('pointercancel', function (e) {
      if (e.pointerType !== 'mouse') contactRelease(true);
    }, { passive: true });
    /* горизонтальный свайп-наклон не должен случайно открыть Telegram/позвонить */
    contactPanel.addEventListener('click', function (e) {
      if (!contactSuppress) return;
      e.preventDefault();
      e.stopPropagation();
      contactSuppress = false;
    });
  }

  /* ---------------- Тихий звук: колонка и фоновая композиция ---------------- */
  (function () {
    var audio = $('#sound-audio');
    var dock = $('#sound-dock');
    var toggle = $('#sound-toggle');
    if (!audio || !dock || !toggle) return;
    // Свежий динамический элемент: Chrome надёжнее разрешает muted-автозапуск
    // для него, чем для <audio>, разобранного вместе с HTML (проверено в Chrome/Edge).
    var freshAudio = window.__gdAudio || new Audio();
    freshAudio.id = 'sound-audio';
    if (!freshAudio.getAttribute('src')) {
      var opusSrc = audio.getAttribute('data-opus');
      if (opusSrc && freshAudio.canPlayType && freshAudio.canPlayType('audio/webm; codecs=opus')) {
        freshAudio.src = opusSrc; // Opus 64k: 1,78 МБ вместо 3,03 МБ MP3 (-40%)
      } else {
        freshAudio.src = audio.getAttribute('src');
      }
    }
    freshAudio.loop = true;
    freshAudio.preload = window.__gdAudio ? 'auto' : 'none';
    freshAudio.muted = true;
    freshAudio.setAttribute('playsinline', '');
    freshAudio.setAttribute('aria-hidden', 'true');
    if (audio.parentNode) audio.parentNode.replaceChild(freshAudio, audio);
    audio = freshAudio;

    var I18N = {
      ru: ['Звук', 'Выключить звук', 'Включить звук', 'Громкость'],
      en: ['Sound', 'Mute sound', 'Turn sound on', 'Volume'],
      zh: ['声音', '关闭声音', '打开声音', '音量'],
      ar: ['الصوت', 'كتم الصوت', 'تشغيل الصوت', 'مستوى الصوت'],
      fa: ['صدا', 'قطع صدا', 'روشن کردن صدا', 'بلندی صدا'],
      tk: ['Ses', 'Sesi öçür', 'Sesi aç', 'Ses derejesi'],
      az: ['Səs', 'Səsi söndür', 'Səsi yandır', 'Səs səviyyəsi'],
      fr: ['Son', 'Couper le son', 'Activer le son', 'Volume'],
      uz: ['Ovoz', 'Ovozni o‘chirish', 'Ovozni yoqish', 'Ovoz balandligi'],
      tg: ['Овоз', 'Хомӯш кардани овоз', 'Фароҳам кардани овоз', 'Баландии овоз'],
      kk: ['Дыбыс', 'Дыбысты өшіру', 'Дыбысты қосу', 'Дыбыс деңгейі'],
      ky: ['Үн', 'Үндү өчүрүү', 'Үндү күйгүзүү', 'Үн деңгээли'],
      hy: ['Ձայն', 'Անջատել ձայնը', 'Միացնել ձայնը', 'Ձայնի բարձրություն'],
      ka: ['ხმა', 'ხმის გამორთვა', 'ხმის ჩართვა', 'ხმის სიმაღლე']
    };
    var code = (root.lang || 'ru').split('-')[0].toLowerCase();
    var t = I18N[code] || I18N.ru;
    var KEY_ON = 'greendew.sound.enabled.v1';
    var VOLUME = 1; // 10 % громкости (−20 дБ) зашито в мастер-файл: так работает и на iPhone, где volume игнорируется
    var memory = {};
    function storeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return memory[k] || null; } }
    function storeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { memory[k] = v; } }

    // Звук включается сразу при каждом открытии страницы, даже если в прошлый раз
    // его выключали кнопкой: «выключить» действует до перезагрузки/перехода.
    var wantSound = true;
    var playing = false;
    var gestureBound = false;
    var mutedAttempt = false; // автозапуск: muted → play() → unmute
    var autoplayTries = 0;
    var audioLoadStarted = !!window.__gdAudio;
    function ensureAudioLoading() {
      audio.preload = 'auto';
      if (audioLoadStarted) return;
      audioLoadStarted = true;
      try { audio.load(); } catch (e) {}
    }

    audio.loop = true;
    audio.volume = VOLUME;
    audio.muted = true; // стартуем приглушённо: Chrome/Edge разрешают такой автозапуск
    // Громкость зафиксирована: 10 % уже в мастер-файле; если браузер/расширение меняет volume — возвращаем 1.
    audio.addEventListener('volumechange', function () {
      if (Math.abs(audio.volume - VOLUME) > 0.0001) audio.volume = VOLUME;
    });
    dock.hidden = false;
    window.requestAnimationFrame(function () { dock.classList.add('is-ready'); });

    var hint = $('[data-sound-hint]');
    var caption = $('[data-sound-caption]');
    if (caption) caption.textContent = t[0];
    dock.setAttribute('aria-label', t[0]);

    function paint() {
      dock.classList.toggle('is-playing', playing);
      toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
      var label = playing ? t[1] : t[2];
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('title', label);
      if (hint) hint.textContent = label;
    }
    function play() {
      if (playing) return;
      mutedAttempt = false;
      autoplayTries = 0;
      audio.volume = VOLUME;
      audio.muted = false;
      var p;
      try { p = audio.play(); } catch (e) { playing = false; paint(); return; }
      if (p && p.catch) p.catch(function () {
        playing = false;
        paint();
        if (wantSound) autoplay();
      });
    }
    // Chrome/Edge разрешают старт приглушённого звука без жеста. Запускаем muted,
    // затем сразу возвращаем громкость 10 % — это даёт слышимый автозапуск.
    // Если unmute/play заблокированы — остаётся фолбэк на первый клик/касание.
    function autoplay() {
      if (!wantSound || playing || mutedAttempt || autoplayTries > 10) return;
      autoplayTries += 1;
      mutedAttempt = true;
      audio.volume = VOLUME;
      audio.muted = true;
      ensureAudioLoading();
      var p;
      try { p = audio.play(); } catch (e) { mutedAttempt = false; audio.muted = false; return; }
      if (!p || !p.then) return;
      p.then(function () {
        window.setTimeout(function () {
          if (!mutedAttempt) return;
          if (!wantSound) { audio.pause(); audio.muted = false; mutedAttempt = false; return; }
          audio.muted = false;
          audio.volume = VOLUME;
          window.setTimeout(function () {
            if (!mutedAttempt) return;
            mutedAttempt = false;
            if (audio.paused) {
              playing = false;
              audio.muted = false;
              paint();
            }
          }, 500);
        }, 160);
      }).catch(function () {
        mutedAttempt = false;
        audio.muted = false;
        window.setTimeout(function () { if (wantSound && !playing) autoplay(); }, 700);
      });
    }
    function stopGesture() {
      if (!gestureBound) return;
      gestureBound = false;
      document.removeEventListener('pointerdown', onGesture, true);
      document.removeEventListener('touchend', onGesture, true);
      document.removeEventListener('click', onGesture, true);
      document.removeEventListener('keydown', onGesture, true);
    }
    function onGesture(e) {
      var target = e.target;
      if (target && target.closest && target.closest('.sound-dock')) return;
      if (mutedAttempt) {
        mutedAttempt = false;
        audio.muted = false;
        audio.volume = VOLUME;
      }
      if (!wantSound || (playing && !audio.paused)) { stopGesture(); return; }
      storeSet(KEY_ON, '1');
      ensureAudioLoading();
      play();
      if (playing) stopGesture();
      else if (!wantSound) stopGesture();
    }
    function bindGesture() {
      if (gestureBound) return;
      gestureBound = true;
      document.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
      document.addEventListener('touchend', onGesture, { capture: true, passive: true });
      document.addEventListener('click', onGesture, { capture: true, passive: true });
      document.addEventListener('keydown', onGesture, { capture: true, passive: true });
    }

    audio.addEventListener('play', function () { playing = true; paint(); });
    audio.addEventListener('pause', function () { playing = false; paint(); });
    audio.addEventListener('ended', function () { playing = false; paint(); });
    paint();

    toggle.addEventListener('click', function (e) {
      e.preventDefault();
      if (mutedAttempt) { mutedAttempt = false; audio.muted = false; audio.volume = VOLUME; }
      if (playing) {
        wantSound = false;
        storeSet(KEY_ON, '0');
        audio.pause();
        audio.muted = false;
      } else {
        wantSound = true;
        storeSet(KEY_ON, '1');
        ensureAudioLoading();
        play();
      }
    });

    function warm() {
      if (audio.preload === 'none') ensureAudioLoading();
    }
    dock.addEventListener('pointerenter', warm);
    dock.addEventListener('focusin', warm);

    // Автозапуск сразу при открытии: не ждём window.load. Стартуем muted
    // (Chrome/Edge разрешают такой запуск без жеста), затем сразу возвращаем звук.
    // Попытки идут на старте, по canplay/loadeddata, focus/pageshow и visibility;
    // если браузер всё же требует жест — остаётся фолбэк на первый клик/касание.
    if (wantSound) {
      ensureAudioLoading();
      bindGesture();
      var kickAutoplay = function () {
        if (wantSound && !playing && !mutedAttempt) { autoplayTries = 0; autoplay(); }
      };
      kickAutoplay();
      window.setTimeout(kickAutoplay, 80);
      audio.addEventListener('canplay', kickAutoplay);
      audio.addEventListener('loadeddata', kickAutoplay);
      window.addEventListener('pageshow', kickAutoplay);
      window.addEventListener('focus', kickAutoplay);
    }

    // Вежливо замолкаем на скрытой вкладке и возвращаемся, если играли.
    var resumeOnShow = false;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (playing) { resumeOnShow = true; }
        if (mutedAttempt) { mutedAttempt = false; audio.muted = false; }
        audio.pause();
      } else if (wantSound) {
        if (resumeOnShow) {
          resumeOnShow = false;
          autoplayTries = 0;
          autoplay();
        } else if (!playing && !mutedAttempt) {
          autoplayTries = 0;
          autoplay();
        }
      }
    });
  })();

  if (METRIKA_ID) {
    var storedConsent = analyticsConsent();
    if (storedConsent === 'yes') loadMetrika(METRIKA_ID);
    else if (storedConsent !== 'no') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showCookieBar, { once: true });
      else showCookieBar();
    }
  }
})();
