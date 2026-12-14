(() => {
  'use strict';

  const page = document.querySelector('#space-page');
  const hero = page.querySelector('.space-hero');
  const journey = page.querySelector('.space-journey');
  const header = document.querySelector('#site-header');
  const footer = document.querySelector('#site-footer');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...journey.querySelectorAll('a')];
  const destinations = new Map(links.map(link => [
    document.getElementById(link.hash.slice(1)), link,
  ]));
  const sections = [...page.querySelectorAll('[data-space-anchor]')].filter(section => destinations.has(section));
  const creditLink = destinations.get(document.getElementById('space-credit'));
  const darkMedia = [...page.querySelectorAll('[data-tone="dark"] .step-media'), footer];
  let selectedJourneyLink;
  let frame;

  function updateJourney() {
    frame = undefined;
    if (page.hidden) return;

    const barTop = header.offsetHeight;
    const journeyHeight = parseFloat(getComputedStyle(page).getPropertyValue('--journey-height'));
    const stuck = hero.getBoundingClientRect().bottom <= barTop + journeyHeight;
    journey.classList.toggle('is-stuck', stuck);
    const probe = barTop + journey.offsetHeight / 2;
    journey.classList.toggle('is-dark', stuck && darkMedia.some(media => {
      const bounds = media.getBoundingClientRect();
      return bounds.top <= probe && bounds.bottom >= probe;
    }));

    const readingLine = innerHeight * 0.45;
    const activeSection = sections.findLast(section => section.getBoundingClientRect().top <= readingLine);
    const selected = footer.getBoundingClientRect().top <= readingLine ? creditLink : destinations.get(activeSection) ?? links[0];
    if (selected === selectedJourneyLink) return;
    selectedJourneyLink?.removeAttribute('aria-current');
    selected.setAttribute('aria-current', 'step');
    selectedJourneyLink = selected;

    const list = selected.closest('ol');
    if (list.scrollWidth > list.clientWidth) {
      const bounds = list.getBoundingClientRect();
      const linkBounds = selected.getBoundingClientRect();
      if (linkBounds.left < bounds.left || linkBounds.right > bounds.right) {
        list.scrollTo({ left: list.scrollLeft + linkBounds.left - bounds.left - 24, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      }
    }
  }

  function requestJourneyUpdate() {
    if (!page.hidden && frame === undefined) frame = requestAnimationFrame(updateJourney);
  }

  window.addEventListener('scroll', requestJourneyUpdate, { passive: true });
  window.addEventListener('resize', requestJourneyUpdate);
  page.addEventListener('space:visibility', requestJourneyUpdate);
  requestJourneyUpdate();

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
