(() => {
  'use strict';

  const page = document.querySelector('#branding-page');
  if (!page) return;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const readyToPlay = () => !page.hidden && !document.hidden;
  const visibilityHandlers = [];

  function watchViewport(element, onVisibility, threshold = 0.25) {
    let inView = false;
    function update() {
      onVisibility(inView && readyToPlay());
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting && entry.intersectionRatio >= threshold;
        update();
      }, { threshold }).observe(element);
    } else {
      const measure = () => {
        const bounds = element.getBoundingClientRect();
        inView = bounds.bottom > 0 && bounds.top < innerHeight;
        update();
      };
      window.addEventListener('scroll', measure, { passive: true });
      visibilityHandlers.push(measure);
      measure();
    }
    visibilityHandlers.push(update);
  }

  function updateVisibility() {
    visibilityHandlers.forEach(update => update());
  }
  page.addEventListener('branding:visibility', updateVisibility);
  document.addEventListener('visibilitychange', updateVisibility);
  window.addEventListener('pageshow', updateVisibility);
  reduceMotion.addEventListener('change', updateVisibility);

  const chapters = [...page.querySelectorAll('[data-brand-chapter]')];
  const links = [...page.querySelectorAll('.branding-trail a')];
  let scrollRequest;
  const trail = page.querySelector('.branding-trail');
  const siteHeader = document.querySelector('#site-header');
  const darkSurfaces = [...page.querySelectorAll('.branding-hero, .brand-research-exhibits, .brand-core, .brand-alps, .brand-lockup, .brand-slogan, .alpine-light, .brand-package-film'), document.querySelector('#site-footer')];
  function updateTrail() {
    const barTop = siteHeader.offsetHeight;
    const stuck = trail.getBoundingClientRect().top <= barTop + 0.5;
    trail.classList.toggle('is-stuck', stuck);
    const probe = barTop + trail.offsetHeight / 2;
    trail.classList.toggle('is-dark', stuck && darkSurfaces.some(el => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top <= probe && r.bottom >= probe;
    }));
  }
  function updateChapter() {
    scrollRequest = undefined;
    if (page.hidden) return;
    updateTrail();
    const readingLine = Math.min(innerHeight * 0.38, 330);
    const chapter = chapters.findLast(section => section.getBoundingClientRect().top <= readingLine) ?? chapters[0];
    for (const link of links) {
      if (link.hash === `#${chapter.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', () => {
    if (scrollRequest === undefined) scrollRequest = requestAnimationFrame(updateChapter);
  }, { passive: true });
  page.addEventListener('branding:visibility', updateChapter);
  updateChapter();

  function loadVideo(video) {
    if (video.getAttribute('src')) return;
    video.src = video.dataset.src;
    video.load();
  }

  for (const video of page.querySelectorAll('[data-brand-film]')) {
    const region = video.closest('.step-media, .branding-hero');
    const toggle = region.querySelector('[data-brand-film-toggle]');
    let visible = false;
    let choice;
    function sync() {
      if (!visible || !(choice ?? true)) {
        video.pause();
        return;
      }
      loadVideo(video);
      void video.play().catch(() => {});
    }
    function updateToggle() {
      if (!toggle) return;
      const subject = toggle.dataset.filmLabel;
      toggle.textContent = `${video.paused ? 'Play' : 'Pause'} ${subject}`;
    }
    toggle?.addEventListener('click', () => {
      choice = video.paused;
      sync();
    });
    video.addEventListener('play', updateToggle);
    video.addEventListener('pause', updateToggle);
    video.addEventListener('error', () => {
      if (toggle) toggle.hidden = true;
    });
    watchViewport(region, inView => {
      visible = inView;
      sync();
    });
  }

  const core = page.querySelector('[data-brand-reveal]');
  if (!reduceMotion.matches && 'IntersectionObserver' in window) {
    core.classList.add('is-waiting');
    const reveal = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      core.classList.remove('is-waiting');
      reveal.disconnect();
    }, { threshold: 0.2 });
    reveal.observe(core);
  }

  window.setupDoyaBrandMotion?.(page, watchViewport, reduceMotion);
  const pictograms = page.querySelector('[data-pictograms]');
  if (pictograms) {
    watchViewport(pictograms.querySelector('.brand-pictogram-focus'), inView => {
      pictograms.classList.toggle('is-playing', inView && !reduceMotion.matches);
    });
  }
  const wordmarkGuide = page.querySelector('[data-wordmark-guide]');
  if (wordmarkGuide) {
    watchViewport(wordmarkGuide, inView => {
      wordmarkGuide.classList.toggle('is-playing', inView);
    });
  }

  function setupKeyVisual() {
    const region = page.querySelector('[data-brand-key-visual]');
    const video = region.querySelector('[data-key-video]');
    const poster = region.querySelector('[data-key-poster]');
    const toggle = region.querySelector('[data-key-toggle]');
    const options = [...region.querySelectorAll('[data-key]')];
    const ranges = [
      { start: 0, still: 3.15, end: 3.48 },
      { start: 3.92, still: 7.05, end: 7.40 },
      { start: 7.84, still: 11.35, end: 12.10 },
    ];
    let selected = 0;
    let requested = true;
    let visible = false;
    let choice;
    let seekTo = 0;
    let single = false;

    function showPoster(index) {
      poster.src = options[index].dataset.poster;
      poster.alt = options[index].dataset.alt;
      poster.hidden = false;
      video.classList.remove('is-ready');
      video.hidden = true;
    }

    function select(index) {
      selected = index;
      options.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    }

    function sync() {
      toggle.textContent = requested ? 'Pause' : 'Play';
      if (!requested || !visible) {
        video.pause();
        return;
      }
      video.hidden = false;
      loadVideo(video);
      if (seekTo !== null && video.readyState >= 1) {
        video.currentTime = seekTo;
        seekTo = null;
      }
      void video.play().catch(error => {
        if (error.name === 'AbortError' || !visible) return;
        requested = false;
        toggle.textContent = 'Play';
        showPoster(selected);
      });
    }
    function stop() {
      requested = false;
      sync();
    }

    video.addEventListener('loadedmetadata', sync);
    function revealMovie() {
      if (requested && !video.paused && !video.seeking && seekTo === null) {
        poster.hidden = true;
        video.classList.add('is-ready');
      }
    }
    video.addEventListener('playing', revealMovie);
    video.addEventListener('seeked', revealMovie);
    video.addEventListener('timeupdate', () => {
      if (!requested || seekTo !== null) return;
      const time = video.currentTime;
      if (single && time >= ranges[selected].end) {
        video.currentTime = ranges[selected].still;
        stop();
      } else if (!single) {
        select(time >= ranges[2].start ? 2 : time >= ranges[1].start ? 1 : 0);
      }
    });
    video.addEventListener('ended', stop);
    video.addEventListener('error', () => {
      stop();
      showPoster(selected);
    });
    for (const [index, option] of options.entries()) {
      option.addEventListener('click', () => {
        select(index);
        choice = true;
        requested = choice;
        single = true;
        seekTo = ranges[index].start;
        showPoster(index);
        sync();
      });
    }
    toggle.addEventListener('click', () => {
      choice = !requested;
      requested = choice;
      if (requested && (video.ended || single && video.currentTime >= ranges[selected].still)) {
        seekTo = single ? ranges[selected].start : 0;
      }
      sync();
    });
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches && choice !== true) {
        stop();
        showPoster(selected);
      }
    });
    watchViewport(region, inView => {
      visible = inView;
      sync();
    });
  }
  setupKeyVisual();

  function setupAlpine() {
    const region = page.querySelector('[data-alpine]');
    const marker = region.querySelector('[data-alpine-marker]');
    const day = region.querySelector('[data-alpine-day]');
    const night = region.querySelector('[data-alpine-night]');
    const phase = region.querySelector('[data-alpine-phase]');
    const status = region.querySelector('[data-alpine-status]');
    const play = region.querySelector('[data-alpine-play]');
    const restart = region.querySelector('[data-alpine-restart]');
    const colors = [...region.querySelectorAll('[data-alpine-stop]')];
    const duration = 12200;
    const arrival = [0, 2100, 4170, 6240, 8310];
    const leave = [1180, 3240, 5310, 7380, 10450];
    const positionTrack = arrival.flatMap((time, i) => [
      [time, `${10 + i * 20}%`],
      [leave[i], `${10 + i * 20}%`, 'ease-in-out'],
    ]);
    const dayTrack = [[0,0], [1180,0,'ease-in-out'], [2100,1], [6520,1,'ease-in-out'], [7110,.08]];
    const nightTrack = [[0,0], [3240,0,'ease-in-out'], [4170,.55], [5310,.55,'ease-in-out'], [6240,1], [7380,1,'ease-in-out'], [8310,.26]];
    function makeTrack(element, property, frames) {
      const keys = [...frames, [duration, frames.at(-1)[1]]].map(([at, value, easing = 'linear']) => ({
        [property]: value, offset: at / duration, easing,
      }));
      const animation = element.animate(keys, { duration, fill: 'both' });
      animation.pause();
      animation.currentTime = 0;
      return animation;
    }
    const tracks = typeof marker.animate === 'function' ? [
      makeTrack(marker, 'left', positionTrack), makeTrack(day, 'opacity', dayTrack),
      makeTrack(night, 'opacity', nightTrack),
    ] : [];
    const dayPoses = [0, 1, 1, 1, .08];
    const nightPoses = [0, 0, .55, 1, .26];
    let requested = !reduceMotion.matches && tracks.length > 0;
    let visible = false;
    let current = 0;
    let lastTick;
    let frame;
    let selection = -1;
    let wasTransitioning;

    function pose(index, transitioning) {
      if (selection !== index || wasTransitioning !== transitioning) {
        selection = index;
        wasTransitioning = transitioning;
        const chosen = colors[index].dataset;
        phase.textContent = chosen.phase;
        if (!tracks.length) {
          marker.style.left = `${10 + index * 20}%`;
          day.style.opacity = dayPoses[index];
          night.style.opacity = nightPoses[index];
        }
        colors.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index && !transitioning)));
        phase.style.opacity = transitioning ? '0.6' : '1';
      }
    }

    function paint(time) {
      tracks.forEach(animation => { animation.currentTime = time; });
      let index = 0;
      let transitioning = false;
      for (let i = 1; i < arrival.length; i += 1) {
        if (time >= arrival[i]) index = i;
        else {
          if (time > leave[i - 1]) transitioning = true;
          break;
        }
      }
      pose(index, transitioning);
    }

    function tick(now) {
      if (lastTick !== undefined) current = (current + now - lastTick) % duration;
      lastTick = now;
      paint(current);
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      play.textContent = requested ? 'Pause' : 'Play';
      if (!requested || !visible) {
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
        lastTick = undefined;
      } else if (frame === undefined) {
        frame = requestAnimationFrame(tick);
      }
    }

    colors.forEach((button, i) => {
      button.addEventListener('click', () => {
        requested = false;
        current = arrival[i];
        paint(current);
        status.textContent = `${button.dataset.phase}, ${button.dataset.color}, ${button.dataset.hex}`;
        sync();
      });
    });
    play.disabled = tracks.length === 0;
    play.addEventListener('click', () => {
      requested = !requested;
      sync();
    });
    restart.addEventListener('click', () => {
      current = 0;
      paint(current);
      requested = !reduceMotion.matches && tracks.length > 0;
      status.textContent = 'Morning, Alpine Silver, #E7F4F8';
      sync();
    });
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) {
        requested = false;
        current = arrival[selection];
        paint(current);
        sync();
      }
    });
    watchViewport(region, inView => {
      visible = inView;
      sync();
    });
    paint(0);
    sync();
  }
  setupAlpine();

  const dialog = page.querySelector('.brand-image-dialog');
  if (typeof dialog.showModal === 'function') {
    const picture = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption');
    let pictures = [];
    let selected = 0;
    let opener;
    function showImage(index) {
      selected = (index + pictures.length) % pictures.length;
      const image = pictures[selected];
      picture.src = image.currentSrc || image.src;
      picture.alt = image.alt;
      caption.textContent = image.alt;
    }
    for (const button of page.querySelectorAll('[data-brand-image]')) {
      button.addEventListener('click', () => {
        opener = button;
        pictures = [...button.closest('.brand-gallery').querySelectorAll('img')];
        showImage(pictures.indexOf(button.querySelector('img')));
        dialog.showModal();
      });
    }
    dialog.querySelector('.brand-dialog-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.brand-dialog-prev').addEventListener('click', () => showImage(selected - 1));
    dialog.querySelector('.brand-dialog-next').addEventListener('click', () => showImage(selected + 1));
    dialog.addEventListener('close', () => {
      picture.removeAttribute('src');
      if (!page.hidden) opener?.focus();
    });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showImage(selected + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    page.addEventListener('branding:visibility', event => {
      if (!event.detail && dialog.open) dialog.close();
    });
  }
})();
