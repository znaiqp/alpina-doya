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
  const backgroundPage = document.querySelector('#background-page');
  const continuedPage = document.querySelector('#continued-page');
  const video = document.querySelector('#hero-video');
  const playToggle = document.querySelector('#play-toggle');
  const soundToggle = document.querySelector('#sound-toggle');
  const filmStart = document.querySelector('#film-start');
  const filmStatus = document.querySelector('#film-status');
  const main = document.querySelector('#main-content');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let activePage = 'background';
  let backgroundScroll = 0;
  let userPaused = false;
  let filmInView = true;
  let scrollQueued = false;

  // Set the media property as well as the HTML attribute for Safari autoplay.
  video.muted = true;
  video.defaultMuted = true;

  function updateHeader() {
    const visible = activePage !== 'background' || window.scrollY > 32;
    header.classList.toggle('is-visible', visible);
    header.inert = !visible;
  }

  function updatePlaybackControls() {
    playToggle.textContent = video.paused ? 'Play' : 'Pause';
    playToggle.setAttribute('aria-label', video.paused ? '영상 재생' : '영상 일시정지');
    soundToggle.textContent = video.muted ? 'Sound on' : 'Sound off';
    soundToggle.setAttribute('aria-label', video.muted ? '영상 소리 켜기' : '영상 소리 끄기');
    soundToggle.setAttribute('aria-pressed', String(!video.muted));
  }

  async function playFilm() {
    if (activePage !== 'background' || userPaused || document.hidden || !filmInView) return;
    try {
      await video.play();
      filmStart.hidden = true;
      filmStatus.textContent = '';
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (activePage === 'background' && !userPaused && filmInView) {
        filmStart.hidden = false;
        filmStatus.textContent = 'Play film 버튼을 눌러 영상을 재생하세요.';
      }
    }
    updatePlaybackControls();
  }

  function renderPage(initial = false) {
    const requested = location.hash.slice(1).toLowerCase();
    if (requested === 'main-content') return;
    const nextPage = pages.has(requested) ? requested : 'background';
    if (!initial && activePage === nextPage) return;

    if (activePage === 'background' && !initial) backgroundScroll = window.scrollY;
    activePage = nextPage;
    const isBackground = activePage === 'background';
    backgroundPage.hidden = !isBackground;
    continuedPage.hidden = isBackground;
    document.title = `${pages.get(activePage)} — Doya BMW ALPINA`;

    document.querySelectorAll('.navigation a').forEach(link => {
      if (link.dataset.page === activePage) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (!initial) window.scrollTo({ top: isBackground ? backgroundScroll : 0, behavior: 'instant' });
    updateHeader();

    if (isBackground) {
      filmInView = video.getBoundingClientRect().bottom > 0;
      void playFilm();
    } else {
      video.pause();
      if (!initial) document.querySelector('#continued-heading').focus({ preventScroll: true });
    }
  }

  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      updateHeader();
      scrollQueued = false;
    });
  }, { passive: true });

  window.addEventListener('hashchange', () => renderPage());
  window.addEventListener('pageshow', updateHeader);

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
    const target = activePage === 'background' ? document.querySelector('.overview') : continuedPage;
    target.scrollIntoView();
    main.focus({ preventScroll: true });
  });

  playToggle.addEventListener('click', () => {
    if (video.paused) {
      userPaused = false;
      void playFilm();
    } else {
      userPaused = true;
      video.pause();
    }
  });
  filmStart.addEventListener('click', () => {
    userPaused = false;
    void playFilm();
  });
  soundToggle.addEventListener('click', () => {
    video.muted = !video.muted;
    updatePlaybackControls();
    if (video.paused && !userPaused) void playFilm();
  });
  video.addEventListener('play', () => {
    filmStart.hidden = true;
    updatePlaybackControls();
  });
  video.addEventListener('pause', updatePlaybackControls);
  video.addEventListener('volumechange', updatePlaybackControls);
  video.addEventListener('error', () => {
    filmStatus.textContent = '영상을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
    filmStatus.classList.remove('visually-hidden');
    filmStart.hidden = true;
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      filmInView = entries[0].isIntersecting;
      if (filmInView) void playFilm();
      else video.pause();
    }, { threshold: 0 }).observe(video);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
    else void playFilm();
  });

  renderPage(true);
  updatePlaybackControls();
})();
