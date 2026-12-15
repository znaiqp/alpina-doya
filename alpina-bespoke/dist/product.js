(() => {
  'use strict';

  const page = document.getElementById('product-page');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibility = 'product:visibility';
  const clamp = value => Math.min(1, Math.max(0, value));
  const isActive = () => !page.hidden && !document.hidden;

  const films = new Map();
  for (const video of page.querySelectorAll('[data-product-film]')) {
    const toggle = video.parentElement.querySelector('.product-film-toggle');
    const isScrub = video.hasAttribute('data-film-scrub');
    const state = { inView: false, requested: undefined, isScrub };
    films.set(video, state);
    const syncLabel = () => {
      const label = video.ended ? '다시 재생' : video.paused ? '재생' : '일시정지';
      toggle.textContent = label;
      toggle.setAttribute('aria-label', video.getAttribute('aria-label') + ' ' + label);
    };
    for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, syncLabel);
    video.addEventListener('error', () => { toggle.hidden = true; });
    if (video.hasAttribute('data-film-once')) {
      video.addEventListener('ended', () => { state.requested = false; });
    }
    toggle.addEventListener('click', () => {
      state.requested = video.paused;
      if (state.requested) startFilm(video);
      else video.pause();
    });
    syncLabel();
  }

  function loadFilm(video) {
    if (!video.hasAttribute('src')) {
      video.src = video.dataset.src;
      video.load();
    }
  }

  function startFilm(video) {
    loadFilm(video);
    if (video.ended) video.currentTime = 0;
    void video.play().catch(() => {});
  }

  function syncFilm(video, state) {
    video.parentElement.querySelector('.product-film-toggle').hidden = state.isScrub && !reducedMotion.matches;
    const approved = state.requested ?? (!reducedMotion.matches && !state.isScrub);
    if (isActive() && state.inView && approved) startFilm(video);
    else video.pause();
  }

  function syncFilms() {
    for (const [video, state] of films) syncFilm(video, state);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = films.get(entry.target);
      state.inView = entry.isIntersecting;
      syncFilm(entry.target, state);
    }
  }, { threshold: 0.35 });
  for (const video of films.keys()) observer.observe(video);

  for (const region of page.querySelectorAll('[data-product-scrub]')) {
    const video = region.querySelector('video');
    let pending;
    function renderScrub() {
      pending = undefined;
      if (!isActive() || reducedMotion.matches) return;
      const bounds = region.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > innerHeight * 1.25) return;
      loadFilm(video);
      if (!Number.isFinite(video.duration) || video.seeking) return;

      const visibleHeight = video.parentElement.offsetHeight;
      const top = document.getElementById('site-header').offsetHeight + page.querySelector('.journey').offsetHeight;
      const progress = clamp((top - bounds.top) / Math.max(1, region.offsetHeight - visibleHeight));
      const time = progress * Math.max(0, video.duration - 1 / 30);
      if (Math.abs(video.currentTime - time) >= 1 / 30) video.currentTime = time;
    }

    function scheduleScrub() {
      if (pending === undefined && isActive()) pending = requestAnimationFrame(renderScrub);
    }

    window.addEventListener('scroll', scheduleScrub, { passive: true });
    window.addEventListener('resize', scheduleScrub);
    for (const event of ['loadedmetadata', 'seeked']) video.addEventListener(event, scheduleScrub);
    page.addEventListener(visibility, scheduleScrub);
    reducedMotion.addEventListener('change', scheduleScrub);
    scheduleScrub();
  }

  for (const sequence of page.querySelectorAll('[data-product-sequence]')) {
    const video = sequence.querySelector('video');
    const steps = [...sequence.querySelectorAll('[data-sequence-step]')];
    let selected = -1;

    function selectStep(index) {
      if (selected === index) return;
      steps[selected]?.removeAttribute('aria-current');
      steps[index].setAttribute('aria-current', 'step');
      selected = index;
    }

    video.addEventListener('timeupdate', () => {
      if (!Number.isFinite(video.duration) || video.duration === 0) return;
      selectStep(Math.min(steps.length - 1, Math.floor(video.currentTime / video.duration * steps.length)));
    });
    steps.forEach((step, index) => {
      step.addEventListener('click', () => {
        loadFilm(video);
        const jump = () => { video.currentTime = video.duration * index / steps.length; };
        if (Number.isFinite(video.duration)) jump();
        else video.addEventListener('loadedmetadata', jump, { once: true });
        selectStep(index);
        films.get(video).requested = true;
        startFilm(video);
      });
    });
    selectStep(0);
  }

  for (const dial of page.querySelectorAll('[data-product-dial]')) {
    const options = [...dial.querySelectorAll('[data-mode-name]')];
    const dialOrder = ['Vision', 'Sound', 'Touch', 'Scent'];
    const title = dial.querySelector('strong');
    const description = dial.querySelectorAll('.product-mode-copy span');
    const device = dial.querySelector('.product-dial-device');
    let current = 0;
    let animation;

    function setMode(index) {
      if (index === current) return;
      const mode = options[index].dataset;
      options[current].setAttribute('aria-pressed', 'false');
      options[index].setAttribute('aria-pressed', 'true');
      current = index;
      title.textContent = mode.modeName;
      description[0].textContent = mode.modeKo;
      description[1].textContent = mode.modeEn;

      animation?.cancel();
      if (!reducedMotion.matches) {
        animation = device.animate(
          [{ opacity: 0.78, transform: 'translateY(3px) scale(0.985)' }, { opacity: 1, transform: 'none' }],
          { duration: 340, easing: 'ease-out' },
        );
      }
    }

    for (const button of dial.querySelectorAll('[data-mode-offset]')) {
      button.addEventListener('click', () => {
        const offset = Number(button.dataset.modeOffset);
        const position = dialOrder.indexOf(options[current].dataset.modeName);
        const name = dialOrder[(position + offset + dialOrder.length) % dialOrder.length];
        setMode(options.findIndex(option => option.dataset.modeName === name));
      });
    }
    options.forEach((button, index) => button.addEventListener('click', () => setMode(index)));
  }

  for (const assembly of page.querySelectorAll('[data-product-parts]')) {
    const video = assembly.querySelector('video');
    const pins = assembly.querySelector('.product-parts');
    const buttons = [...pins.querySelectorAll('button')];
    const label = assembly.querySelector('.product-part-label');
    const copy = label.querySelector('span');
    const title = label.querySelector('strong');
    let pinned;

    function show(button) {
      label.hidden = !button;
      for (const marker of buttons) marker.setAttribute('aria-pressed', String(marker === pinned));
      if (!button) return;
      title.textContent = button.dataset.partName;
      copy.textContent = button.dataset.partDescription;
    }

    pins.hidden = !reducedMotion.matches;
    video.addEventListener('play', () => {
      pinned = undefined;
      show();
      pins.hidden = true;
    });
    video.addEventListener('ended', () => { pins.hidden = false; });
    video.addEventListener('error', () => { pins.hidden = false; });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches && video.paused) pins.hidden = false;
    });
    for (const button of buttons) {
      button.addEventListener('pointerenter', () => show(pinned ?? button));
      button.addEventListener('pointerleave', () => show(pinned));
      button.addEventListener('focus', () => show(button));
      button.addEventListener('blur', () => show(pinned));
      button.addEventListener('click', () => {
        pinned = pinned === button ? undefined : button;
        show(pinned);
      });
      button.addEventListener('keydown', event => {
        if (event.key === 'Escape') { pinned = undefined; show(); }
      });
    }
  }

  const review = page.querySelector('[data-product-unreal]');
  const clips = [...review.querySelectorAll('[data-research-src]')];
  const reviewVideo = review.querySelector('video');
  const reviewTitle = review.querySelectorAll('.product-player-toolbar p');
  const reviewPlay = review.querySelector('[data-research-play]');
  const reviewOffsets = [...review.querySelectorAll('[data-research-offset]')];
  let clipIndex = 0;
  let reviewInView = false;
  let wantsReview;
  let finished = false;
  let dragStart;
  let captionAnimation;

  function updateReviewLabel() {
    const caption = finished ? '처음부터 재생' : reviewVideo.paused ? '재생' : '일시정지';
    reviewPlay.textContent = caption;
    reviewPlay.setAttribute('aria-label', '언리얼 UX 리서치 ' + caption);
    reviewOffsets[0].disabled = clipIndex === 0;
    reviewOffsets[1].disabled = clipIndex === clips.length - 1;
  }

  function syncReview() {
    const clip = clips[clipIndex].dataset;
    if (!isActive() || !reviewInView || finished || !(wantsReview ?? !reducedMotion.matches)) {
      reviewVideo.pause();
      return;
    }
    if (reviewVideo.getAttribute('src') !== clip.researchSrc) reviewVideo.src = clip.researchSrc;
    void reviewVideo.play().catch(() => {});
  }

  function displayClip(index) {
    if (index < 0 || index >= clips.length) return;
    clipIndex = index;
    finished = false;
    const clip = clips[clipIndex].dataset;
    reviewVideo.pause();
    reviewVideo.removeAttribute('src');
    reviewVideo.poster = clip.researchPoster;
    reviewVideo.load();
    reviewTitle[0].textContent = clip.titleKo;
    reviewTitle[1].textContent = clip.titleEn;
    captionAnimation?.cancel();
    if (!reducedMotion.matches) {
      captionAnimation = reviewTitle[0].parentElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    }
    updateReviewLabel();
    syncReview();
  }

  for (const offset of reviewOffsets) offset.addEventListener('click', () => {
    wantsReview = !reducedMotion.matches || wantsReview === true;
    displayClip(clipIndex + Number(offset.dataset.researchOffset));
  });
  for (const event of ['play', 'pause']) reviewVideo.addEventListener(event, updateReviewLabel);
  reviewVideo.addEventListener('ended', () => {
    if (clipIndex < clips.length - 1) displayClip(clipIndex + 1);
    else {
      finished = true;
      updateReviewLabel();
    }
  });
  reviewVideo.addEventListener('pointerdown', event => {
    dragStart = event.clientX;
    reviewVideo.setPointerCapture(event.pointerId);
  });
  reviewVideo.addEventListener('pointercancel', () => { dragStart = undefined; });
  reviewVideo.addEventListener('pointerup', event => {
    if (dragStart === undefined) return;
    const distance = event.clientX - dragStart;
    dragStart = undefined;
    if (Math.abs(distance) >= 45) displayClip(clipIndex + (distance < 0 ? 1 : -1));
  });
  reviewPlay.addEventListener('click', () => {
    wantsReview = reviewVideo.paused || finished;
    if (finished) displayClip(0);
    else syncReview();
  });
  const reviewObserver = new IntersectionObserver(entries => {
    reviewInView = entries[0].isIntersecting;
    syncReview();
  }, { threshold: 0.35 });
  reviewObserver.observe(reviewVideo);
  updateReviewLabel();

  function sync() {
    syncFilms();
    syncReview();
  }
  page.addEventListener(visibility, sync);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
  sync();

  const dialog = page.querySelector('.product-prototype-dialog');
  const close = dialog.querySelector('button');
  const enlarged = dialog.querySelector('img');
  let opener;
  for (const button of page.querySelectorAll('[data-prototype]')) {
    button.addEventListener('click', () => {
      opener = button;
      enlarged.src = button.querySelector('img').src;
      enlarged.alt = button.dataset.prototype;
      dialog.querySelector('p').textContent = button.dataset.prototype;
      dialog.showModal();
    });
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus());
})();
