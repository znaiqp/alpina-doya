(() => {
'use strict';

const {
  cloudPositions, figmaTracks, groupOutlines, groupWords, logoPaths, mandalWords, motifPaths,
} = window.doyaBrandMotionData;

const duration = 12200;
const svgNamespace = 'http://www.w3.org/2000/svg';
const silver = '#e7f4f8';
const midnight = '#425964';
const heritage = '#20222f';
const vision = '#7ea2a3';
const journey = '#1185c9';
const ease = 'ease-in-out';

function svg(parent, name, attributes = {}, content) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (content) element.textContent = content;
  parent.append(element);
  return element;
}

function text(parent, value, x, y, size, attributes = {}) {
  const label = svg(parent, 'text', {
    x, y, 'font-size': size, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...attributes,
  });
  const lines = value.split('\n');
  lines.forEach((line, index) => svg(label, 'tspan', {
    x, y: y + (index - (lines.length - 1) / 2) * size * 1.08,
  }, line));
  return label;
}

function track(animations, element, property, steps) {
  const animation = new Animation(new KeyframeEffect(element, steps.map(([offset, value, curve]) => ({
    offset, [property]: value, easing: curve ?? 'linear',
  })), { duration, fill: 'both' }), document.timeline);
  animations.push(animation);
}

function figmaTrack(animations, element, tracks) {
  for (const [property, frames] of Object.entries(tracks)) {
    track(animations, element, property, frames.map(([pct, ...rest]) => [pct / 100, ...rest]));
  }
}

function keyframes(animations, element, property, steps) {
  const allSteps = [...steps];
  if (allSteps[0][0] > 0) allSteps.unshift([0, allSteps[0][1]]);
  if (allSteps.at(-1)[0] < duration) allSteps.push([duration, allSteps.at(-1)[1]]);
  track(animations, element, property, allSteps.map(([ms, ...rest]) => [ms / duration, ...rest]));
}

function playback(region, { initial, cues = [], render }, watchViewport, reduceMotion) {
  const stage = region.querySelector('[data-motion-stage]');
  const controls = region.querySelector('[data-motion-controls]');
  const play = controls.querySelector('[data-motion-play]');
  const buttons = [...controls.querySelectorAll('[data-motion-step]')];
  let previous;
  let request;
  let time = initial;
  let visible = false;
  let playing = false;
  let autoplay = true;
  let resume = false;
  let selected = -1;
  let rangeStart = 0;
  let rangeEnd = duration;

  function show() {
    render(time);
    const index = cues.findLastIndex(cue => time >= cue.start);
    if (index === selected) return;
    selected = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  function tick(now) {
    request = undefined;
    time = Math.min(rangeEnd, time + (now - (previous ?? now)));
    previous = now;
    show();
    if (time === rangeEnd) {
      playing = false;
      resume = false;
    }
    sync();
  }

  function sync() {
    if (visible && playing) {
      request ??= requestAnimationFrame(tick);
    } else {
      if (request !== undefined) cancelAnimationFrame(request);
      request = undefined;
      previous = undefined;
    }
    const action = playing ? 'Pause' : time === rangeEnd ? 'Replay' : 'Play';
    if (play.textContent !== action) play.textContent = action;
    play.setAttribute('aria-label', `${action} ${play.dataset.motionLabel}`);
  }

  function toggle() {
    autoplay = false;
    if (playing) {
      playing = false;
    } else {
      if (!resume) time = rangeStart;
      resume = true;
      playing = true;
      show();
    }
    sync();
  }

  play.addEventListener('click', toggle);
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    const cue = cues[index];
    autoplay = false;
    rangeStart = cue.end === undefined ? 0 : cue.start;
    rangeEnd = cue.end ?? duration;
    playing = cue.end !== undefined && !reduceMotion.matches;
    resume = playing;
    time = playing ? rangeStart : cue.still;
    show();
    sync();
  }));

  controls.hidden = false;
  stage.querySelectorAll('[data-motion-fallback]').forEach(fallback => { fallback.hidden = true; });
  stage.querySelector('svg').removeAttribute('hidden');
  show();
  watchViewport(stage, inView => {
    visible = inView;
    if (visible && autoplay) {
      autoplay = false;
      if (!reduceMotion.matches) {
        time = 0;
        playing = true;
        resume = true;
        show();
      }
    }
    sync();
  }, 0.24);
  reduceMotion.addEventListener('change', () => {
    if (!reduceMotion.matches || !playing) return;
    playing = false;
    resume = false;
    time = cues[selected]?.still ?? initial;
    show();
    sync();
  });
}

function researchScene(region, watchViewport, reduceMotion) {
  const art = region.querySelector('[data-research-art]');
  const table = region.querySelector('[data-research-table]');
  const animations = [];
  const camera = svg(art, 'g', { class: 'brand-motion-camera', 'data-research-camera': '' });
  svg(camera, 'rect', { width: 1440, height: 810, fill: 'none' });
  figmaTrack(animations, camera, figmaTracks.research);

  const grid = svg(camera, 'g');
  const left = 348.7;
  const top = 84;
  const cellSize = 77.2;
  const cellPalette = [
    '.........',
    '.s..v..v.',
    '.........',
    '...vvv...',
    '.v.vmv.v.',
    '...vvv...',
    '.........',
    '.v..m..v.',
    '.........',
  ];
  const cellColors = { '.': heritage, m: midnight, s: silver, v: vision };
  for (const [row, cells] of cellPalette.entries()) {
    for (const [column, swatch] of [...cells].entries()) {
      svg(grid, 'rect', {
        x: left + column * cellSize, y: top + row * cellSize,
        width: cellSize, height: cellSize, fill: cellColors[swatch], 'fill-opacity': swatch === '.' ? 0.52 : 1,
        stroke: silver, 'stroke-width': 0.7, 'stroke-opacity': 0.42,
      });
    }
  }
  keyframes(animations, grid, 'opacity', [[1660, 0, ease], [3230, 1], [4880, 1, ease], [5440, 0]]);
  const focus = svg(camera, 'g', { 'data-research-focus': '' });
  svg(focus, 'rect', {
    x: 348.7, y: 84, width: 232.4, height: 232.4, fill: 'none', stroke: journey, 'stroke-width': 2.2,
    style: `filter: drop-shadow(0 0 10px ${journey})`,
  });
  svg(focus, 'rect', {
    x: 426.7, y: 161.2, width: 76.7, height: 77.7, fill: journey, 'fill-opacity': 0.12, stroke: journey,
  });
  keyframes(animations, focus, 'opacity', [[3780, 0, 'ease-out'], [4210, 1], [4640, 1, ease], [5320, 0]]);

  const settled = svg(camera, 'g', { 'data-research-words': '' });
  const flying = svg(camera, 'g', { 'aria-hidden': 'true', 'data-flying-words': '' });
  const flights = [];
  for (const [index, [word, x, y, opacity]] of mandalWords.entries()) {
    const swatch = cellPalette[Math.floor((y - top) / cellSize)]?.[Math.floor((x - left) / cellSize)];
    const textColor = swatch === 's' || swatch === 'v' ? heritage : silver;
    text(settled, word, x, y, 8.25, { fill: textColor, opacity: Math.max(0.84, opacity / 100) });

    const label = text(flying, word, x, y, 10, { fill: silver, class: 'brand-motion-camera' });
    const [cloudX, cloudY] = cloudPositions[index];
    const dx = cloudX - x;
    const dy = cloudY - y;
    const appear = 130 + (index % 19) * 61;
    const still = `${dx}px ${dy}px`;
    keyframes(flights, label, 'translate', [
      [appear, `${dx}px ${dy + 47}px`, 'ease-out'], [appear + 560, still],
      [1840 + (index % 13) * 29, still, ease], [2940 + (index % 17) * 43, '0px 0px'],
    ]);
    keyframes(flights, label, 'scale', [[2020, '1.69', ease], [3180 + (index % 5) * 60, '1']]);
    keyframes(flights, label, 'opacity', [
      [appear, 0, 'ease-out'], [appear + 460, 0.57 + (index % 4) * 0.14],
      [3170 + (index % 9) * 45, 0.9, ease], [3760, 0],
    ]);
  }
  keyframes(animations, settled, 'opacity', [[3040, 0, ease], [3800, 1], [4870, 1, ease], [5440, 0]]);
  const brand = svg(camera, 'path', { d: logoPaths.wordmark, fill: silver, transform: 'translate(510 393.6) scale(1.04228)' });
  keyframes(animations, brand, 'opacity', [[0, 0, 'ease-out'], [340, 1], [1720, 1, ease], [2930, 0]]);
  const title = text(art, 'Mandal-Art', 86, 60, 24, { fill: silver, 'text-anchor': 'start', class: 'brand-research-art-heading' });
  keyframes(animations, title, 'opacity', [[4110, 1, ease], [4510, 0]]);

  const clusters = svg(art, 'g', { 'data-research-groups': '' });
  for (const [x, y, d] of groupOutlines) {
    svg(clusters, 'path', { d, transform: `translate(${x} ${y})`, fill: heritage, 'fill-opacity': 0.55, stroke: vision, 'stroke-width': 0.75 });
  }
  text(clusters, 'Keyword Grouping', 86, 60, 24, { fill: silver, 'text-anchor': 'start', class: 'brand-research-art-heading' });
  const movingKeywords = svg(art, 'g', { 'aria-hidden': 'true', 'data-joining-keywords': '' });
  const headings = new Map([...table.querySelectorAll('th span')].map(span => [span.textContent, span]));
  const handoffs = [];
  groupWords.forEach(([word, x, y, opacity], index) => {
    const primary = index < headings.size;
    const label = text(clusters, word, x, y, primary ? 21 : 14, {
      fill: silver, opacity: Math.max(0.84, opacity / 100), 'font-weight': primary ? 600 : 500,
    });
    if (!primary) return;
    const start = 7450 + index * 61;
    const end = 8840 + index * 72;
    const heading = headings.get(word);
    const movingLabel = text(movingKeywords, word, 0, 0, 21, { fill: silver, 'font-weight': 600, 'data-keyword': word });
    keyframes(animations, movingLabel, 'opacity', [[start - 20, 0], [start + 20, 1], [end, 1, ease], [end + 260, 0]]);
    keyframes(animations, label, 'opacity', [[start, 1], [start + 30, 0]]);
    keyframes(animations, heading, 'opacity', [[end, 0, ease], [end + 240, 1]]);
    handoffs.push({ x, y, heading, movingLabel, start, end });
  });
  keyframes(animations, clusters, 'opacity', [[4900, 0, ease], [5540, 1], [7550, 1, ease], [8740, 0]]);
  keyframes(animations, table, 'opacity', [[7750, 0, ease], [8770, 1]]);

  // The destination is the actual HTML heading. Recalculate when the table reflows.
  let landing;
  let showFlights;
  let tableVisible;
  function measureLandings() {
    const matrix = art.getScreenCTM();
    if (!matrix || !matrix.a) return;
    const fromScreen = matrix.inverse();
    landing = handoffs.map(({ heading }) => {
      const bounds = heading.getBoundingClientRect();
      const center = new DOMPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2).matrixTransform(fromScreen);
      return { x: center.x, y: center.y, scale: parseFloat(getComputedStyle(heading).fontSize) / (21 * matrix.a) };
    });
  }

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => { landing = undefined; });
    observer.observe(art);
    observer.observe(table.querySelector('table'));
  }
  window.addEventListener('resize', () => { landing = undefined; }, { passive: true });

  playback(region, {
    initial: 3770,
    cues: [{ start: 0, still: 3770 }, { start: 5100, still: 6550 }, { start: 8350, still: 11000 }],
    render(time) {
      animations.forEach(animation => { animation.currentTime = time; });
      const inFlight = time < 3770;
      if (showFlights !== inFlight) {
        showFlights = inFlight;
        flying.style.visibility = inFlight ? 'visible' : 'hidden';
      }
      if (inFlight) flights.forEach(animation => { animation.currentTime = time; });

      const showTable = time >= 8430;
      if (tableVisible !== showTable) {
        tableVisible = showTable;
        table.setAttribute('aria-hidden', String(!showTable));
        art.setAttribute('aria-hidden', String(showTable));
      }
      if (time < 7410 || time > 9550) return;
      if (!landing) measureLandings();
      if (!landing) return;
      handoffs.forEach(({ x, y, movingLabel, start, end }, index) => {
        const target = landing[index];
        const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
        const blend = progress * progress * (3 - 2 * progress);
        movingLabel.setAttribute('transform', `translate(${x + (target.x - x) * blend} ${y + (target.y - y) * blend}) scale(${1 + (target.scale - 1) * blend})`);
      });
    },
  }, watchViewport, reduceMotion);
}

function logoScene(region, watchViewport, reduceMotion) {
  const art = region.querySelector('[data-logo-art]');
  const animations = [];
  const legacy = svg(art, 'g');
  figmaTrack(animations, legacy, figmaTracks.wordmarkGroup);
  const ratio = 410 / 402.960571;
  const full = svg(legacy, 'path', { d: logoPaths.withoutA, fill: silver, transform: `translate(112.5 208) scale(${ratio})` });
  const letter = svg(legacy, 'g', { class: 'brand-motion-camera', 'data-original-a': '' });
  svg(letter, 'path', { d: logoPaths.originalA, fill: silver, transform: `translate(${112.5 + ratio * 355.16168} 208) scale(${ratio})` });
  figmaTrack(animations, full, figmaTracks.fullWordmark);
  figmaTrack(animations, letter, figmaTracks.originalA);

  const grid = svg(art, 'g', { 'data-logo-grid': '' });
  figmaTrack(animations, grid, figmaTracks.grid);
  for (const vertical of [true, false]) {
    const length = vertical ? 10 : 7;
    for (let i = -length; i <= length; i++) {
      const thickness = i === 0 ? 1.35 : 0.75;
      const line = svg(grid, 'rect', {
        x: vertical ? 317.5 + i * 30 : 0, y: vertical ? 0 : 219 + i * 30,
        width: vertical ? thickness : 635, height: vertical ? 438 : thickness,
        fill: i === 0 ? '#5984aa' : '#42617e', opacity: i === 0 ? 0.75 : 0.36, class: 'brand-motion-camera',
      });
      const distance = Math.abs(i);
      keyframes(animations, line, 'scale', [
        [2690 + distance * (vertical ? 62 : 77), vertical ? '1 0.001' : '0.001 1', ease],
        [3700 + distance * (vertical ? 43 : 51), '1'],
      ]);
    }
  }

  const width = 364;
  const scale = width / 22.934042;
  const height = 10.468946 * scale;
  const left = (635 - width) / 2;
  const top = (438 - height) / 2;
  const guides = [[left, top, 1, height], [left + width, top, 1, height], [66, top, 503, 1], [66, top + height, 503, 1]];
  guides.forEach(([x, y, w, h], index) => {
    const line = svg(art, 'rect', { x, y, width: w, height: h, fill: '#7baed8' });
    keyframes(animations, line, 'opacity', [[3650 + index * 72, 0, 'ease-out'], [4240 + index * 72, 0.55]]);
  });
  const transform = `translate(${left} ${top}) scale(${scale})`;
  const outline = svg(art, 'path', {
    d: logoPaths.doyaA, transform, fill: 'none', stroke: '#9ac7ed', 'stroke-width': 1.35 / scale,
    'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': '1 1',
  });
  keyframes(animations, outline, 'strokeDashoffset', [[4240, '1', ease], [5720, '0']]);
  const solid = svg(art, 'path', {
    d: logoPaths.doyaA, transform, fill: '#2a4764', stroke: '#9ac7ed', 'stroke-width': 1.35 / scale, 'data-doya-a': '',
  });
  keyframes(animations, solid, 'opacity', [[5520, 0, ease], [6330, 1]]);
  const anchors = [[0, 0.998], [0.288, 0.001], [0.712, 0], [0.999, 0.999], [0.809, 0.998], [0.56, 0.11], [0.326, 0.11], [0.073, 1]];
  anchors.forEach(([x, y], index) => {
    const point = svg(art, 'rect', { x: left + x * width - 2, y: top + y * height - 2, width: 4, height: 4, fill: '#e2f2ff' });
    keyframes(animations, point, 'opacity', [[4700 + index * 95, 0, 'ease-out'], [5200 + index * 95, 1], [7360, 1, ease], [8070, 0]]);
  });

  playback(region, {
    initial: 8100,
    render(time) { animations.forEach(animation => { animation.currentTime = time; }); },
  }, watchViewport, reduceMotion);
}

function motifScene(region, watchViewport, reduceMotion) {
  const art = region.querySelector('[data-motif-art]');
  const animations = [];
  const media = matchMedia('(max-width: 760px)');
  const updateView = () => art.setAttribute('viewBox', media.matches ? '325 0 790 390' : '0 0 1440 390');
  updateView();
  media.addEventListener('change', updateView);

  const defs = svg(art, 'defs');
  const wordmarkWidth = 402.960571;
  const wordmarkHeight = 21.884;
  const wordmarkScale = 600 / wordmarkWidth;
  const stageCenter = [720, 173];
  // Crop the final A's diagonal, the shoulder of the P, and the top of the first A.
  const lettering = [
    { crop: [381, 0, 22, 22], zoom: 11, target: [.63, .49] },
    { crop: [276, 0, 17, 13], zoom: 14, target: [.82, .33] },
    { crop: [174, 0, 36, 13], zoom: 9, target: [.51, .08] },
  ];
  const startTimes = [0, 4000, 8000];
  const transform = (x, y, scale) => `translate(${x}px, ${y}px) scale(${scale})`;
  motifPaths.forEach(([name, [w, h, d]], index) => {
    const start = startTimes[index];
    const last = index === motifPaths.length - 1;
    const { crop: [x, y, width, height], zoom, target: [targetX, targetY] } = lettering[index];
    const motifScale = 405 / w;
    const motifLeft = stageCenter[0] - w * motifScale / 2;
    const motifTop = stageCenter[1] - h * motifScale / 2;
    const anchorX = motifLeft + w * motifScale * targetX;
    const anchorY = motifTop + h * motifScale * targetY;

    const highlightId = `brand-wordmark-crop-${index}`;
    const crop = svg(defs, 'clipPath', { id: highlightId });
    svg(crop, 'rect', { x, y, width, height });
    const camera = svg(art, 'g', { 'data-motif-camera': name });
    const wordmark = svg(camera, 'path', { d: logoPaths.wordmark, fill: midnight, 'data-motif-wordmark': '' });
    const selectedStroke = svg(camera, 'path', {
      d: logoPaths.wordmark, fill: journey, 'clip-path': `url(#${highlightId})`,
    });
    const original = transform(stageCenter[0] - wordmarkWidth * wordmarkScale / 2, stageCenter[1] - wordmarkHeight * wordmarkScale / 2, wordmarkScale);
    const closeUp = transform(anchorX - (x + width / 2) * zoom, anchorY - (y + height / 2) * zoom, zoom);
    keyframes(animations, camera, 'opacity', [
      [start, index === 0 ? 1 : 0, 'ease-out'], [start + 140, 1],
      [start + 1600, 1, ease], [start + 2210, 0],
    ]);
    keyframes(animations, camera, 'transform', [[start + 430, original, 'cubic-bezier(.24,.18,.31,1)'], [start + 1580, closeUp]]);
    keyframes(animations, wordmark, 'opacity', [[start + 520, 1, ease], [start + 1490, 0]]);
    keyframes(animations, selectedStroke, 'opacity', [[start + 200, 0, 'ease-out'], [start + 510, 1]]);
    keyframes(animations, selectedStroke, 'fill', [[start + 1160, journey], [start + 1640, midnight]]);

    const revealId = `brand-motif-reveal-${index}`;
    const reveal = svg(defs, 'clipPath', { id: revealId });
    const aperture = svg(reveal, 'rect', { width: 405, height: 390 });
    keyframes(animations, aperture, 'transform', [
      [start + 1510, `translateX(${anchorX}px) scaleX(0.0025)`, ease],
      [start + 2510, `translateX(${motifLeft}px) scaleX(1)`],
    ]);
    const fill = svg(art, 'g', { 'clip-path': `url(#${revealId})`, 'data-motif-fill': name });
    svg(fill, 'path', { d, fill: midnight, transform: `translate(${motifLeft} ${motifTop}) scale(${motifScale})` });
    keyframes(animations, fill, 'opacity', [
      [start + 1510, 0, ease], [start + 2090, 1], [start + 3790, 1, ease], [start + 3980, last ? 1 : 0],
    ]);
  });

  playback(region, {
    initial: 3000,
    cues: startTimes.map(start => ({ start, still: start + 3000, end: start + 3260 })),
    render(time) { animations.forEach(animation => { animation.currentTime = time; }); },
  }, watchViewport, reduceMotion);
}

function setupBrandMotion(page, watchViewport, reduceMotion) {
  for (const [selector, setup] of [
    ['[data-research-motion]', researchScene],
    ['[data-logo-motion]', logoScene],
    ['[data-motif-motion]', motifScene],
  ]) {
    const region = page.querySelector(selector);
    if (region) setup(region, watchViewport, reduceMotion);
  }
}

window.setupDoyaBrandMotion = setupBrandMotion;
})();
