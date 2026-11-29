(() => {
  const hero = document.querySelector('.editorial-hero');
  const toggle = hero.querySelector('#hero-motion-toggle');
  const figures = [...hero.querySelectorAll('.editorial-diagram figure')];
  const boards = figures.map(figure => figure.querySelector('svg'));
  const stills = boards.map(board => board.querySelector('use'));
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const stages = [[2.5, 3.72], [4.5, 5.78], [6.5, 7.57], [8.5, 9.2]];
  const duration = 12000;
  const ns = 'http://www.w3.org/2000/svg';
  if (!hero.animate || !boards[0].setCurrentTime) return;

  let clock;
  let effects = [];
  let artRequest;
  let movingArt = false;

  function state(name, label) {
    hero.dataset.motion = name;
    toggle.textContent = label;
  }
  function hold(name = 'finished') {
    if (clock) {
      clock.onfinish = null;
      clock.cancel();
      clock = null;
    }
    for (const effect of effects) effect.cancel();
    effects = [];
    if (movingArt) {
      boards.forEach((board, i) => {
        board.pauseAnimations();
        board.replaceChildren(stills[i]);
      });
      movingArt = false;
    }
    state(name, name === 'finished' ? 'Replay animation' : 'Play animation');
  }

  function appear(element, from, to, lift = 0) {
    const hidden = {opacity:0}, shown = {opacity:1};
    if (lift) {
      hidden.transform = 'translateY(' + lift + 'em)';
      shown.transform = 'none';
    }
    const effect = element.animate([
      {...hidden, offset:0},
      {...hidden, offset:from / 12, easing:'cubic-bezier(.3,0,.2,1)'},
      {...shown, offset:to / 12},
      {...shown, offset:1}
    ], {duration, fill:'both'});
    effects.push(effect);
  }

  function drawAttribute(shape, attribute, initial, final, from, to) {
    shape.setAttribute(attribute, initial);
    const animation = document.createElementNS(ns, 'animate');
    animation.setAttribute('attributeName', attribute);
    animation.setAttribute('from', initial);
    animation.setAttribute('to', final);
    animation.setAttribute('begin', from + 's');
    animation.setAttribute('dur', (to - from) + 's');
    animation.setAttribute('calcMode', 'spline');
    animation.setAttribute('keyTimes', '0;1');
    animation.setAttribute('keySplines', '.35 0 .2 1');
    animation.setAttribute('fill', 'freeze');
    shape.append(animation);
  }
  function prepareScene(group, [from, to]) {
    for (const shape of group.querySelectorAll('path,circle,text')) {
      const begin = from + (to - from) * Number(shape.dataset.delay || 0);
      const end = begin + (to - begin) / Number(shape.dataset.fast || 1);
      if (shape.localName === 'text') {
        drawAttribute(shape, 'opacity', 0, shape.getAttribute('opacity') || 1, begin, end);
      } else {
        if (shape.hasAttribute('stroke-dasharray')) {
          drawAttribute(shape, 'stroke-opacity', 0, 1, begin, end);
        } else {
          shape.setAttribute('pathLength', '1');
          shape.setAttribute('stroke-dasharray', '1 1');
          drawAttribute(shape, 'stroke-dashoffset', 1, 0, begin, end);
        }
        if (shape.hasAttribute('fill')) {
          drawAttribute(shape, 'fill-opacity', 0, shape.getAttribute('fill-opacity') || 1, begin, end);
        }
      }
    }
    return group;
  }
  function loadArt() {
    if (!artRequest) {
      const plate = new URL(stills[0].getAttribute('href'), document.baseURI);
      const url = new URL('wing-motion.svg', plate);
      artRequest = fetch(url).then(async response => {
        if (!response.ok) throw new Error('Artwork unavailable');
        const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        return stills.map((use, i) => {
          const id = use.getAttribute('href').split('#')[1];
          return prepareScene(document.importNode(doc.getElementById(id), true), stages[i]);
        });
      }).catch(() => { artRequest = null; return null; });
    }
    return artRequest;
  }
  function syncArt() {
    if (!movingArt) return;
    const seconds = (clock.currentTime || 0) / 1000;
    for (const board of boards) {
      board.pauseAnimations();
      board.setCurrentTime(seconds);
      if (hero.dataset.motion === 'playing') board.unpauseAnimations();
    }
  }
  function start() {
    appear(hero.querySelector('.editorial-kicker'), .2, .97, .35);
    appear(hero.querySelector('.editorial-masthead'), .25, 1.85, .28);
    appear(hero.querySelector('.editorial-title'), .9, 2.9, .12);
    appear(hero.querySelector('.authors'), 1.7, 3.7);
    appear(hero.querySelector('.affiliations'), 1.95, 3.9);
    appear(hero.querySelector('.author-notes'), 2.15, 4);
    figures.forEach((figure, i) => {
      const from = stages[i][0];
      appear(boards[i], from, from + .18);
      appear(figure.querySelector('figcaption'), from + .14, from + .64);
    });
    clock = hero.animate([{}, {}], {duration});
    clock.onfinish = () => hold();
    state('playing', 'Pause animation');
    const currentClock = clock;
    loadArt().then(scenes => {
      if (!scenes || clock !== currentClock) return;
      boards.forEach((board, i) => {
        board.pauseAnimations();
        board.replaceChildren(scenes[i].cloneNode(true));
      });
      movingArt = true;
      syncArt();
    });
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    if (!clock) { start(); return; }
    if (hero.dataset.motion === 'playing') {
      clock.pause();
      for (const effect of effects) effect.pause();
      state('paused', 'Play animation');
    } else {
      clock.play();
      for (const effect of effects) effect.play();
      state('playing', 'Pause animation');
    }
    syncArt();
  });
  preference.addEventListener('change', event => {
    if (event.matches) hold('still');
    else if (hero.dataset.motion === 'still') start();
  });
  if (preference.matches) hold('still');
  else start();
})();
