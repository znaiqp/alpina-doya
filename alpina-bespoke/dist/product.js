(() => {
  'use strict';

  const page = document.getElementById('product-page');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibility = 'product:visibility';
  const clamp = value => Math.min(1, Math.max(0, value));
  const isActive = () => !page.hidden && !document.hidden;

  function trackVideo(video) {
    const rail = document.createElement('div');
    rail.className = 'product-progress';
    rail.setAttribute('aria-hidden', 'true');
    video.parentElement.append(rail);
    let tick;
    function update() {
      cancelAnimationFrame(tick);
      rail.style.setProperty('--elapsed', Number.isFinite(video.duration) ? clamp(video.currentTime / video.duration) : 0);
      if (!video.paused && !video.ended) tick = requestAnimationFrame(update);
    }
    for (const event of ['playing', 'pause', 'seeked', 'timeupdate', 'ended', 'loadedmetadata', 'emptied']) video.addEventListener(event, update);
    update();
  }
  const films = new Map();
  for (const video of page.querySelectorAll('[data-product-film]')) {
    const toggle = video.parentElement.querySelector('.product-film-toggle');
    const isScrub = video.hasAttribute('data-film-scrub');
    const state = { inView: false, requested: undefined, isScrub };
    films.set(video, state);
    trackVideo(video);
    if (!isScrub) {
      video.tabIndex = 0;
      video.addEventListener('click', () => toggle.click());
      video.addEventListener('keydown', e => {
        if (!e.repeat && [' ', 'Enter'].includes(e.key)) { e.preventDefault(); toggle.click(); }
      });
    }
    const syncLabel = () => {
      const label = video.ended ? '다시 재생' : video.paused ? '재생' : '일시정지';
      toggle.textContent = label;
      if (!isScrub) video.setAttribute('title', label);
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
    video.closest('[data-product-parts]')?.removeAttribute('data-complete');
    loadFilm(video);
    if (video.ended || (video.hasAttribute('data-film-once') && video.currentTime >= video.duration - 1 / 15)) video.currentTime = 0;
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
      state.inView = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      syncFilm(entry.target, state);
    }
  }, { threshold: [0, 0.25] });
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
      const ease = (start, end) => { const u = clamp((progress - start) / (end - start)); return u*u*(3-2*u); };
      const pan = .52-.20*ease(.07,.25)+.16*ease(.26,.5)-.25*ease(.6,.73)+.66*ease(.73,.94);
      video.style.objectPosition = '50% ' + (pan*100) + '%';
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
    steps.forEach((step, i) => step.style.setProperty('--step', i));
    const watcher = new IntersectionObserver(entries => {
      sequence.classList.toggle('product-sequence-running', entries[0].isIntersecting && isActive());
    });
    watcher.observe(sequence);
    page.addEventListener(visibility, () => sequence.classList.toggle('product-sequence-running', isActive() && sequence.getBoundingClientRect().bottom > 0 && sequence.getBoundingClientRect().top < innerHeight));
    steps.forEach((step, index) => step.addEventListener('click', () => {
      loadFilm(video);
      const jump = () => { video.currentTime = video.duration * index / steps.length; };
      if (Number.isFinite(video.duration)) jump(); else video.addEventListener('loadedmetadata', jump, { once: true });
      films.get(video).requested = true;
      startFilm(video);
    }));
  }

  for (const dial of page.querySelectorAll('[data-product-dial]')) {
    const options = [...dial.querySelectorAll('[data-mode-name]')];
    const dialOrder = ['Vision', 'Sound', 'Touch', 'Scent'];
    const title = dial.querySelector('strong');
    const description = dial.querySelectorAll('.product-mode-copy span');
    const device = dial.querySelector('.product-dial-device');
    let current = 0;
    let busy = false;
    const queue = [];
    function frame(n) {
      const image = new Image(); image.src = 'assets/product/dial-frames/f' + String(n).padStart(3,'0') + '.webp'; return image;
    }
    function caption(index) {
      const mode = options[index].dataset;
      options.forEach((o,i) => o.setAttribute('aria-pressed', String(i === index)));
      title.textContent = mode.modeName;
      description[0].textContent = mode.modeKo;
      description[1].textContent = mode.modeEn;
    }
    async function rotate() {
      if (busy || !queue.length) return;
      busy = true;
      const offset = queue.shift(), position = dialOrder.indexOf(options[current].dataset.modeName);
      const targetName = dialOrder[(position + offset + 4) % 4], target = options.findIndex(o => o.dataset.modeName === targetName);
      const start = 31 * (offset > 0 ? position : (position+3)%4);
      const frames = Array.from({length:31}, (_,i) => frame(start + (offset > 0 ? i : 30-i)));
      await Promise.all(frames.map(i=>i.decode().catch(()=>{})));
      const startTime = performance.now();
      await new Promise(resolve => {
        function draw(now) {
          const t = reducedMotion.matches ? 1 : clamp((now-startTime)/1000);
          device.src = frames[Math.round(t*30)].src;
          if (t < 1) requestAnimationFrame(draw); else resolve();
        }
        requestAnimationFrame(draw);
      });
      current = target; caption(current); busy = false; rotate();
    }
    device.src = frame(0).src;
    for (const button of dial.querySelectorAll('[data-mode-offset]')) button.addEventListener('click', () => { queue.push(Number(button.dataset.modeOffset)); rotate(); });
    options.forEach((button,index)=>button.addEventListener('click',()=>{
      if(busy)return;
      const from=dialOrder.indexOf(options[current].dataset.modeName), to=dialOrder.indexOf(options[index].dataset.modeName);
      for(let n=0;n<(to-from+4)%4;n++)queue.push(1);
      rotate();
    }));
  }

  for (const assembly of page.querySelectorAll('[data-product-parts]')) {
    const video = assembly.querySelector('video');
    const pins = assembly.querySelector('.product-parts');
    const buttons = [...pins.querySelectorAll('button')];
    const label = assembly.querySelector('.product-part-label');
    const copy = label.querySelector('span');
    const title = label.querySelector('strong');
    let pinned;
    const line = document.createElementNS('http://www.w3.org/2000/svg','svg');
    line.setAttribute('viewBox','0 0 960 540'); line.classList.add('product-part-leader');
    const poly = document.createElementNS(line.namespaceURI,'polyline'); line.append(poly);
    assembly.querySelector('.product-view').append(line);
    const skip = document.createElement('button'); skip.className = 'product-parts-skip product-player-button'; skip.textContent = '내부 바로 보기';
    assembly.querySelector('.product-view').append(skip);
    const lastFrame = document.createElement('img');
    lastFrame.className = 'product-last-frame';
    lastFrame.alt = video.getAttribute('aria-label') + ' 마지막 장면';
    lastFrame.src = video.dataset.src.replace('.mp4', '-final.webp');
    assembly.querySelector('.product-view').append(lastFrame);
    skip.onclick=()=>{films.get(video).requested=false;video.pause();video.dispatchEvent(new Event('ended'))};
    video.addEventListener('ended',()=>{assembly.dataset.complete='true'});
    video.addEventListener('ended',()=>{skip.hidden=true});
    video.addEventListener('play',()=>{skip.hidden=false});

    function show(button) {
      label.hidden = !button;
      line.style.opacity = button ? '1' : '0';
      if(button){
        const x=parseFloat(button.style.getPropertyValue('--x'))*9.6,y=parseFloat(button.style.getPropertyValue('--y'))*5.4;
        const left=x<480, edge=left?285:675;
        const top=Math.min(400,Math.max(80,y-90));
        label.style.left=left?'2%':'65%';label.style.top=(top/5.4)+'%';label.style.bottom='auto';
        if(innerWidth<=600){label.style.left='8%';label.style.top='68%'}
        poly.setAttribute('points',innerWidth<=600?x+','+y+' '+x+',380 480,400':x+','+y+' '+(x+(left?-45:45))+','+top+' '+edge+','+top);
      }
      for (const marker of buttons) marker.setAttribute('aria-pressed', String(marker === pinned));
      if (!button) return;
      title.textContent = button.dataset.partName;
      copy.textContent = button.dataset.partDescription;
    }

    pins.hidden = !reducedMotion.matches;
    video.addEventListener('play', () => {
      if (assembly.dataset.complete === 'true') { video.pause(); return; }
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
  trackVideo(reviewVideo);
  const reviewSteps=document.createElement('ol');reviewSteps.className='product-sequence product-research-steps';
  for(const [i,clip] of clips.entries()){
    const li=document.createElement('li'),button=document.createElement('button');button.type='button';
    const no=document.createElement('span');no.textContent=String(i+1).padStart(2,'0');
    const text=document.createElement('strong');text.textContent=clip.dataset.titleKo;
    button.append(no,text);button.onclick=()=>displayClip(i);li.append(button);reviewSteps.append(li);
  }
  review.querySelector('.product-player-toolbar').after(reviewSteps);
  function markReview(){[...reviewSteps.querySelectorAll('button')].forEach((b,i)=>{b.classList.toggle('lit',i<=clipIndex);if(i===clipIndex)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})}
  markReview();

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
    reviewTitle[1].textContent = clip.descriptionEn || clip.titleEn;
    reviewTitle[0].textContent = clip.descriptionKo || clip.titleKo;
    markReview();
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
  reviewVideo.tabIndex=0;reviewVideo.addEventListener('keydown',e=>{if(!e.repeat&&[' ','Enter'].includes(e.key)){e.preventDefault();reviewPlay.click()}});
  reviewVideo.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    dragStart = { x: event.clientX, y: event.clientY };
    reviewVideo.setPointerCapture(event.pointerId);
  });
  reviewVideo.addEventListener('pointercancel', () => { dragStart = undefined; });
  reviewVideo.addEventListener('pointerup', event => {
    if (dragStart === undefined) return;
    const distance = event.clientX - dragStart.x;
    const vertical = event.clientY - dragStart.y;
    dragStart = undefined;
    if (Math.abs(distance) >= 45 && Math.abs(distance) > Math.abs(vertical) * 1.2) displayClip(clipIndex + (distance < 0 ? 1 : -1));
    else if(Math.hypot(distance, vertical)<10) reviewPlay.click();
  });
  reviewPlay.addEventListener('click', () => {
    wantsReview = reviewVideo.paused || finished;
    if (finished) displayClip(0);
    else syncReview();
  });
  const reviewObserver = new IntersectionObserver(entries => {
    reviewInView = entries[0].isIntersecting;
    syncReview();
  }, { threshold: [0, 0.25] });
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
  const close = dialog.querySelector('button'),enlarged = dialog.querySelector('img'),caption = dialog.querySelector('p');
  const photos=[...page.querySelectorAll('[data-prototype]')];
  const previous=document.createElement('button'),next=document.createElement('button');
  previous.type=next.type='button';previous.className='product-gallery-prev product-player-button';next.className='product-gallery-next product-player-button';
  previous.textContent='←';next.textContent='→';previous.setAttribute('aria-label','이전 사진');next.setAttribute('aria-label','다음 사진');dialog.append(previous,next);
  let opener,index=0,start;
  function showPhoto(i){
    index=(i+photos.length)%photos.length;
    const b=photos[index];enlarged.src=b.querySelector('img').src;enlarged.alt=b.dataset.descriptionKo||b.dataset.prototype;
    caption.replaceChildren();const title=document.createElement('strong'),ko=document.createElement('span'),en=document.createElement('small');
    title.textContent=String(index+1).padStart(2,'0')+' / 09 · '+b.dataset.prototype;ko.textContent=b.dataset.descriptionKo;en.textContent=b.dataset.descriptionEn;caption.append(title,ko,en);
    if(!reducedMotion.matches)enlarged.animate([{opacity:.2},{opacity:1}],{duration:350,easing:'ease-out'});
  }
  for(const [i,button] of photos.entries())button.addEventListener('click',()=>{opener=button;showPhoto(i);dialog.showModal()});
  previous.onclick=()=>showPhoto(index-1);next.onclick=()=>showPhoto(index+1);close.onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>opener?.focus());
  dialog.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();showPhoto(index+(e.key==='ArrowRight'?1:-1))}});
  enlarged.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];enlarged.setPointerCapture(e.pointerId)});
  enlarged.addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.2)showPhoto(index+(dx<0?1:-1))});
  enlarged.addEventListener('pointercancel',()=>{start=null});

  // Observe individual blocks so tall sketches and sticky films retain their layout.
  if ('IntersectionObserver' in window) {
    const targets = new Set(page.querySelectorAll('.chapter-head > *, .step > figcaption > *, .product-mode-copy, .product-player-toolbar'));
    const groups = '.product-pair, .product-tool-grid, .product-mode-cards, .product-prototypes, .product-sketches, .product-textiles';
    for (const media of page.querySelectorAll('.step > .step-media')) {
      if (media.querySelector('[data-product-scrub]')) continue;
      if (!media.querySelector(groups)) targets.add(media);
      else for (const child of media.children) {
        if (!child.matches(groups) && !child.querySelector(groups)) targets.add(child);
      }
    }
    for (const group of page.querySelectorAll(groups)) {
      [...group.children].forEach((child, index) => {
        targets.add(child);
        const column = group.classList.contains('product-tool-grid') ? (index < 2 ? index : index - 2)
          : group.classList.contains('product-prototypes') ? index % 3 : index % 2;
        child.style.setProperty('--product-reveal-delay', `${column * 120}ms`);
      });
    }
    const reveal = new IntersectionObserver(entries => {
      if (!isActive()) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('product-revealed');
        reveal.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    for (const target of targets) {
      target.classList.add('product-scroll-reveal');
      reveal.observe(target);
    }
    function revealVisible() {
      if (!isActive()) return;
      for (const target of targets) {
        const bounds = target.getBoundingClientRect();
        if (bounds.bottom < 0 || (bounds.top < innerHeight * .92 && bounds.bottom > 0)) {
          target.classList.add('product-revealed');
          reveal.unobserve(target);
        }
      }
    }
    page.addEventListener(visibility, () => requestAnimationFrame(revealVisible));
    document.addEventListener('visibilitychange', revealVisible);
    revealVisible();
  }
})();
