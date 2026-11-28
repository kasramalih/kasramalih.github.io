const navigation = document.querySelector('.navigation');
const menuButton = document.querySelector('.menu-toggle');
const themeButton = document.querySelector('.theme-toggle');

function setMenu(open) {
  navigation.classList.toggle('is-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.textContent = open ? 'Close' : 'Menu';
}

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuButton.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.masthead')) setMenu(false);
});
window.matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false));

function updateNavigation() {
  for (const link of navigation.querySelectorAll('a')) {
    if (link.pathname !== location.pathname) continue;
    if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', updateNavigation);
updateNavigation();

function updateThemeLabel() {
  const label = document.documentElement.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
}
updateThemeLabel();
themeButton.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  updateThemeLabel();
  try { localStorage.setItem('theme', next); } catch {}
});

document.querySelector('#about')?.addEventListener('click', (event) => {
  const button = event.target.closest('.bio-toggle');
  if (!button) return;
  const biography = document.getElementById(button.getAttribute('aria-controls'));
  biography.hidden = !biography.hidden;
  button.setAttribute('aria-expanded', String(!biography.hidden));
  button.lastElementChild.textContent = biography.hidden ? '+' : '−';
});

for (const video of document.querySelectorAll('.blog-cover-video')) {
  const toggle = video.parentElement.querySelector('.blog-preview-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let wantsPlayback = !reducedMotion.matches;
  let inView = false;

  function updatePlayback() {
    if (wantsPlayback && inView) video.play().catch(() => {});
    else video.pause();
  }

  function updateLabel() {
    const action = video.paused ? 'Play' : 'Pause';
    toggle.textContent = action;
    toggle.setAttribute('aria-label', action + ' video preview');
  }

  video.addEventListener('play', updateLabel);
  video.addEventListener('pause', updateLabel);
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    wantsPlayback = video.paused;
    updatePlayback();
  });
  reducedMotion.addEventListener('change', () => {
    wantsPlayback = !reducedMotion.matches;
    updatePlayback();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updatePlayback();
  }).observe(video);
}

function initPostContents(nav) {
  const headings = [...document.querySelectorAll('.post-body h2[id], .post-body h3[id]')];
  if (!headings.length) return;

  const list = nav.querySelector('.toc-list');
  const toggle = nav.querySelector('.toc-toggle');
  const links = new Map();
  let section;
  let sublist;

  for (const heading of headings) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + heading.id;
    link.textContent = heading.dataset.tocLabel || heading.textContent.trim();
    heading.tabIndex = -1;
    links.set(heading, link);
    item.append(link);

    if (heading.tagName === 'H2' || !section) {
      list.append(item);
      section = item;
      sublist = null;
    } else {
      if (!sublist) {
        const children = document.createElement('ol');
        children.id = 'toc-' + section.firstElementChild.hash.slice(1);
        children.hidden = true;
        const branch = document.createElement('button');
        branch.type = 'button';
        branch.className = 'toc-branch';
        branch.setAttribute('aria-label', 'Subsections of ' + section.firstElementChild.textContent);
        branch.setAttribute('aria-controls', children.id);
        branch.setAttribute('aria-expanded', 'false');
        branch.addEventListener('click', () => {
          children.hidden = !children.hidden;
          branch.setAttribute('aria-expanded', String(!children.hidden));
          markLocation();
        });
        section.append(branch, children);
        sublist = children;
      }
      sublist.append(item);
    }
  }

  function closeMenu() {
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') === 'false'));
  });
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closeMenu();
    document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      toggle.focus();
    }
  });
  nav.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) closeMenu();
  });
  window.matchMedia('(max-width: 1080px)').addEventListener('change', closeMenu);

  let current;
  function markLocation() {
    const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 2;
    let active;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top > top) break;
      active = links.get(heading);
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      active = links.get(headings[headings.length - 1]);
    }
    const collapsed = active?.closest('ol[hidden]');
    if (collapsed) active = collapsed.parentElement.firstElementChild;
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
  }

  let frame;
  function scheduleUpdate() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      markLocation();
    });
  }
  nav.hidden = false;
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  markLocation();
}

const postContents = document.querySelector('.post-toc');
if (postContents) initPostContents(postContents);
