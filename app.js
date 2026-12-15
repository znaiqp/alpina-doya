(() => {
  'use strict';

  const pages = new Map([
    ['background', 'Background'],
    ['ux-scenario', 'UX Scenario'],
    ['product', 'Product'],
    ['space', 'Space'],
    ['branding', 'Branding'],
    ['archive', 'Archive'],
  ]);
  const header = document.querySelector('#site-header');
  // @protected:start footer-overlay (designated by Jinwoo Han — do not change without his approval)
  const footer = document.querySelector('#site-footer');
  const footerNext = document.querySelector('#footer-next');
  const footerNextLabel = document.querySelector('#footer-next-label');
  // Pin the page at its last screen so the footer slides over it instead of pushing it up.
  const mainEl = document.querySelector('#main-content');
  function updatePin() {
    mainEl.style.setProperty('--pin-top', `${Math.min(0, window.innerHeight - mainEl.offsetHeight)}px`);
  }
  if ('ResizeObserver' in window) new ResizeObserver(updatePin).observe(mainEl);
  window.addEventListener('resize', updatePin);

  function updateFooter() {
    const top = footer.getBoundingClientRect().top;
    // 0 when the footer's top reaches the bottom of the screen, 1 when it covers the screen.
    const rise = Math.min(1, Math.max(0, (window.innerHeight - top) / Math.max(footer.offsetHeight, 1)));
    footer.style.setProperty('--rise', rise.toFixed(3));
  }
  // @protected:end footer-overlay
  const backgroundPage = document.querySelector('#background-page');
  const continuedPage = document.querySelector('#continued-page');
  const scenarioPage = document.querySelector('#scenario-page');
  const productPage = document.querySelector('#product-page');
  const spacePage = document.querySelector('#space-page');
  const brandingPage = document.querySelector('#branding-page');
  const journeyLinks = [...scenarioPage.querySelectorAll('.journey a')];
  const chapters = journeyLinks.map(link => document.getElementById(link.dataset.chapter));
  document.documentElement.classList.add('js');
  const video = document.querySelector('#hero-video');
  const playToggle = document.querySelector('#play-toggle');
  const soundToggle = document.querySelector('#sound-toggle');
  const filmStatus = document.querySelector('#film-status');
  const main = document.querySelector('#main-content');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let activePage = 'background';
  let backgroundScroll = 0;
  let userPaused = false;
  let filmInView = true;
  let scrollQueued = false;

  const volume = document.querySelector('#volume');
  const seek = document.querySelector('#seek');
  const timeCurrent = document.querySelector('#time-current');
  const timeTotal = document.querySelector('#time-total');
  const film = document.querySelector('.film');
  // The film starts with sound. Browsers block sound until the visitor interacts with the page,
  // so it falls back to a muted start and turns the sound on at the first click, tap or key press.
  let soundWanted = true;
  video.muted = false;
  video.volume = 1;

  const unlockEvents = ['pointerdown', 'keydown', 'touchend'];
  function unlockSound() {
    unlockEvents.forEach(e => window.removeEventListener(e, unlockSound, true));
    if (!soundWanted) return;
    video.muted = false;
    if (!video.paused || (!userPaused && activePage === 'background')) video.play().catch(() => {});
  }
  function armSoundUnlock() {
    unlockEvents.forEach(e => window.addEventListener(e, unlockSound, { capture: true, passive: true }));
  }

  const scenarioHero = scenarioPage.querySelector('.scenario-hero');
  const journeyNav = document.querySelector('#journey');
  const scenarioVideo = document.querySelector('#scenario-video');

  // @protected:start header-bar (designated by Jinwoo Han — do not change without his approval)
  const headerDarkSurfaces = [...document.querySelectorAll('[data-tone="dark"] .step-media, #background-page .film, .stat-slide, #bg-02 .bg-overlay, #site-footer')];
  function updateHeader() {
    const visible = activePage !== 'background' || window.scrollY > 32;
    header.classList.toggle('is-visible', visible);
    header.inert = !visible;
    // On the UX Scenario hero the header sits transparent over the film.
    const overHero = activePage === 'ux-scenario'
      && scenarioHero.getBoundingClientRect().bottom > header.offsetHeight;
    header.classList.toggle('is-overlay', overHero);
    // Over dark media the header switches to the dark glass of the journey map (approved by Jinwoo Han, 2026-12-15).
    const probe = header.offsetHeight / 2;
    const overDark = !overHero && headerDarkSurfaces.some(el => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top <= probe && r.bottom >= probe;
    });
    header.classList.toggle('is-dark', overDark);
  }
  // @protected:end header-bar

  // The hero film is optional: set data-src on #scenario-video once the file is in assets.
  // Muted films may autoplay in every browser, but the property must be set too (Safari),
  // and Low Power Mode or a blocked autoplay is retried on the first touch, click, key or scroll.
  function retryOnGesture(video) {
    if (video.dataset.retry) return;
    video.dataset.retry = 'true';
    const events = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'];
    const retry = () => {
      events.forEach(e => window.removeEventListener(e, retry, true));
      delete video.dataset.retry;
      video.play().catch(() => {});
    };
    events.forEach(e => window.addEventListener(e, retry, { capture: true, passive: true }));
  }

  function startVideo(video) {
    video.muted = true;
    video.defaultMuted = true;
    const attempt = video.play();
    if (attempt) attempt.catch(error => { if (error.name !== 'AbortError') retryOnGesture(video); });
    return attempt;
  }

  function playScenarioVideo() {
    if (!scenarioVideo.dataset.src) return;
    if (!scenarioVideo.getAttribute('src')) {
      // Phones and small windows get the lighter 1280px film so it starts sooner.
      const small = window.matchMedia('(max-width: 900px)').matches && scenarioVideo.dataset.srcSmall;
      scenarioVideo.src = small ? scenarioVideo.dataset.srcSmall : scenarioVideo.dataset.src;
      scenarioVideo.load();
    }
    if (document.hidden || activePage !== 'ux-scenario') return;
    startVideo(scenarioVideo);
  }
  scenarioVideo.addEventListener('canplay', () => { if (scenarioVideo.paused) playScenarioVideo(); });

  function updatePlaybackControls() {
    playToggle.classList.toggle('is-paused', video.paused);
    playToggle.setAttribute('aria-label', video.paused ? '영상 재생' : '영상 일시정지');
    soundToggle.classList.toggle('is-muted', video.muted || video.volume === 0);
    volume.value = video.muted ? 0 : video.volume;
    volume.style.setProperty('--level', `${volume.value * 100}%`);
    film.classList.toggle('is-paused', video.paused && !document.hidden && activePage === 'background');
    soundToggle.setAttribute('aria-label', video.muted ? '영상 소리 켜기' : '영상 소리 끄기');
    soundToggle.setAttribute('aria-pressed', String(!video.muted));
  }

  async function playFilm() {
    if (activePage !== 'background' || userPaused || document.hidden || !filmInView) return;
    try {
      video.muted = !soundWanted;
      try {
        await video.play();
      } catch (error) {
        if (error.name !== 'NotAllowedError' || video.muted) throw error;
        // Sound was blocked: start muted now, unmute on the first interaction.
        video.muted = true;
        await video.play();
        armSoundUnlock();
      }
      filmStatus.textContent = '';
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (activePage === 'background' && !userPaused && filmInView) {
        // Even a muted start was blocked (e.g. Low Power Mode): the control panel stays visible
        // while paused, and the first interaction starts the film.
        retryOnGesture(video);
      }
    }
    updatePlaybackControls();
  }

  function renderPage(initial = false) {
    const requested = location.hash.slice(1).toLowerCase();
    if (requested === 'main-content') return;
    const target = document.getElementById(requested);
    const brandingSection = target?.matches('[data-brand-chapter]') && brandingPage.contains(target) ? target : null;
    const productSection = target?.matches('[data-product-anchor]') && productPage.contains(target) ? target : null;
    const spaceSection = target?.matches('[data-space-anchor]') && spacePage.contains(target) ? target : null;
    const linkedSection = brandingSection || productSection || spaceSection;
    if (journeyLinks.some(link => link.dataset.chapter === requested)) {
      if (activePage !== 'ux-scenario') history.replaceState(null, '', '#ux-scenario');
      else return;
    }
    const nextPage = brandingSection ? 'branding'
      : productSection ? 'product'
      : spaceSection ? 'space'
      : pages.has(requested) ? requested : 'background';
    if (!initial && activePage === nextPage) {
      if (linkedSection) focusStorySection(linkedSection);
      else if (requested === 'space' || requested === 'product') window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      return;
    }

    if (activePage === 'background' && !initial) backgroundScroll = window.scrollY;
    activePage = nextPage;
    const isBackground = activePage === 'background';
    const isScenario = activePage === 'ux-scenario';
    const isProduct = activePage === 'product';
    const isSpace = activePage === 'space';
    const isBranding = activePage === 'branding';
    backgroundPage.hidden = !isBackground;
    scenarioPage.hidden = !isScenario;
    productPage.hidden = !isProduct;
    spacePage.hidden = !isSpace;
    brandingPage.hidden = !isBranding;
    continuedPage.hidden = isBackground || isScenario || isProduct || isSpace || isBranding;
    document.title = `${pages.get(activePage)} — Doya BMW ALPINA`;
    // @protected:start footer-next-link (designated by Jinwoo Han — do not change without his approval)
    // Footer points to the next page in the navigation order (Archive wraps to Background).
    const order = [...pages.keys()];
    const next = order[(order.indexOf(activePage) + 1) % order.length];
    footerNext.href = `#${next}`;
    footerNextLabel.textContent = pages.get(next);
    footerNext.setAttribute('aria-label', `다음 페이지: ${pages.get(next)}`);
    // @protected:end footer-next-link
    updateFooter();

    document.querySelectorAll('.navigation a').forEach(link => {
      if (link.dataset.page === activePage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (linkedSection) requestAnimationFrame(() => focusStorySection(linkedSection, initial));
    else if (!initial) window.scrollTo({ top: isBackground ? backgroundScroll : 0, behavior: 'instant' });
    updateHeader();

    if (isBackground) {
      filmInView = video.getBoundingClientRect().bottom > 0;
      void playFilm();
    } else {
      video.pause();
      const heading = isScenario ? '#scenario-heading' : isProduct ? '#product-heading'
        : isSpace ? '#space-heading' : isBranding ? '#branding-heading' : '#continued-heading';
      if (!initial && !linkedSection) document.querySelector(heading).focus({ preventScroll: true });
      if (isScenario) { updateJourney(); playScenarioVideo(); }
      else if (!scenarioVideo.paused) scenarioVideo.pause();
    }
    brandingPage.dispatchEvent(new CustomEvent('branding:visibility', { detail: isBranding }));
    productPage.dispatchEvent(new CustomEvent('product:visibility', { detail: isProduct }));
    spacePage.dispatchEvent(new CustomEvent('space:visibility', { detail: isSpace }));
  }

  function focusStorySection(section, initial = false) {
    const credits = section.id === 'space-credit';
    const destination = credits ? footer : section;
    const heading = credits ? footer.querySelector('.footer-link') : section.querySelector('h2, h3');
    destination.scrollIntoView({ behavior: initial || reducedMotion.matches ? 'instant' : 'smooth' });
    heading?.focus({ preventScroll: true });
  }

  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      updateHeader();
      updateFooter();
      if (activePage === 'ux-scenario') updateJourney();
      scrollQueued = false;
    });
  }, { passive: true });

  window.addEventListener('hashchange', () => renderPage());
  window.addEventListener('pageshow', updateHeader);
  window.addEventListener('resize', updateFooter);

  document.querySelector('#home-link').addEventListener('click', event => {
    event.preventDefault();
    backgroundScroll = 0;
    if (activePage !== 'background') {
      location.hash = 'background';
    } else {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
  });

  document.querySelector('.skip-link').addEventListener('click', event => {
    event.preventDefault();
    const target = activePage === 'background' ? document.querySelector('.overview')
      : activePage === 'ux-scenario' ? scenarioPage
      : activePage === 'product' ? productPage
      : activePage === 'space' ? spacePage
      : activePage === 'branding' ? brandingPage : continuedPage;
    target.scrollIntoView();
    main.focus({ preventScroll: true });
  });

  // Journey map: highlight the chapter in view and scroll to a chapter without changing the page route.
  const darkMedia = [...scenarioPage.querySelectorAll('[data-tone="dark"] .step-media'), document.querySelector('#site-footer')];

  function updateJourney() {
    // Thin bar once the hero has scrolled away (chapter 01 starts); measured against the full bar height
    // so the switch does not flicker as the bar changes size.
    const barTop = header.offsetHeight;
    const fullHeight = parseFloat(getComputedStyle(scenarioPage).getPropertyValue('--journey-height')) || 76;
    const stuck = scenarioHero.getBoundingClientRect().bottom <= barTop + fullHeight;
    journeyNav.classList.toggle('is-stuck', stuck);
    // White ink over dark full-width media behind the bar.
    const probe = barTop + journeyNav.offsetHeight / 2;
    const dark = stuck && darkMedia.some(el => { const r = el.getBoundingClientRect(); return r.top <= probe && r.bottom >= probe; });
    journeyNav.classList.toggle('is-dark', dark);
    const line = window.innerHeight * 0.45;
    let current = -1;
    chapters.forEach((chapter, index) => {
      if (chapter.getBoundingClientRect().top <= line) current = index;
    });
    journeyNav.classList.toggle('has-current', current >= 0);
    journeyLinks.forEach((link, index) => {
      link.classList.toggle('is-passed', index < current);
      if (index === current) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    const active = journeyLinks[current];
    const list = active?.closest('ol');
    if (active && list && list.scrollWidth > list.clientWidth) {
      const target = active.parentElement.offsetLeft - 24;
      if (Math.abs(list.scrollLeft - target) > 4) list.scrollTo({ left: target, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
  }

  journeyLinks.forEach((link, index) => {
    link.addEventListener('click', event => {
      event.preventDefault();
      chapters[index].scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      chapters[index].querySelector('h2').setAttribute('tabindex', '-1');
      chapters[index].querySelector('h2').focus({ preventScroll: true });
    });
  });

  // Inline films: load when near the viewport, play only while visible.
  const autoVideos = [...scenarioPage.querySelectorAll('video.auto-video')];
  if ('IntersectionObserver' in window) {
    const videoWatcher = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        // data-once films play a single time, the first time they come into view.
        const once = 'once' in target.dataset;
        if (isIntersecting) {
          if (once && target.dataset.played) return;
          if (!target.src) { target.muted = true; target.defaultMuted = true; target.src = target.dataset.src; }
          if (!document.hidden) {
            const attempt = startVideo(target);
            if (attempt) attempt.then(() => { if (once) target.dataset.played = 'true'; }).catch(() => {});
          }
        } else if (!once && !target.paused) target.pause();
      });
    }, { rootMargin: '200px 0px' });
    autoVideos.forEach(v => videoWatcher.observe(v));
  } else {
    autoVideos.forEach(v => { v.src = v.dataset.src; });
  }

  // Background page: cards, keyword map and direction copy animate in once when scrolled into view.
  const bgReveals = document.querySelectorAll('#background-page [data-reveal]');
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const bgRevealer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.closest('[data-reveal]').classList.add('is-in');
        bgRevealer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -25% 0px' });
    bgReveals.forEach(target => bgRevealer.observe(target.querySelector('[data-reveal-anchor]') || target));
  } else {
    bgReveals.forEach(target => target.classList.add('is-in'));
  }

  const revealTargets = scenarioPage.querySelectorAll('.chapter-head, .step, .sense, .flow');
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const revealer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach(target => {
      target.classList.add('reveal');
      revealer.observe(target);
    });
  }

  playToggle.addEventListener('click', () => {
    if (video.paused) {
      userPaused = false;
      void playFilm();
    } else {
      userPaused = true;
      video.pause();
    }
  });
  soundToggle.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 1;
    soundWanted = !video.muted;
    updatePlaybackControls();
    if (video.paused && !userPaused) void playFilm();
  });
  video.addEventListener('play', () => {
    updatePlaybackControls();
  });
  video.addEventListener('pause', updatePlaybackControls);
  // Playback bar: shows progress and lets the visitor jump to any point.
  const clock = s => { s = Math.max(0, Math.floor(s || 0)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  let seeking = false;
  function updateProgress() {
    const d = video.duration || 0;
    if (!seeking) seek.value = d ? Math.round(video.currentTime / d * 1000) : 0;
    seek.style.setProperty('--level', `${seek.value / 10}%`);
    seek.setAttribute('aria-valuetext', `${clock(video.currentTime)} / ${clock(d)}`);
    timeCurrent.textContent = clock(video.currentTime);
    timeTotal.textContent = clock(d);
  }
  ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked'].forEach(e => video.addEventListener(e, updateProgress));
  seek.addEventListener('input', () => {
    seeking = true;
    if (video.duration) video.currentTime = seek.value / 1000 * video.duration;
    updateProgress();
  });
  seek.addEventListener('change', () => { seeking = false; updateProgress(); });

  // Quality menu: swap the film file and carry on from the same moment.
  const qualityToggle = document.querySelector('#quality-toggle');
  const qualityMenu = document.querySelector('#quality-menu');
  const qualityItems = [...qualityMenu.querySelectorAll('button')];
  function setMenu(open) {
    qualityMenu.hidden = !open;
    qualityToggle.setAttribute('aria-expanded', String(open));
    film.classList.toggle('menu-open', open);
    if (open) (qualityItems.find(i => i.getAttribute('aria-checked') === 'true') || qualityItems[0]).focus();
  }
  qualityToggle.addEventListener('click', () => setMenu(qualityMenu.hidden));
  document.addEventListener('pointerdown', event => {
    if (!qualityMenu.hidden && !event.target.closest('.fc-quality')) setMenu(false);
  });
  qualityMenu.addEventListener('keydown', event => {
    const i = qualityItems.indexOf(document.activeElement);
    if (event.key === 'Escape') { setMenu(false); qualityToggle.focus(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      qualityItems[(i + (event.key === 'ArrowDown' ? 1 : qualityItems.length - 1)) % qualityItems.length].focus();
    }
  });
  qualityItems.forEach(item => item.addEventListener('click', () => {
    setMenu(false);
    qualityItems.forEach(i => i.setAttribute('aria-checked', String(i === item)));
    qualityToggle.textContent = item.dataset.short;
    qualityToggle.setAttribute('aria-label', `화질 선택, 현재 ${item.textContent}`);
    const source = video.querySelector('source');
    if (source.getAttribute('src') === item.dataset.src) return;
    const time = video.currentTime;
    const wasPlaying = !video.paused;
    source.setAttribute('src', item.dataset.src);
    video.load();
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = Math.min(time, (video.duration || time) - 0.1);
      if (wasPlaying) video.play().catch(() => {});
    }, { once: true });
  }));

  // Skip ±10 s, picture-in-picture and full screen.
  const skip = delta => { if (video.duration) video.currentTime = Math.min(Math.max(video.currentTime + delta, 0), video.duration - 0.1); };
  document.querySelector('#skip-back').addEventListener('click', () => skip(-10));
  document.querySelector('#skip-forward').addEventListener('click', () => skip(10));
  const pipToggle = document.querySelector('#pip-toggle');
  if (document.pictureInPictureEnabled && !video.disablePictureInPicture) {
    pipToggle.hidden = false;
    pipToggle.addEventListener('click', () => {
      (document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture()).catch(() => {});
    });
  }
  const fullToggle = document.querySelector('#fullscreen-toggle');
  fullToggle.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (film.requestFullscreen) film.requestFullscreen().catch(() => {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });
  document.addEventListener('fullscreenchange', () => {
    fullToggle.setAttribute('aria-label', document.fullscreenElement ? '전체 화면 종료' : '전체 화면');
  });

  volume.addEventListener('input', () => {
    video.volume = Number(volume.value);
    video.muted = video.volume === 0;
    soundWanted = !video.muted;
  });

  // Show the controls while the pointer moves over the film; hide them after a short rest.
  let controlsTimer = 0;
  let suppressUntil = 0;
  const controls = film.querySelector('.film-controls');
  function hideControls() {
    clearTimeout(controlsTimer);
    film.classList.remove('show-controls');
    film.classList.add('controls-off');
    // A mouse click leaves focus on the button; drop it so focus does not hold the panel open.
    if (controls.contains(document.activeElement)) document.activeElement.blur();
  }
  function showControls(event) {
    if (event && event.pointerType === 'mouse' && performance.now() < suppressUntil) return;
    film.classList.add('show-controls');
    film.classList.remove('hide-cursor', 'controls-off');
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => {
      if (controls.matches(':hover') || film.classList.contains('menu-open')) return showControls();
      film.classList.remove('show-controls');
      film.classList.add('hide-cursor');
    }, 2500);
  }
  ['pointermove', 'pointerdown', 'touchstart'].forEach(e => film.addEventListener(e, showControls, { passive: true }));
  // Leaving the control panel hides it at once; a short pause stops the next mouse move
  // over the film from bringing it straight back.
  controls.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    if (!qualityMenu.hidden) setMenu(false);
    suppressUntil = performance.now() + 900;
    hideControls();
  });
  film.addEventListener('pointerleave', () => {
    clearTimeout(controlsTimer);
    film.classList.remove('show-controls', 'hide-cursor');
  });
  video.addEventListener('volumechange', updatePlaybackControls);
  video.addEventListener('error', () => {
    filmStatus.textContent = '영상을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
    filmStatus.classList.remove('visually-hidden');
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      filmInView = entries[0].isIntersecting;
      if (filmInView) void playFilm();
      else video.pause();
    }, { threshold: 0 }).observe(video);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { video.pause(); scenarioVideo.pause(); }
    else { void playFilm(); playScenarioVideo(); }
  });

  renderPage(true);
  updatePlaybackControls();
})();
