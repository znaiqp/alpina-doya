(() => {
  'use strict';

  const page = document.querySelector('#space-page');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const films = new Map();
  for (const video of page.querySelectorAll('.space-film')) {
    const toggle = video.parentElement.querySelector('.space-film-toggle');
    const subject = video.getAttribute('aria-label');
    const state = { inView: false, choice: undefined };
    films.set(video, state);
    toggle.hidden = false;

    function updateLabel() {
      const action = video.paused ? '재생' : '일시정지';
      toggle.textContent = action;
      toggle.setAttribute('aria-label', `${subject} ${action}`);
    }
    video.addEventListener('play', updateLabel);
    video.addEventListener('pause', updateLabel);
    video.addEventListener('error', () => { toggle.hidden = true; });

    toggle.addEventListener('click', () => {
      state.choice = video.paused;
      if (state.choice) {
        start(video);
      } else {
        video.pause();
      }
    });
  }

  function start(video) {
    if (!video.hasAttribute('src')) {
      video.src = video.dataset.src;
      video.load();
    }
    void video.play().catch(() => {});
  }

  function syncFilm(video, state) {
    if (!page.hidden && !document.hidden && state.inView && (state.choice ?? !reducedMotion.matches)) {
      start(video);
    } else {
      video.pause();
    }
  }

  function syncFilms() {
    for (const [video, state] of films) syncFilm(video, state);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target;
        const state = films.get(video);
        state.inView = entry.isIntersecting && entry.intersectionRatio >= 0.4;
        syncFilm(video, state);
      }
    }, { threshold: 0.4 });
    for (const video of films.keys()) observer.observe(video);
  }
  page.addEventListener('space:visibility', syncFilms);
  document.addEventListener('visibilitychange', syncFilms);
  reducedMotion.addEventListener('change', syncFilms);
})();
