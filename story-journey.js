(() => {
  'use strict';

  const header = document.querySelector('#site-header');
  const footer = document.querySelector('#site-footer');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  for (const page of document.querySelectorAll('[data-story-journey]')) {
    const hero = page.querySelector('.scenario-hero');
    const journey = page.querySelector('.journey');
    const links = [...journey.querySelectorAll('a')];
    const destinations = new Map(links.map(link => [document.getElementById(link.hash.slice(1)), link]));
    const creditLink = journey.querySelector('[href="#space-credit"]');
    const sections = [...page.querySelectorAll('[id]')].filter(section => destinations.has(section) && section.id !== 'space-credit');
    const darkMedia = [...page.querySelectorAll('[data-tone="dark"] .step-media'), footer];
    let selectedLink;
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
      const active = sections.findLast(section => section.getBoundingClientRect().top <= readingLine);
      const inCredits = creditLink && footer.getBoundingClientRect().top <= readingLine;
      const selected = inCredits ? creditLink : destinations.get(active) ?? links[0];
      if (selected === selectedLink) return;
      selectedLink?.removeAttribute('aria-current');
      selected.setAttribute('aria-current', 'step');
      selectedLink = selected;

      const list = selected.closest('ol');
      if (list.scrollWidth > list.clientWidth) {
        const bounds = list.getBoundingClientRect();
        const link = selected.getBoundingClientRect();
        if (link.left < bounds.left || link.right > bounds.right) {
          list.scrollTo({ left: list.scrollLeft + link.left - bounds.left - 24, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        }
      }
    }

    function schedule() {
      if (!page.hidden && frame === undefined) frame = requestAnimationFrame(updateJourney);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    page.addEventListener(`${page.dataset.storyJourney}:visibility`, schedule);
    schedule();
  }
})();
