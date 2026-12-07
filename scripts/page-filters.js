// Browser script for the directory page. build-site.mjs inlines it into
// dist/index.html as the page's only script element. No dependencies and no data of
// its own: it reads data-tags, data-platform, data-collections and data-search
// from each [data-project] card or table row and toggles `hidden`. Without JS,
// the filter bar stays hidden and every section renders in full.
//
// URL state: ?collection=<id>&tag=<slug>&tag=<slug>&platform=<slug>&q=<text>.
// Tags and platforms match any selected value (OR); tab, tags, platforms and
// search combine with AND.
(() => {
  const bar = document.querySelector('[data-filters]');
  if (!bar) return;
  const items = [...document.querySelectorAll('[data-project]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  const tabs = [...bar.querySelectorAll('[data-tab]')];
  const tagPills = [...bar.querySelectorAll('[data-tag]')];
  const platformPills = [...bar.querySelectorAll('[data-platform-pill]')];
  const search = bar.querySelector('[data-search-input]');
  const status = bar.querySelector('[data-status]');
  const noMatch = document.querySelector('[data-no-match]');

  const words = (value) => (value || '').split(' ').filter(Boolean);
  // Same folding as build-site.mjs uses for data-search: "glor" finds "Glór".
  const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // A project in two featured collections renders twice, so count ids, not elements.
  const count = (s) => new Set(items.filter((item) => matches(item, s)).map((item) => item.dataset.project)).size;
  const total = count({ tab: 'all', tags: new Set(), platforms: new Set(), q: '' });

  // Values that match no tab or pill are dropped.
  const params = new URLSearchParams(location.search);
  const known = (pills, key) => (value) => pills.some((pill) => pill.dataset[key] === value);
  const state = {
    tab: tabs.some((tab) => tab.dataset.tab === params.get('collection')) ? params.get('collection') : 'all',
    tags: new Set(params.getAll('tag').filter(known(tagPills, 'tag'))),
    platforms: new Set(params.getAll('platform').filter(known(platformPills, 'platformPill'))),
    q: (params.get('q') || '').trim(),
  };

  function matches(item, s) {
    const collections = words(item.dataset.collections);
    if (s.tab === 'community' && collections.length) return false;
    if (s.tab !== 'all' && s.tab !== 'community' && !collections.includes(s.tab)) return false;
    if (s.tags.size && !words(item.dataset.tags).some((tag) => s.tags.has(tag))) return false;
    if (s.platforms.size && !s.platforms.has(item.dataset.platform)) return false;
    return !s.q || item.dataset.search.includes(fold(s.q));
  }

  function setButton(button, pressed, n) {
    button.setAttribute('aria-pressed', String(pressed));
    button.querySelector('[data-count]').textContent = n;
  }

  function syncQuery() {
    const next = new URLSearchParams();
    if (state.tab !== 'all') next.set('collection', state.tab);
    for (const pill of tagPills) if (state.tags.has(pill.dataset.tag)) next.append('tag', pill.dataset.tag);
    for (const pill of platformPills) if (state.platforms.has(pill.dataset.platformPill)) next.append('platform', pill.dataset.platformPill);
    if (state.q) next.set('q', state.q);
    const query = next.toString();
    try {
      history.replaceState(null, '', query ? `?${query}` : location.pathname);
    } catch {
      // Some browsers refuse history changes on file:// pages. Filtering still works.
    }
  }

  // Each count shows what selecting that button would give, keeping the other filters.
  function render() {
    for (const item of items) item.hidden = !matches(item, state);
    for (const section of sections) section.hidden = !section.querySelector('[data-project]:not([hidden])');
    for (const tab of tabs) {
      setButton(tab, tab.dataset.tab === state.tab, count({ ...state, tab: tab.dataset.tab }));
    }
    for (const pill of tagPills) {
      const tag = pill.dataset.tag;
      setButton(pill, state.tags.has(tag), count({ ...state, tags: new Set([tag]) }));
    }
    for (const pill of platformPills) {
      const platform = pill.dataset.platformPill;
      setButton(pill, state.platforms.has(platform), count({ ...state, platforms: new Set([platform]) }));
    }
    const shown = count(state);
    status.textContent = shown === total ? `${total} projects` : `Showing ${shown} of ${total} projects`;
    noMatch.hidden = shown > 0;
    syncQuery();
  }

  const toggle = (set, value) => (set.has(value) ? set.delete(value) : set.add(value));

  bar.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.tab) state.tab = button.dataset.tab;
    else if (button.dataset.tag) toggle(state.tags, button.dataset.tag);
    else if (button.dataset.platformPill) toggle(state.platforms, button.dataset.platformPill);
    else return;
    render();
  });

  search.addEventListener('input', () => {
    state.q = search.value.trim();
    render();
  });

  // Clears tags, platforms and search. The tab stays: every tab has at least one project.
  noMatch.querySelector('button').addEventListener('click', () => {
    state.tags.clear();
    state.platforms.clear();
    state.q = '';
    search.value = '';
    render();
    search.focus();
  });

  search.value = state.q;
  bar.hidden = false;
  render();
})();
