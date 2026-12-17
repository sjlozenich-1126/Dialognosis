import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ADMIN_EMAIL, db } from './firebase';
import { OperationType, handleFirestoreError } from './firestoreErrors';
import {
  CATEGORIES,
  CategoryId,
  CommentItem,
  EssayPost,
  GENERATED_PLATES,
  MediaPlate,
  PostStatus,
  THINKERS,
  addDays,
  createSeedState,
  getCategory,
  getThinker,
  iso,
} from './data';
import {
  addCloudComment,
  authState,
  cloudMedia,
  cloudPosts,
  deleteCloudMedia,
  deleteCloudPost,
  getAllMediaPlates,
  getMergedPosts,
  loadPostComments,
  refreshCloudContent,
  resolveImageSrc,
  saveCloudPost,
  signInWithGoogleAdmin,
  signOutAccount,
  subscribeAuth,
  syncStarterEssaysToCloud,
  toggleMediaFeatured,
  togglePostFeatured,
  togglePostPublished,
  uploadEditorialImage,
} from './store';

(function () {
  'use strict';

  const root = document.documentElement;
  const main = document.getElementById('view') as HTMLElement;
  const RM = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : ({ matches: false } as MediaQueryList);
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ================= DOM helpers (zero innerHTML) ================= */
  function $(s: string, r?: Element | Document | null): HTMLElement | null {
    return (r || document).querySelector(s) as HTMLElement | null;
  }
  function $$(s: string, r?: Element | Document | null): HTMLElement[] {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function clear(node: Node | null) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }
  type ChildInput = Node | string | number | boolean | null | undefined | ChildInput[];
  function append(parent: Node, items: ChildInput) {
    if (items == null || items === false || items === true) return;
    if (Array.isArray(items)) items.forEach((it) => append(parent, it));
    else if (items instanceof Node) parent.appendChild(items);
    else parent.appendChild(document.createTextNode(String(items)));
  }
  function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs?: Record<string, unknown> | null,
    children?: ChildInput
  ): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'cls' || k === 'className') node.className = String(v);
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'value') (node as unknown as HTMLInputElement).value = String(v);
        else if (k === 'checked') (node as unknown as HTMLInputElement).checked = Boolean(v);
        else if (k === 'style' && typeof v === 'object') {
          const st = v as Record<string, string>;
          Object.keys(st).forEach((sk) => {
            (node.style as unknown as Record<string, string>)[sk] = st[sk];
          });
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
        } else if (v === true) node.setAttribute(k, '');
        else node.setAttribute(k, String(v));
      });
    }
    if (children != null) append(node, children);
    return node;
  }
  function svgEl(
    tag: string,
    attrs?: Record<string, unknown> | null,
    children?: ChildInput
  ): SVGElement {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (attrs[k] != null) node.setAttribute(k, String(attrs[k]));
      });
    }
    if (children != null) append(node, children);
    return node;
  }
  function arrowSvg() {
    return svgEl('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [
      svgEl('path', { d: 'M2 8h11M9 4l4 4-4 4' }),
    ]);
  }
  function checkSvg() {
    return svgEl('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, [
      svgEl('path', { d: 'M4 10.5l4 4 8-9' }),
    ]);
  }
  function brandWordmark(extraCls?: string) {
    return el('span', { cls: 'brand-mark' + (extraCls ? ' ' + extraCls : ''), 'aria-label': 'Dialognosis' }, [
      'Dialog',
      el('span', { cls: 'brand-dot', 'aria-hidden': 'true', text: '•' }),
      el('em', { text: 'nosis' }),
    ]);
  }

  function photoImg(rawSrc: string, alt: string, immediate = true): HTMLElement {
    const src = resolveImageSrc(rawSrc);
    const img = el('img', {
      cls: immediate ? '' : 'rv-img',
      src,
      alt: alt || 'Psychoanalytic editorial photograph',
      referrerPolicy: 'no-referrer',
    }) as HTMLImageElement;
    img.addEventListener('error', () => {
      const parent = img.parentElement;
      if (parent) {
        clear(parent);
        parent.appendChild(
          el('div', { cls: 'img-fallback' }, [
            el('span', { text: alt || 'Archival Plate Unavailable' }),
          ])
        );
      }
    });
    return img;
  }

  /* ================= utilities & formatting ================= */
  function clamp(v: number, a: number, b: number) {
    return Math.max(a, Math.min(b, v));
  }
  function pad(n: number | string, w = 2) {
    let s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function midnight(d: Date) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  const TODAY = midnight(new Date());
  function parseIso(s: string) {
    const p = s.split('-');
    if (p.length !== 3) return TODAY;
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function fd(d: Date | string) {
    const dt = typeof d === 'string' ? parseIso(d) : d;
    let s = WD[dt.getDay()] + ' ' + dt.getDate() + ' ' + MO[dt.getMonth()];
    if (dt.getFullYear() !== TODAY.getFullYear()) s += ' ' + dt.getFullYear();
    return s;
  }
  const FMT: Record<string, (n: number) => string> = {
    int: (n) => String(Math.round(n)),
    dec1: (n) => n.toFixed(1) + '×',
  };

  function bezier(x1: number, y1: number, x2: number, y2: number) {
    const cx = 3 * x1,
      bx = 3 * (x2 - x1) - cx,
      ax = 1 - cx - bx;
    const cy = 3 * y1,
      by = 3 * (y2 - y1) - cy,
      ay = 1 - cy - by;
    const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
    const sy = (t: number) => ((ay * t + by) * t + cy) * t;
    const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
    return (x: number) => {
      let t = x;
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-5) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(clamp(t, 0, 1));
    };
  }
  const EASE = bezier(0.25, 0.1, 0.25, 1);
  function anim(ms: number, step: (p: number) => void, done?: () => void) {
    if (RM.matches) {
      step(1);
      if (done) done();
      return { stop: () => {} };
    }
    const t0 = performance.now();
    let stopped = false;
    function f(now: number) {
      if (stopped) return;
      const p = clamp((now - t0) / ms, 0, 1);
      step(EASE(p));
      if (p < 1) requestAnimationFrame(f);
      else if (done) done();
    }
    requestAnimationFrame(f);
    return {
      stop: () => {
        stopped = true;
      },
    };
  }

  /* ================= state ================= */
  const KEY = 'cogcoh.v4';
  type SeedState = ReturnType<typeof createSeedState>;
  let S: SeedState | null = null;
  try {
    S = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    S = null;
  }
  if (!S || S.v !== 4 || !Array.isArray(S.posts)) S = createSeedState(TODAY);
  if (!S.ui.savedTab) S.ui.savedTab = 'saved';
  const state: SeedState = S;

  function saveLocal() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* quota */
    }
  }
  saveLocal();

  function activePosts(): EssayPost[] {
    return getMergedPosts(state.posts);
  }
  function postById(id: string): EssayPost | null {
    const all = activePosts();
    return all.find((p) => p.id === id) || null;
  }

  /* ================= neutral field (#ECECEC) & dark slate ink (#222A36) ================= */
  root.style.setProperty('--field', '#ECECEC');

  let ticking = false;
  function onScroll() {
    ticking = false;
    const vh = window.innerHeight;
    if (!RM.matches) {
      $$('.parallax').forEach((node) => {
        const parent = node.parentNode as HTMLElement | null;
        if (!parent) return;
        const pr = parent.getBoundingClientRect();
        const off = (pr.top + pr.height / 2 - vh / 2) * -0.22;
        node.style.transform = `translate3d(0,${off.toFixed(1)}px,0)`;
      });
    }
  }
  window.addEventListener(
    'scroll',
    () => {
      document.body.classList.toggle('scrolled', window.scrollY > 8);
      document.body.classList.toggle('past80', window.scrollY > 80);
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );
  window.addEventListener('resize', onScroll);

  /* ================= reveal engine (clip wipe) ================= */
  let booted = false;
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (ents) => {
            ents.forEach((en) => {
              if (en.isIntersecting) {
                io!.unobserve(en.target);
                reveal(en.target as HTMLElement);
              }
            });
          },
          { rootMargin: '0px 0px -4% 0px', threshold: 0 }
        )
      : null;

  function settle(node: HTMLElement) {
    node.classList.remove('rv', 'rv-img', 'in');
    node.classList.add('rvd');
    node.style.removeProperty('--i');
  }
  function reveal(node: HTMLElement) {
    if (!node.classList.contains('rv') && !node.classList.contains('rv-img')) return;
    node.classList.add('in');
    const i = parseFloat(node.style.getPropertyValue('--i')) || 0;
    setTimeout(() => settle(node), 800 + i * 65 + 120);
  }
  function arm(scope: HTMLElement) {
    const els = $$('.rv, .rv-img', scope);
    if (RM.matches || !io) {
      els.forEach(settle);
      return;
    }
    els.forEach((node) => io.observe(node));
  }
  function sweepHidden() {
    const vh = window.innerHeight;
    $$('.rv:not(.in), .rv-img:not(.in)').forEach((node) => {
      if (node.getBoundingClientRect().top < vh) reveal(node);
    });
  }
  let sweepTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(sweepTimer);
      sweepTimer = setTimeout(sweepHidden, 150);
    },
    { passive: true }
  );

  /* ================= number + bar tweens ================= */
  const lastVals: Record<string, number> = {};
  function tnNode(k: string, v: number, f: string) {
    const from = Object.prototype.hasOwnProperty.call(lastVals, k) ? lastVals[k] : v;
    return el('span', { cls: 'tn', 'data-k': k, 'data-to': v, 'data-f': f, text: FMT[f](from) });
  }
  function bwNode(k: string, v: number) {
    const from = Object.prototype.hasOwnProperty.call(lastVals, k) ? lastVals[k] : v;
    return el('i', { cls: 'bw', 'data-k': k, 'data-to': v, style: { width: clamp(from, 0, 100) + '%' } });
  }
  function runTweens(scope: HTMLElement) {
    $$('.tn', scope).forEach((node) => {
      const k = node.getAttribute('data-k') || '';
      const to = parseFloat(node.getAttribute('data-to') || '0');
      const f = FMT[node.getAttribute('data-f') || 'int'];
      const from = Object.prototype.hasOwnProperty.call(lastVals, k) ? lastVals[k] : to;
      lastVals[k] = to;
      if (from === to) {
        node.textContent = f(to);
        return;
      }
      anim(380, (p) => {
        node.textContent = f(from + (to - from) * p);
      });
    });
    $$('.bw', scope).forEach((node) => {
      const k = node.getAttribute('data-k') || '';
      const to = clamp(parseFloat(node.getAttribute('data-to') || '0'), 0, 100);
      lastVals[k] = to;
      void node.offsetWidth;
      node.style.width = to + '%';
    });
  }
  function setNodes(target: string | HTMLElement, nodes: ChildInput) {
    const node = typeof target === 'string' ? document.getElementById(target) : target;
    if (!node) return;
    clear(node);
    append(node, nodes);
    runTweens(node);
  }

  /* ================= toast ================= */
  let toastT: ReturnType<typeof setTimeout> | undefined;
  function toast(msg: string) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 3400);
  }

  /* ================= custom select menu ================= */
  function selNode(
    name: string,
    opts: Array<string | [string, string]>,
    val: string,
    cls = '',
    extraAttrs?: Record<string, string>
  ) {
    let lab = '';
    const lis = opts.map((o) => {
      const v = Array.isArray(o) ? o[0] : o;
      const l = Array.isArray(o) ? o[1] : o;
      const on = String(v) === String(val);
      if (on) lab = l;
      return el('li', { 'data-v': v, cls: on ? 'on' : '', role: 'option', text: l });
    });
    const right = /\br\b/.test(cls);
    const attrs: Record<string, unknown> = {
      cls: ('sel ' + cls.replace(/\br\b/, '')).trim(),
      'data-menu': name,
      'data-val': val,
    };
    if (extraAttrs) Object.keys(extraAttrs).forEach((k) => (attrs[k] = extraAttrs[k]));
    return el('div', attrs, [
      el('button', { type: 'button', cls: 'chip sel-t', 'aria-haspopup': 'listbox' }, [
        el('span', { cls: 'sl', text: lab || val }),
        ' ',
        el('span', { cls: 'car' }),
      ]),
      el('ul', { cls: 'menu' + (right ? ' r' : ''), role: 'listbox' }, lis),
    ]);
  }
  function closeMenus() {
    $$('.sel.open').forEach((s) => s.classList.remove('open'));
  }

  /* ================= reading list helpers ================= */
  const isSaved = (id: string) => state.savedIds.indexOf(id) >= 0;
  const isRead = (id: string) => state.readIds.indexOf(id) >= 0;
  const isRec = (id: string) => state.recommendedIds.indexOf(id) >= 0;

  function toggleSave(id: string) {
    const i = state.savedIds.indexOf(id);
    if (i >= 0) state.savedIds.splice(i, 1);
    else state.savedIds.unshift(id);
    const st = state.posts.find((p) => p.id === id);
    if (st) st.saves = Math.max(0, st.saves + (i >= 0 ? -1 : 1));
    saveLocal();
    return i < 0;
  }
  function markRead(id: string) {
    if (state.readIds.indexOf(id) < 0) {
      state.readIds.unshift(id);
      saveLocal();
    }
  }
  function toggleRec(id: string) {
    const i = state.recommendedIds.indexOf(id);
    const st = state.posts.find((p) => p.id === id);
    if (i >= 0) {
      state.recommendedIds.splice(i, 1);
      if (st) st.recs = Math.max(0, st.recs - 1);
    } else {
      state.recommendedIds.unshift(id);
      if (st) st.recs++;
    }
    saveLocal();
    return i < 0;
  }

  /* ================= router ================= */
  let lastNonArticle = '#/';
  function parseRoute(): { base: string; param: string | null } {
    const h = (location.hash || '#/').replace(/^#\/?/, '');
    const parts = h.split('/');
    const seg = parts[0] || '';
    if (seg === 'article' && parts[1]) return { base: '/article', param: decodeURIComponent(parts.slice(1).join('/')) };
    if (seg === 'latest') return { base: '/latest', param: null };
    if (seg === 'reports') return { base: '/reports', param: null };
    if (seg === 'saved') return { base: '/saved', param: null };
    return { base: '/', param: null };
  }
  const TITLES: Record<string, string> = {
    '/': 'Front Page',
    '/latest': 'Essays & Archive',
    '/reports': 'Thinkers & Frameworks',
    '/saved': 'Saved & Digest',
    '/article': 'Essay',
  };
  const SHORT: Record<string, string> = {
    '/': 'Front Page',
    '/latest': 'Essays',
    '/reports': 'Frameworks',
    '/saved': 'Saved',
    '/article': 'Essay',
  };

  function syncHeaderButtons() {
    const hb = document.getElementById('hdr-sub');
    if (hb) {
      hb.textContent = state.newsletter ? 'Subscribed' : 'Subscribe';
      hb.classList.toggle('on', !!state.newsletter);
    }
    const ab = document.getElementById('hdr-admin');
    if (ab) {
      ab.textContent = authState.isAdmin ? 'Admin Studio' : authState.user ? 'Account' : 'Admin';
      ab.classList.toggle('on', authState.isAdmin);
    }
    const fb = document.getElementById('foot-admin-btn');
    if (fb) {
      fb.textContent = authState.isAdmin
        ? `Signed in (${authState.user?.email || 'Admin'})`
        : 'Administrator login';
    }
  }

  const VIEWS: Record<string, (param: string | null) => ChildInput> = {};

  function render(keepScroll = false) {
    const r = parseRoute();
    if (r.base !== '/article') lastNonArticle = '#' + r.base;
    closeAll(true);
    setNodes(main, VIEWS[r.base](r.param));
    $$('.nav .chip').forEach((a) => {
      const on = a.getAttribute('data-r') === r.base;
      a.classList.toggle('on', on);
      a.setAttribute('aria-current', on ? 'page' : 'false');
    });
    const mnav = $('#mnav-label');
    if (mnav) mnav.textContent = SHORT[r.base];
    $$('.sel[data-menu="nav"] li').forEach((li) =>
      li.classList.toggle('on', li.getAttribute('data-v') === r.base)
    );
    syncHeaderButtons();
    const st = r.base === '/article' && r.param ? postById(r.param) : null;
    document.title = (st ? st.headline : TITLES[r.base]) + ' — Dialog•nosis';
    if (!keepScroll) window.scrollTo(0, 0);
    onScroll();
    if (booted) setTimeout(() => arm(main), RM.matches ? 0 : 100);
  }
  window.addEventListener('hashchange', () => render(false));

  /* ================= reusable editorial card ================= */
  function storyCardNode(st: EssayPost) {
    const saved = isSaved(st.id);
    return el(
      'article',
      { cls: 'c s2 card-cell', 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' },
      [
        el('div', null, [
          el('div', { cls: 'card-img' }, [photoImg(st.heroImage, st.heroCaption || st.headline, true)]),
          el('span', {
            cls: 'lbl',
            text: `${getCategory(st.category).name} · ${st.readMin} min${!st.published ? ' · Draft' : ''}`,
          }),
          el('h3', { cls: 'card-h', text: st.headline }),
          el('p', { cls: 'desc', style: { marginTop: '0', fontSize: '15px' }, text: st.deck }),
        ]),
        el('div', { cls: 'card-foot' }, [
          el('span', { cls: 'mono', text: st.authorName }),
          el('div', { style: { display: 'inline-flex', gap: '6px' } }, [
            authState.isAdmin
              ? el('button', {
                  type: 'button',
                  cls: 'btn',
                  'data-act': 'editpost',
                  'data-id': st.id,
                  text: 'Edit',
                })
              : null,
            el('button', {
              type: 'button',
              cls: 'btn' + (saved ? ' on' : ''),
              'data-act': 'togglesave',
              'data-id': st.id,
              text: saved ? 'Saved' : 'Save',
            }),
          ]),
        ]),
      ]
    );
  }

  function storyTextCardNode(st: EssayPost) {
    const saved = isSaved(st.id);
    return el(
      'article',
      { cls: 'c s2 card-cell', 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' },
      [
        el('div', null, [
          el('span', { cls: 'lbl', text: `${getCategory(st.category).name} · ${st.readMin} min` }),
          el('h3', { cls: 'card-h', text: st.headline }),
          el('p', { cls: 'desc', style: { marginTop: '0', fontSize: '15px' }, text: st.deck }),
        ]),
        el('div', { cls: 'card-foot' }, [
          el('span', { cls: 'mono', text: st.authorName }),
          el('button', {
            type: 'button',
            cls: 'btn' + (saved ? ' on' : ''),
            'data-act': 'togglesave',
            'data-id': st.id,
            text: saved ? 'Saved' : 'Save',
          }),
        ]),
      ]
    );
  }

  /* ================= VIEW 1: Front Page (#/) ================= */
  let justSubbed = false;
  function condNodes() {
    const posts = activePosts();
    const plates = getAllMediaPlates();
    return [
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('stcnt', posts.length, 'int')]),
        el('p', {
          cls: 'desc',
          text: `Essays and clinical studies published across six psychoanalytic schools.`,
        }),
      ]),
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('savedcnt', state.savedIds.length, 'int')]),
        el('p', {
          cls: 'desc',
          text: 'Saved in your personal reading list. Open Saved anytime to print a digest.',
        }),
      ]),
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('thinkers', THINKERS.length, 'int')]),
        el('p', {
          cls: 'desc',
          text: 'Foundational theorists indexed in Frameworks with primary bibliography.',
        }),
      ]),
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('plates', plates.length, 'int')]),
        el('p', {
          cls: 'desc',
          text: 'Archival photographs and studio plates curated across essays.',
        }),
      ]),
    ];
  }

  function newsletterCardNodes() {
    if (state.newsletter) {
      return [
        el('span', { cls: 'lbl', text: 'Reader correspondence' }),
        el('h2', { cls: 'h3', text: 'You are subscribed.' }),
        el('div', { cls: 'stamp' + (justSubbed ? ' wipe' : ''), style: { marginTop: '20px' } }, [
          el('span', { cls: 'seal' }, [checkSvg()]),
          el('div', {
            text: `${state.newsletter.email} · ${state.newsletter.freq} (${state.newsletter.beat}).`,
          }),
        ]),
        el('div', { cls: 'dr-actions', style: { marginTop: '20px' } }, [
          el('button', { cls: 'btn', type: 'button', 'data-act': 'unsub', text: 'Update preferences' }),
          el('a', { cls: 'btn', href: '#/saved', text: 'Open saved list' }),
        ]),
      ];
    }
    return [
      el('span', { cls: 'lbl', text: 'Reader correspondence' }),
      el('h2', { cls: 'h3', text: 'Weekly essays on unconscious life, clinical listening, and culture.' }),
      el('p', {
        cls: 'desc',
        text: 'Long-form psychoanalytic writing delivered quietly. Preferences saved locally in this browser.',
      }),
      el('div', { cls: 'grid-f', style: { marginTop: '20px' } }, [
        el('label', { cls: 'fld' }, [
          el('span', { cls: 'lbl', text: 'Email address' }),
          el('input', { cls: 'inp', id: 'nl-email', type: 'email', placeholder: 'reader@domain.example' }),
        ]),
        el('div', { cls: 'fld' }, [
          el('span', { cls: 'lbl', text: 'School focus' }),
          selNode(
            'pick',
            ['All Schools', 'Freudian', 'Lacanian', 'Object Relations', 'Dream-Work', 'Clinical & Culture'],
            'All Schools',
            'full',
            { id: 'nl-beat' }
          ),
        ]),
        el('div', { cls: 'fld' }, [
          el('span', { cls: 'lbl', text: 'Cadence' }),
          selNode('pick', ['Weekly Sunday', 'Bi-weekly Monograph', 'New Issue Alerts'], 'Weekly Sunday', 'full', {
            id: 'nl-freq',
          }),
        ]),
      ]),
      el('div', { style: { marginTop: '22px' } }, [
        el('button', { cls: 'go', type: 'button', 'data-act': 'subscribe' }, [
          el('span', { text: 'Subscribe free' }),
          el('span', { cls: 'arr' }, [arrowSvg()]),
        ]),
      ]),
    ];
  }

  function frontTopListNodes() {
    const posts = activePosts();
    const more = posts.slice(5, 11);
    return [
      el('div', { cls: 'blk-h' }, [
        el('h2', { cls: 'h3', text: 'From the archive' }),
        el('a', { href: '#/latest', text: `Browse all ${posts.length} →` }),
      ]),
      el('table', { cls: 'tbl stack' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Plate' }),
            el('th', { text: 'Essay' }),
            el('th', { cls: 'hide-m', text: 'Author' }),
            el('th', { cls: 'num', text: 'Time' }),
            el('th', { cls: 'num', text: 'List' }),
          ]),
        ]),
        el(
          'tbody',
          null,
          more.map((st) => {
            const saved = isSaved(st.id);
            return el('tr', { cls: 'click', 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' }, [
              el('td', { cls: 'first' }, [
                el('span', { cls: 'tbl-thumb' }, [photoImg(st.heroImage, st.headline, true)]),
              ]),
              el('td', { cls: 'wide' }, [
                el('span', { cls: 'kicker-line', text: getCategory(st.category).name }),
                el('div', { style: { fontWeight: '500', fontFamily: 'var(--display)', fontSize: '19px', marginTop: '2px' }, text: st.headline }),
                el('div', { cls: 'muted', style: { fontSize: '14px', marginTop: '3px' }, text: st.deck }),
              ]),
              el('td', { cls: 'hide-m', text: st.authorName }),
              el('td', { cls: 'num', 'data-l': 'Read', text: st.readMin + ' min' }),
              el('td', { cls: 'num r' }, [
                el('button', {
                  type: 'button',
                  cls: 'btn' + (saved ? ' on' : ''),
                  'data-act': 'togglesave',
                  'data-id': st.id,
                  text: saved ? 'Saved' : 'Save',
                }),
              ]),
            ]);
          })
        ),
      ]),
    ];
  }

  function visualArchiveRowNodes() {
    const featuredPlates = getAllMediaPlates().filter((p) => p.featuredOnHome);
    const widePlate = featuredPlates.find((p) => p.id === 'plate-library') || featuredPlates[0] || GENERATED_PLATES[5];
    const sidePlates = featuredPlates.filter((p) => p.id !== widePlate.id).slice(0, 2);
    if (sidePlates.length < 2) {
      for (const p of GENERATED_PLATES) {
        if (p.id !== widePlate.id && !sidePlates.some((s) => s.id === p.id)) {
          sidePlates.push(p);
          if (sidePlates.length >= 2) break;
        }
      }
    }

    return [
      el('div', { cls: 'c s4 tight gallery-lead' }, [
        el('div', null, [
          el('div', { cls: 'blk-h', style: { marginBottom: '14px' } }, [
            el('span', { cls: 'lbl', style: { marginBottom: '0' }, text: 'Visual archive · Studio plate' }),
            authState.isAdmin
              ? el('button', {
                  type: 'button',
                  cls: 'btn',
                  'data-act': 'adminmedia',
                  text: 'Upload plate',
                })
              : null,
          ]),
          el(
            'div',
            {
              cls: 'gallery-wide-img',
              style: { cursor: 'pointer' },
              'data-act': 'openplate',
              'data-plate': widePlate.id,
            },
            [photoImg(widePlate.imageUrl, widePlate.title, true)]
          ),
        ]),
        el('div', null, [
          el('h2', { cls: 'h3', text: widePlate.title }),
          el('p', { cls: 'desc', style: { marginTop: '6px' }, text: widePlate.caption }),
        ]),
      ]),
      ...sidePlates.map((pl) =>
        el(
          'div',
          { cls: 'c s2 plate-card', 'data-act': 'openplate', 'data-plate': pl.id, tabindex: '0' },
          [
            el('div', null, [
              el('span', { cls: 'lbl', text: `${getCategory(pl.category).name} · Plate` }),
              el('div', { cls: 'plate-img' }, [photoImg(pl.imageUrl, pl.title, true)]),
              el('h3', { cls: 'card-h', style: { fontSize: '19px', marginTop: '14px' }, text: pl.title }),
              el('p', { cls: 'desc', style: { fontSize: '14px', marginTop: '6px' }, text: pl.caption }),
            ]),
            el('div', { cls: 'card-foot', style: { marginTop: '12px' } }, [
              el('span', { cls: 'mono', text: pl.source === 'cloud' ? 'Uploaded plate' : 'Archive plate' }),
              el('span', { cls: 'mono', text: 'Inspect →' }),
            ]),
          ]
        )
      ),
    ];
  }

  function calendarNodes() {
    const items: Array<[string, number, number, string]> = [
      ['Vienna Symposium: Silence & Frame', -16, -9, 'Published'],
      ['Zurich Archive: Nachträglichkeit Notes', -10, -2, 'Published'],
      ['Paris Seminar: Specular Alienation', -6, 4, 'In review'],
      ['London Colloquium: Winnicott & Play', -3, 8, 'Open call'],
      ['Buenos Aires Dream Log Vol. IV', 4, 18, 'Upcoming'],
      ['Bion & Alpha-Function Monograph', 12, 28, 'Scheduled'],
    ];
    const total = 65;
    const nowPos = 22;
    return [
      el('h2', { cls: 'h3', text: 'Colloquia & reading calendar' }),
      el(
        'ul',
        { cls: 'ms' },
        items.map((m, i) => {
          const a = clamp(m[1] + nowPos, 0, total);
          const b = clamp(m[2] + nowPos, 0, total);
          return el('li', { cls: 'rv', style: { '--i': String(Math.min(i, 6)) } }, [
            el('span', { text: m[0] }),
            el('span', { cls: 'num', text: fd(addDays(TODAY, m[2])) }),
            el('span', { cls: 'trk' }, [
              el('b', {
                style: {
                  left: ((a / total) * 100).toFixed(2) + '%',
                  width: Math.max(2, ((b - a) / total) * 100).toFixed(2) + '%',
                },
              }),
              el('span', { cls: 'now', style: { left: ((nowPos / total) * 100).toFixed(2) + '%' } }),
            ]),
            el('span', { cls: 'st', text: m[3] }),
          ]);
        })
      ),
    ];
  }

  function editionsNodes() {
    return [
      el('h2', { cls: 'h3', text: 'Recent journal issues' }),
      el('table', { cls: 'tbl stack', style: { marginTop: '20px' } }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Date' }),
            el('th', { text: 'Lead essay' }),
            el('th', { cls: 'num', text: 'Issue' }),
          ]),
        ]),
        el(
          'tbody',
          null,
          state.editions.slice(0, 6).map((ed) =>
            el('tr', { cls: 'click', 'data-act': 'openstory', 'data-id': ed.leadId, tabindex: '0' }, [
              el('td', { cls: 'first idc', text: fd(ed.date) }),
              el('td', { cls: 'wide', text: ed.lead }),
              el('td', { cls: 'num r' }, [ed.live ? el('span', { cls: 'crit', text: 'Current' }) : 'No. ' + ed.num]),
            ])
          )
        ),
      ]),
    ];
  }

  VIEWS['/'] = () => {
    const posts = activePosts();
    const lead = posts[0];
    const recent5 = posts.slice(1, 6);
    const featured4 = posts.slice(1, 5);

    const leadCell = el('div', { cls: 'c s5 tight' }, [
      el(
        'div',
        { cls: 'lead-photo', style: { cursor: 'pointer' }, 'data-act': 'openstory', 'data-id': lead.id },
        [photoImg(lead.heroImage, lead.heroCaption || lead.headline, true)]
      ),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' } }, [
        el('span', { cls: 'crit', text: lead.status }),
        el('span', {
          cls: 'mono',
          text: `${getCategory(lead.category).name} · ${lead.authorName} · ${lead.readMin} min read`,
        }),
      ]),
      el('h1', {
        cls: 'lead',
        style: { cursor: 'pointer' },
        'data-act': 'openstory',
        'data-id': lead.id,
        text: lead.headline,
      }),
      el('p', { cls: 'sub', style: { marginTop: '14px' }, text: lead.deck }),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '16px', marginTop: '24px', flexWrap: 'wrap' } }, [
        el('button', { cls: 'go', type: 'button', 'data-act': 'openstory', 'data-id': lead.id }, [
          el('span', { text: 'Read full essay' }),
          el('span', { cls: 'arr' }, [arrowSvg()]),
        ]),
        el('button', {
          cls: 'btn' + (isSaved(lead.id) ? ' on' : ''),
          type: 'button',
          'data-act': 'togglesave',
          'data-id': lead.id,
          text: isSaved(lead.id) ? 'Saved' : 'Save essay',
        }),
        authState.isAdmin
          ? el('button', {
              cls: 'btn',
              type: 'button',
              'data-act': 'editpost',
              'data-id': lead.id,
              text: 'Edit essay & images',
            })
          : null,
      ]),
    ]);

    const brkCell = el('div', { cls: 'c s3 tight brk-col' }, [
      el('div', null, [
        el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' } }, [
          el('span', { cls: 'crit', text: 'Recent dispatches' }),
          el('span', { cls: 'mono', text: `${fd(TODAY)} · No. 48` }),
        ]),
        el(
          'ul',
          { cls: 'brk-list' },
          recent5.map((st) =>
            el('li', { 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' }, [
              el('div', { cls: 'brk-row' }, [
                el('div', { cls: 'brk-thumb' }, [photoImg(st.heroImage, st.headline, true)]),
                el('div', null, [
                  el('div', { cls: 'brk-meta' }, [
                    el('span', { text: `${getCategory(st.category).name} · ${st.journalContext}` }),
                    el('span', { text: `${st.readMin} min` }),
                  ]),
                  el('span', { cls: 'brk-t', text: st.headline }),
                  el('span', { cls: 'muted', style: { fontSize: '13.5px' }, text: st.authorName }),
                ]),
              ]),
            ])
          )
        ),
      ]),
      el(
        'div',
        {
          style: {
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid var(--ink)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          },
        },
        [
          el('a', { href: '#/latest', cls: 'mono', text: `All essays (${posts.length}) →` }),
          el('button', {
            cls: 'btn',
            type: 'button',
            'data-act': 'newstory',
            text: authState.isAdmin ? 'Write post' : 'Admin publish',
          }),
        ]
      ),
    ]);

    const defRow = el('section', { cls: 'row def-row', id: 'front-definition' }, [
      el('div', { cls: 'c s3 def-term' }, [
        el('span', { cls: 'lbl', text: 'Lexicon · Foundational Premise' }),
        el('div', { cls: 'def-word' }, [brandWordmark()]),
      ]),
      el('div', { cls: 'c s5 def-body' }, [
        el('span', { cls: 'lbl', text: 'Definition' }),
        el('p', { cls: 'def-copy' }, [
          brandWordmark(),
          ' — the acquisition of understanding through dialogue; a process of discernment in which questions, observations, and exchanges reveal underlying conditions and relationships.',
        ]),
      ]),
    ]);

    return [
      el('section', { cls: 'row' }, [leadCell, brkCell]),
      defRow,
      el('section', { cls: 'row', id: 'featured-cards' }, featured4.map((f) => storyCardNode(f))),
      el('section', { cls: 'row', id: 'visual-archive' }, visualArchiveRowNodes()),
      el('section', { cls: 'row cond', id: 'cond' }, condNodes()),
      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s5', id: 'front-more' }, frontTopListNodes()),
        el('div', { cls: 'c s3', id: 'front-nl' }, newsletterCardNodes()),
      ]),
      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s4' }, calendarNodes()),
        el('div', { cls: 'c s4' }, editionsNodes()),
      ]),
    ];
  };

  function refreshFront() {
    setNodes('cond', condNodes());
    setNodes('front-more', frontTopListNodes());
    setNodes('front-nl', newsletterCardNodes());
    justSubbed = false;
    syncHeaderButtons();
  }

  /* ================= VIEW 2: Essays & Archive (#/latest) ================= */
  function wireCounts() {
    const posts = activePosts();
    const c: Record<string, number> = { all: posts.length, saved: state.savedIds.length };
    CATEGORIES.forEach((b) => (c[b.id] = 0));
    posts.forEach((s) => {
      if (c[s.category] != null) c[s.category]++;
    });
    return c;
  }

  function wireFiltered() {
    const bf = state.ui.wireBeat || 'all';
    const q = (state.ui.wireQuery || '').trim().toLowerCase();
    const list = activePosts().filter((s) => {
      if (bf === 'saved' && !isSaved(s.id)) return false;
      if (bf !== 'all' && bf !== 'saved' && s.category !== bf) return false;
      if (q) {
        const hay = `${s.headline} ${s.deck} ${s.journalContext} ${s.authorName} ${s.category}`.toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    const so = state.ui.wireSort || 'newest';
    list.sort((a, b) => {
      if (so === 'popular') return b.recs + b.saves - (a.recs + a.saves);
      if (so === 'short') return a.readMin - b.readMin;
      return b.publishedDate.localeCompare(a.publishedDate) || b.numId - a.numId;
    });
    return list;
  }

  function wireToolsNodes() {
    const c = wireCounts();
    const tabs: Array<[string, string]> = [
      ['all', `All ${c.all}`],
      ...CATEGORIES.map((cat): [string, string] => [cat.id, `${cat.name} ${c[cat.id] || 0}`]),
    ];
    return [
      el(
        'div',
        { cls: 'seg', role: 'group', 'aria-label': 'Filter essays by school' },
        tabs.map((t) =>
          el('button', {
            type: 'button',
            cls: 'btn' + (state.ui.wireBeat === t[0] ? ' on' : ''),
            'data-act': 'wirebeat',
            'data-f': t[0],
            'aria-pressed': String(state.ui.wireBeat === t[0]),
            text: t[1],
          })
        )
      ),
      el('input', {
        cls: 'inp',
        style: { maxWidth: '240px', padding: '7px 10px', fontSize: '15px' },
        id: 'wire-q',
        type: 'search',
        placeholder: 'Search essays...',
        value: state.ui.wireQuery || '',
      }),
      selNode(
        'wiresort',
        [
          ['newest', 'Newest first'],
          ['popular', 'Most recommended'],
          ['short', 'Shortest read'],
        ],
        state.ui.wireSort,
        ''
      ),
      el('button', { cls: 'go', type: 'button', 'data-act': 'newstory' }, [
        el('span', { text: authState.isAdmin ? 'Publish essay' : 'Admin publish' }),
        el('span', { cls: 'arr' }, [arrowSvg()]),
      ]),
    ];
  }

  function wireTableNodes() {
    const list = wireFiltered();
    if (!list.length) return [el('p', { cls: 'empty', text: 'No essays match this filter.' })];
    const rows = list.map((st) => {
      const saved = isSaved(st.id);
      return el('tr', { cls: 'click', 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' }, [
        el('td', { cls: 'first' }, [
          el('span', { cls: 'tbl-thumb' }, [photoImg(st.heroImage, st.headline, true)]),
        ]),
        el('td', { cls: 'wide' }, [
          el('span', {
            cls: 'kicker-line',
            text: `${getCategory(st.category).name} · ${st.status}${!st.published ? ' · Draft' : ''}`,
          }),
          el('div', {
            style: { fontWeight: '500', fontFamily: 'var(--display)', fontSize: '20px', lineHeight: '1.25', marginTop: '3px' },
            text: st.headline,
          }),
          el('div', { cls: 'muted', style: { fontSize: '15px', marginTop: '4px' }, text: st.deck }),
        ]),
        el('td', { cls: 'hide-m', text: st.journalContext }),
        el('td', { 'data-l': 'Author', text: st.authorName }),
        el('td', { 'data-l': 'Published', text: fd(st.publishedDate) }),
        el('td', { cls: 'num', 'data-l': 'Time', text: st.readMin + ' min' }),
        el('td', { cls: 'r' }, [
          el('div', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center', justifyContent: 'flex-end' } }, [
            authState.isAdmin
              ? el('button', {
                  type: 'button',
                  cls: 'btn',
                  'data-act': 'editpost',
                  'data-id': st.id,
                  text: 'Edit',
                })
              : null,
            el('button', {
              type: 'button',
              cls: 'btn' + (saved ? ' on' : ''),
              'data-act': 'togglesave',
              'data-id': st.id,
              text: saved ? 'Saved' : 'Save',
            }),
          ]),
        ]),
      ]);
    });
    return [
      el('table', { cls: 'tbl stack rfi-tbl' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Plate' }),
            el('th', { text: 'Essay' }),
            el('th', { cls: 'hide-m', text: 'Focus' }),
            el('th', { text: 'Author' }),
            el('th', { text: 'Published' }),
            el('th', { cls: 'num', text: 'Read' }),
            el('th', { cls: 'num', text: 'Action' }),
          ]),
        ]),
        el('tbody', null, rows),
      ]),
    ];
  }

  function debatesNodes() {
    const openCount = state.debates.filter((d) => !d.voted).length;
    const cards = state.debates.map((d) => {
      const tot = d.agree + d.skeptical;
      const pctAgree = tot ? Math.round((d.agree / tot) * 100) : 50;
      const stageIdx = pctAgree >= 70 ? 2 : pctAgree >= 50 ? 1 : 0;
      return el('article', { cls: 'co' + (d.voted ? ' dec' : ''), id: 'co-' + d.id }, [
        el('div', { cls: 'co-top' }, [
          el('span', { cls: 'idc', text: `${d.tag} · QUESTION ${pad(d.id, 2)}` }),
          el(
            'span',
            { cls: 'stage', role: 'img', 'aria-label': pctAgree + '% agree' },
            [0, 1, 2].map((i) => el('i', { cls: i === stageIdx ? 'on' : i < stageIdx ? 'past' : '' }))
          ),
        ]),
        el('h3', { cls: 'co-title', text: d.title }),
        el('div', { cls: 'co-mid' }, [
          el('span', { cls: 'co-meta', text: d.note }),
          el('span', { cls: 'fig', text: pctAgree + '%' }),
        ]),
        el(
          'div',
          { cls: 'co-act' },
          d.voted
            ? [el('span', { text: `You voted ${d.voted} · ${d.agree} agree, ${d.skeptical} skeptical.` })]
            : [
                el('button', {
                  cls: 'btn',
                  type: 'button',
                  'data-act': 'vote',
                  'data-id': d.id,
                  'data-v': 'Agree',
                  text: 'Agree',
                }),
                el('a', {
                  href: '#/latest',
                  cls: 'co-rej',
                  'data-act': 'vote',
                  'data-id': d.id,
                  'data-v': 'Skeptical',
                  text: 'Skeptical',
                }),
              ]
        ),
      ]);
    });
    return [
      el('h2', { cls: 'h3 rv', text: 'Colloquium questions' }),
      el('p', {
        cls: 'sub rv',
        style: { '--i': '1' },
        text: openCount
          ? `${openCount} open clinical and theoretical questions awaiting your perspective.`
          : 'You have weighed in on all six colloquium questions.',
      }),
      el('div', { cls: 'co-list', style: { marginTop: '24px' } }, cards),
    ];
  }

  function beatLedgerNodes() {
    const posts = activePosts();
    let totalWords = 0;
    posts.forEach((s) => (totalWords += s.words));
    const rows = CATEGORIES.map((b) => {
      const list = posts.filter((s) => s.category === b.id);
      let words = 0;
      list.forEach((s) => (words += s.words));
      return el('tr', null, [
        el('td', { cls: 'first idc', text: b.name.slice(0, 3).toUpperCase() }),
        el('td', { cls: 'wide', text: b.name }),
        el('td', { cls: 'num hide-m', text: words.toLocaleString('en-US') }),
        el('td', { cls: 'num r', 'data-l': 'Essays', text: String(list.length) }),
      ]);
    });
    const readPct = posts.length ? (state.readIds.length / posts.length) * 100 : 0;
    return [
      el('h2', { cls: 'h3 rv', text: 'Archive by school' }),
      el('p', {
        cls: 'sub rv',
        style: { '--i': '1' },
        text: 'Published essay volume across schools and your personal reading progress.',
      }),
      el('table', { cls: 'tbl stack led-tbl', style: { marginTop: '24px' } }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Code' }),
            el('th', { text: 'School' }),
            el('th', { cls: 'num hide-m', text: 'Words' }),
            el('th', { cls: 'num', text: 'Essays' }),
          ]),
        ]),
        el('tbody', null, rows),
        el('tfoot', null, [
          el('tr', null, [
            el('td'),
            el('td', { cls: 'wide', text: 'Total archive' }),
            el('td', { cls: 'num hide-m', text: totalWords.toLocaleString('en-US') }),
            el('td', { cls: 'num r', text: String(posts.length) }),
          ]),
        ]),
      ]),
      el('div', { cls: 'gmp' }, [
        el('div', { cls: 'bar', role: 'img', 'aria-label': 'Percentage of essays read' }, [bwNode('readbar', readPct)]),
        el('div', { cls: 'gmp-legend' }, [
          el('span', { text: readPct.toFixed(0) + '% of archive read' }),
          el('span', { text: Math.max(0, posts.length - state.readIds.length) + ' unread essays left' }),
        ]),
      ]),
      el('div', { cls: 'ledger-figs' }, [
        el('div', null, [
          el('span', { cls: 'fig' }, [tnNode('w-saved', state.savedIds.length, 'int')]),
          el('p', { cls: 'desc', text: 'Essays saved to your reading list.' }),
        ]),
        el('div', null, [
          el('span', { cls: 'fig' }, [tnNode('w-read', state.readIds.length, 'int')]),
          el('p', { cls: 'desc', text: 'Essays opened in this browser.' }),
        ]),
      ]),
      el('div', { cls: 'co-act', style: { marginTop: '22px' } }, [
        el('button', {
          cls: 'btn',
          type: 'button',
          'data-act': 'undo',
          disabled: !state.undo.length,
          text: state.undo.length ? 'Undo: ' + state.undo[state.undo.length - 1].label : 'Nothing to undo',
        }),
      ]),
    ];
  }

  VIEWS['/latest'] = () => {
    const posts = activePosts();
    return [
      el('section', { cls: 'row rfi-head' }, [
        el('div', { cls: 'c s5' }, [
          el('h1', { cls: 'lead rv', id: 'rfi-h1', text: `${posts.length} psychoanalytic essays in the archive.` }),
          el('p', {
            cls: 'sub rv',
            style: { '--i': '1' },
            text: `Clinical notes, metapsychological inquiries, and cultural criticism updated through ${fd(TODAY)}.`,
          }),
          el('div', { cls: 'toolbar rv', style: { '--i': '2' }, id: 'rfi-tools' }, wireToolsNodes()),
        ]),
        el('div', { cls: 'c s3 media' }, [
          photoImg(GENERATED_PLATES[1].imageUrl, GENERATED_PLATES[1].caption, true),
        ]),
      ]),
      el('section', { cls: 'row' }, [el('div', { cls: 'c s8', id: 'rfi-table' }, wireTableNodes())]),
      el('section', { cls: 'row', id: 'chapter' }, [
        el('div', { cls: 'c s8 stmt-cell' }, [
          el('h2', {
            cls: 'stmt rv',
            id: 'co-stmt',
            text: '“Coherence is not an absence of conflict; it is the courage to let conflict speak.”',
          }),
        ]),
      ]),
      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s4', id: 'co-log' }, debatesNodes()),
        el('div', { cls: 'c s4', id: 'ledger' }, beatLedgerNodes()),
      ]),
    ];
  };

  function refreshWire() {
    const posts = activePosts();
    const h1 = document.getElementById('rfi-h1');
    if (h1) h1.textContent = `${posts.length} psychoanalytic essays in the archive.`;
    setNodes('rfi-tools', wireToolsNodes());
    setNodes('rfi-table', wireTableNodes());
    setNodes('co-log', debatesNodes());
    setNodes('ledger', beatLedgerNodes());
    $$('#co-log .rv, #ledger .rv').forEach(settle);
  }

  /* ================= VIEW 3: Thinkers & Frameworks (#/reports) ================= */
  const TRANSP_COLS: Array<[keyof typeof state.transparency['01'], string]> = [
    ['primaryText', 'Primary texts'],
    ['caseNotes', 'Case archive'],
    ['bibliography', 'Bibliography'],
    ['clinicalEthics', 'Frame notes'],
  ];

  function thinkerAuditState(id: string) {
    const t = state.transparency[id];
    let missing = 0;
    let partial = 0;
    TRANSP_COLS.forEach((c) => {
      if (t[c[0]] === 'Missing') missing++;
      else if (t[c[0]] === 'Partial') partial++;
    });
    if (missing) return { state: 'Incomplete', missing };
    if (partial) return { state: 'Partial', missing: 0 };
    return { state: 'Complete', missing: 0 };
  }

  function reportFigsNodes() {
    const bookmarked = THINKERS.filter((l) => state.thinkerWatch[l.id].bookmarked).length;
    const totalCitations = THINKERS.reduce((a, l) => a + l.citations, 0);
    const totalMonographs = THINKERS.reduce((a, l) => a + l.monographs, 0);
    const incomplete = THINKERS.filter((l) => thinkerAuditState(l.id).state === 'Incomplete').length;
    return [
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('r-cit', totalCitations, 'int')]),
        el('p', { cls: 'desc', text: 'Annotated primary-text citations indexed across ten foundational thinkers.' }),
      ]),
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('r-mono', totalMonographs, 'int')]),
        el('p', { cls: 'desc', text: 'Seminar monographs & reading guides catalogued in Dialog•nosis.' }),
      ]),
      el('div', { cls: 'c s2' }, [
        el('span', { cls: 'fig' }, [tnNode('r-book', bookmarked, 'int')]),
        el('p', { cls: 'desc', text: 'Thinker dossiers bookmarked in your personal study list.' }),
      ]),
      el('div', { cls: 'c s2 act' }, [
        el('div', null, [
          el('button', {
            cls: 'go',
            type: 'button',
            'data-act': 'savealllabs',
            disabled: bookmarked === THINKERS.length,
          }, [
            el('span', { text: bookmarked === THINKERS.length ? 'All ten saved' : 'Save all dossiers' }),
            el('span', { cls: 'arr' }, [arrowSvg()]),
          ]),
          el('p', {
            cls: 'desc',
            text: incomplete
              ? `${incomplete} archive dossiers currently have missing case-note filings.`
              : 'All ten archive dossiers verified.',
          }),
        ]),
      ]),
    ];
  }

  function thinkerTableNodes() {
    const rows = THINKERS.map((l) => {
      const w = state.thinkerWatch[l.id];
      const audit = thinkerAuditState(l.id);
      return el('tr', { id: 'pay-' + l.id }, [
        el('td', { cls: 'subn wide' }, [
          el('span', { cls: 'dv', text: `${getCategory(l.category).name} · ${l.focus}` }),
          l.name,
        ]),
        el('td', { cls: 'num', 'data-l': 'Citations', text: String(l.citations) }),
        el('td', { cls: 'num', 'data-l': 'Monographs', text: String(l.monographs) }),
        el('td', { cls: 'num', 'data-l': 'Study Weight' }, [
          el('div', { cls: 'step' }, [
            el('button', {
              type: 'button',
              'data-act': 'lscore',
              'data-id': l.id,
              'data-d': '-1',
              'aria-label': 'Lower study weight for ' + l.name,
              text: '−',
            }),
            el('span', { cls: 'v', id: 'ls-' + l.id, text: String(w.score) }),
            el('button', {
              type: 'button',
              'data-act': 'lscore',
              'data-id': l.id,
              'data-d': '1',
              'aria-label': 'Raise study weight for ' + l.name,
              text: '+',
            }),
          ]),
        ]),
        el('td', { 'data-l': 'Archive' }, [
          audit.state === 'Incomplete' ? el('span', { cls: 'crit', text: 'Incomplete' }) : audit.state,
        ]),
        el('td', { cls: 'r' }, [
          el('div', { style: { display: 'inline-flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } }, [
            el('button', { cls: 'btn', type: 'button', 'data-act': 'labdossier', 'data-id': l.id, text: 'Dossier' }),
            el('button', {
              cls: 'btn' + (w.bookmarked ? ' on' : ''),
              type: 'button',
              'data-act': 'labmark',
              'data-id': l.id,
              text: w.bookmarked ? 'Saved' : 'Save',
            }),
          ]),
        ]),
      ]);
    });
    const avgScore = Math.round(
      THINKERS.reduce((a, l) => a + state.thinkerWatch[l.id].score, 0) / THINKERS.length
    );
    const totalCitations = THINKERS.reduce((a, l) => a + l.citations, 0);
    const totalMonographs = THINKERS.reduce((a, l) => a + l.monographs, 0);
    return [
      el('div', { cls: 'blk-h' }, [el('h2', { cls: 'h3', text: 'Foundational thinkers & reading index' })]),
      el('table', { cls: 'tbl stack pay' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Thinker & focus' }),
            el('th', { cls: 'num', text: 'Citations' }),
            el('th', { cls: 'num', text: 'Monographs' }),
            el('th', { cls: 'num', text: 'Relevance' }),
            el('th', { text: 'Archive' }),
            el('th'),
          ]),
        ]),
        el('tbody', null, rows),
        el('tfoot', null, [
          el('tr', null, [
            el('td', { cls: 'wide', text: 'Index totals & mean relevance' }),
            el('td', { cls: 'num', text: String(totalCitations) }),
            el('td', { cls: 'num', text: String(totalMonographs) }),
            el('td', { cls: 'num', id: 'avg-score', text: avgScore + ' / 100' }),
            el('td', { cls: 'hide-m' }),
            el('td', { cls: 'hide-m' }),
          ]),
        ]),
      ]),
    ];
  }

  function transparencyNodes() {
    const inc = THINKERS.filter((l) => thinkerAuditState(l.id).state === 'Incomplete').length;
    const rows = THINKERS.map((l) => {
      const t = state.transparency[l.id];
      const a = thinkerAuditState(l.id);
      return el('tr', null, [
        el('td', { cls: 'wide', text: l.name }),
        ...TRANSP_COLS.map((c) => {
          const v = t[c[0]];
          return el('td', { 'data-l': c[1], cls: v === 'Missing' ? 'exp' : '', text: v });
        }),
        el('td', { 'data-l': 'Status' }, [
          a.state === 'Incomplete' ? el('span', { cls: 'crit', text: 'Missing ' + a.missing }) : a.state,
        ]),
        el('td', { cls: 'r' }, [
          el('a', { href: '#/reports', 'data-act': 'auditedit', 'data-id': l.id, text: 'Update' }),
        ]),
      ]);
    });
    return [
      el('h2', { cls: 'h3 rv', text: 'Archival & bibliographic completeness' }),
      el('p', {
        cls: 'sub rv',
        style: { '--i': '1' },
        text: `Editorial verification across primary translations, clinical case notes, and bibliographies. ${inc ? `${inc} thinkers await case-note translations.` : 'All ten dossiers complete.'}`,
      }),
      el('table', { cls: 'tbl stack coi-tbl', style: { marginTop: '24px' } }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'Thinker' }),
            el('th', { text: 'Primary texts' }),
            el('th', { text: 'Case archive' }),
            el('th', { text: 'Bibliography' }),
            el('th', { text: 'Frame notes' }),
            el('th', { text: 'Status' }),
            el('th'),
          ]),
        ]),
        el('tbody', null, rows),
      ]),
    ];
  }

  function parallaxGaugeSvg() {
    const kids: SVGElement[] = [svgEl('path', { d: 'M8 4 V196 H56 V182 H22 V4 Z' })];
    for (let y = 20; y < 180; y += 16) {
      kids.push(svgEl('line', { x1: 8, y1: y, x2: y % 32 === 20 ? 16 : 13, y2: y }));
    }
    return svgEl('svg', { class: 'parallax', viewBox: '0 0 60 200', 'aria-hidden': 'true' }, kids);
  }

  VIEWS['/reports'] = () => {
    const inc = THINKERS.filter((l) => thinkerAuditState(l.id).state === 'Incomplete').length;
    return [
      el('section', { cls: 'row pa-row' }, [
        el('div', { cls: 'c s3 media' }, [
          photoImg(GENERATED_PLATES[2].imageUrl, GENERATED_PLATES[2].caption, true),
        ]),
        el('div', { cls: 'c s5 poster-cell' }, [
          el('h1', { cls: 'poster rv', 'aria-label': 'Frameworks & Thinkers' }, [
            el('span', { cls: 'pl', text: 'Theory' }),
            el('span', { cls: 'pl', text: 'Index' }),
          ]),
          el('p', {
            cls: 'poster-line rv',
            style: { '--i': '1' },
            text: `Ten foundational psychoanalytic frameworks · ${fd(TODAY)}. Primary bibliographies, clinical concepts, and archive dossiers.`,
          }),
        ]),
      ]),
      el('section', { cls: 'row figs', id: 'figs' }, reportFigsNodes()),
      el('section', { cls: 'row' }, [el('div', { cls: 'c s8', id: 'pay-table' }, thinkerTableNodes())]),
      el('section', { cls: 'row', id: 'chapter' }, [
        el('div', { cls: 'c s8 stmt-cell' }, [
          el('h2', {
            cls: 'stmt rv',
            id: 'coi-stmt',
            text: inc
              ? `${inc} archival dossiers still await unabridged clinical case translations.`
              : 'All ten theoretical dossiers verified across primary editions.',
          }),
        ]),
      ]),
      el('section', { cls: 'row band' }, [
        el('div', { cls: 'c s8 media' }, [
          photoImg(GENERATED_PLATES[5].imageUrl, GENERATED_PLATES[5].caption, true),
        ]),
      ]),
      el('section', { cls: 'row rails' }, [
        el('div', { cls: 'c rail' }, [parallaxGaugeSvg()]),
        el('div', { cls: 'c', id: 'coi-table' }, transparencyNodes()),
        el('div', { cls: 'c rail rail-e' }),
      ]),
    ];
  };

  function refreshReports() {
    setNodes('figs', reportFigsNodes());
    setNodes('pay-table', thinkerTableNodes());
    setNodes('coi-table', transparencyNodes());
    $$('#coi-table .rv').forEach(settle);
  }

  /* ================= VIEW 4: Saved Reading List & Digest (#/saved) ================= */
  function savedListNodes() {
    const tab = state.ui.savedTab || 'saved';
    const posts = activePosts();
    const list = posts.filter((s) => {
      if (tab === 'saved') return isSaved(s.id);
      if (tab === 'read') return isRead(s.id);
      if (tab === 'rec') return isRec(s.id);
      return true;
    });
    let totalMin = 0;
    list.forEach((s) => (totalMin += s.readMin));
    if (!list.length) {
      return [
        el('p', {
          cls: 'empty',
          text: 'Nothing in this list yet. Click Save on any essay from Front Page or Essays to add it here.',
        }),
      ];
    }
    return [
      el('div', { cls: 'blk-h' }, [
        el('h2', {
          cls: 'h3',
          text: `${list.length} essay${list.length === 1 ? '' : 's'} · ${totalMin} min total reading`,
        }),
        el('button', { cls: 'btn', type: 'button', 'data-act': 'print', text: 'Print this list' }),
      ]),
      el('table', { cls: 'tbl stack' }, [
        el('thead', null, [
          el('tr', null, [
            el('th', { text: 'School' }),
            el('th', { text: 'Headline & summary' }),
            el('th', { cls: 'hide-m', text: 'Author' }),
            el('th', { cls: 'num', text: 'Read' }),
            el('th', { cls: 'num', text: 'Actions' }),
          ]),
        ]),
        el(
          'tbody',
          null,
          list.map((st) => {
            const saved = isSaved(st.id);
            return el('tr', { cls: 'click', 'data-act': 'openstory', 'data-id': st.id, tabindex: '0' }, [
              el('td', { cls: 'idc first', text: getCategory(st.category).name }),
              el('td', { cls: 'wide' }, [
                el('div', {
                  style: { fontWeight: '500', fontFamily: 'var(--display)', fontSize: '20px', lineHeight: '1.25' },
                  text: st.headline,
                }),
                el('div', { cls: 'muted', style: { fontSize: '15px', marginTop: '4px' }, text: st.deck }),
              ]),
              el('td', { cls: 'hide-m', text: st.authorName }),
              el('td', { cls: 'num', 'data-l': 'Time', text: st.readMin + ' min' }),
              el('td', { cls: 'r' }, [
                el('button', {
                  type: 'button',
                  cls: 'btn' + (saved ? ' on' : ''),
                  'data-act': 'togglesave',
                  'data-id': st.id,
                  text: saved ? 'Remove' : 'Save',
                }),
              ]),
            ]);
          })
        ),
      ]),
    ];
  }

  function savedDossiersNodes() {
    const labs = THINKERS.filter((l) => state.thinkerWatch[l.id].bookmarked);
    return [
      el('div', { cls: 'blk-h' }, [
        el('h2', { cls: 'h3', text: `Saved thinker dossiers (${labs.length})` }),
        el('a', { href: '#/reports', text: 'All 10 thinkers →' }),
      ]),
      labs.length
        ? el('table', { cls: 'tbl stack' }, [
            el(
              'tbody',
              null,
              labs.map((l) =>
                el('tr', { cls: 'click', 'data-act': 'labdossier', 'data-id': l.id, tabindex: '0' }, [
                  el('td', { cls: 'wide' }, [
                    el('strong', { style: { fontWeight: '500' }, text: l.name }),
                    el('div', { cls: 'muted', style: { fontSize: '14px' }, text: l.focus }),
                  ]),
                  el('td', { cls: 'num', text: state.thinkerWatch[l.id].score + ' / 100' }),
                  el('td', { cls: 'r' }, [
                    el('button', {
                      cls: 'btn',
                      type: 'button',
                      'data-act': 'labdossier',
                      'data-id': l.id,
                      text: 'Read',
                    }),
                  ]),
                ])
              )
            ),
          ])
        : el('p', {
            cls: 'desc',
            text: 'No thinker dossiers saved yet. Visit Frameworks to bookmark theorists you follow.',
          }),
    ];
  }

  VIEWS['/saved'] = () => {
    const tab = state.ui.savedTab || 'saved';
    const posts = activePosts();
    return [
      el('section', { cls: 'row rfi-head' }, [
        el('div', { cls: 'c s5' }, [
          el('h1', {
            cls: 'lead rv',
            text: `${state.savedIds.length} essays saved. ${state.readIds.length} read.`,
          }),
          el('p', {
            cls: 'sub rv',
            style: { '--i': '1' },
            text: 'Your personal psychoanalytic reading queue, history, and printable study digest stored locally in this browser.',
          }),
          el('div', { cls: 'toolbar rv', style: { '--i': '2' } }, [
            el(
              'div',
              { cls: 'seg', role: 'group', 'aria-label': 'Reading list filter' },
              (
                [
                  ['saved', `Saved ${state.savedIds.length}`],
                  ['read', `History ${state.readIds.length}`],
                  ['rec', `Recommended ${state.recommendedIds.length}`],
                  ['all', `All ${posts.length}`],
                ] as Array<[string, string]>
              ).map((t) =>
                el('button', {
                  type: 'button',
                  cls: 'btn' + (tab === t[0] ? ' on' : ''),
                  'data-act': 'savedtab',
                  'data-f': t[0],
                  text: t[1],
                })
              )
            ),
            el('button', { cls: 'go', type: 'button', 'data-act': 'print' }, [
              el('span', { text: 'Print reading digest' }),
              el('span', { cls: 'arr' }, [arrowSvg()]),
            ]),
          ]),
        ]),
        el('div', { cls: 'c s3 media' }, [
          photoImg(GENERATED_PLATES[3].imageUrl, GENERATED_PLATES[3].caption, true),
        ]),
      ]),
      el('section', { cls: 'row' }, [el('div', { cls: 'c s8 print-log', id: 'saved-table' }, savedListNodes())]),
      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s4', id: 'saved-labs' }, savedDossiersNodes()),
        el('div', { cls: 'c s4', id: 'saved-nl' }, newsletterCardNodes()),
      ]),
    ];
  };

  function refreshSaved() {
    render(true);
  }

  /* ================= VIEW 5: Full-Page Long-Form Essay Spread (#/article/<id>) ================= */
  const cloudCommentCache = new Map<string, CommentItem[]>();

  VIEWS['/article'] = (id) => {
    const posts = activePosts();
    const st = (id ? postById(id) : null) || posts[0];
    markRead(st.id);
    const saved = isSaved(st.id);
    const rec = isRec(st.id);

    const factsKids: HTMLElement[] = [];
    (st.facts || []).forEach((f) => {
      factsKids.push(el('dt', { text: f[0] }), el('dd', { text: f[1] }));
    });
    factsKids.push(el('dt', { text: 'Author' }), el('dd', { text: `${st.authorName} — ${st.authorRole}` }));
    factsKids.push(
      el('dt', { text: 'Published' }),
      el('dd', { text: `${fd(st.publishedDate)} · ${st.readMin} min read · ${st.words.toLocaleString('en-US')} words` })
    );

    const comments = st.source === 'cloud' ? cloudCommentCache.get(st.id) || [] : st.comments || [];
    if (st.source === 'cloud' && !cloudCommentCache.has(st.id)) {
      loadPostComments(st.id)
        .then((loaded) => {
          cloudCommentCache.set(st.id, loaded);
          const listEl = document.getElementById('art-comments-box');
          if (listEl) setNodes(listEl, renderCommentsInner(st, loaded));
        })
        .catch(() => {
          /* surfaced by handleFirestoreError */
        });
    }

    const sec2Paras = st.sec2Body && st.sec2Body.length ? st.sec2Body : st.body.slice(1);
    const sec3Paras =
      st.sec3Body && st.sec3Body.length
        ? st.sec3Body
        : [
            `Clinical and theoretical work within the ${getCategory(st.category).name.toLowerCase()} tradition continues to test these formulations inside contemporary consulting rooms.`,
          ];

    const related = posts
      .filter((x) => x.id !== st.id && x.category === st.category)
      .concat(posts.filter((x) => x.id !== st.id && x.category !== st.category))
      .slice(0, 4);

    return [
      el('section', { cls: 'row rails' }, [
        el('div', { cls: 'c rail rail-e' }),
        el('article', { cls: 'c print-log' }, [
          el('div', { cls: 'art-wrap' }, [
            el(
              'div',
              {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  marginBottom: '22px',
                  flexWrap: 'wrap',
                },
              },
              [
                el('a', {
                  href: lastNonArticle || '#/',
                  cls: 'mono',
                  text: `← Back to ${lastNonArticle === '#/latest' ? 'Essays' : lastNonArticle === '#/saved' ? 'Saved' : 'Front Page'}`,
                }),
                el('span', {
                  cls: 'mono',
                  text: `${getCategory(st.category).name} · ${st.journalContext} · ${st.status}`,
                }),
              ]
            ),
            el('h1', { cls: 'lead', style: { maxWidth: 'none' }, text: st.headline }),
            el('p', { cls: 'sub', style: { maxWidth: 'none' }, text: st.deck }),
            el('div', { cls: 'art-bar' }, [
              el('div', null, [
                el('div', { style: { fontWeight: '500' }, text: `${st.authorName} · ${st.authorRole}` }),
                el('div', {
                  cls: 'mono',
                  text: `${fd(st.publishedDate)} · ${st.readMin} min read · ${st.words.toLocaleString('en-US')} words`,
                }),
              ]),
              el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
                authState.isAdmin
                  ? el('button', {
                      cls: 'btn',
                      type: 'button',
                      'data-act': 'editpost',
                      'data-id': st.id,
                      text: 'Edit essay & images',
                    })
                  : null,
                el('button', {
                  cls: 'btn' + (saved ? ' on' : ''),
                  type: 'button',
                  'data-act': 'artsave',
                  'data-id': st.id,
                  text: saved ? `Saved (${st.saves})` : `Save (${st.saves})`,
                }),
                el('button', {
                  cls: 'btn' + (rec ? ' on' : ''),
                  type: 'button',
                  'data-act': 'artrec',
                  'data-id': st.id,
                  text: rec ? `Recommended (${st.recs})` : `Recommend (${st.recs})`,
                }),
                el('button', { cls: 'btn', type: 'button', 'data-act': 'copyshare', 'data-id': st.id, text: 'Copy link' }),
                el('button', { cls: 'btn', type: 'button', 'data-act': 'print', text: 'Print' }),
              ]),
            ]),
            el('div', { cls: 'lead-photo' }, [photoImg(st.heroImage, st.heroCaption || st.headline, true)]),
            el('p', { cls: 'art-cap', text: st.heroCaption || st.headline }),
            st.galleryImages && st.galleryImages.length
              ? el(
                  'div',
                  { className: 'art-gallery' },
                  st.galleryImages.map((g, idx) =>
                    el(
                      'div',
                      {
                        cls: 'art-gallery-item',
                        'data-act': 'zoomimg',
                        'data-src': g,
                        'data-cap': `${st.headline} — Plate ${idx + 2}`,
                      },
                      [photoImg(g, `Accompanying plate ${idx + 2} for ${st.headline}`, true)]
                    )
                  )
                )
              : null,
          ]),
        ]),
        el('div', { cls: 'c rail rail-e' }),
      ]),

      el(
        'section',
        { cls: 'row art-3' },
        st.brief.slice(0, 3).map((item, idx) =>
          el('div', { cls: 'c tight' }, [
            el('span', { cls: 'lbl', text: 'Key thesis · 0' + (idx + 1) }),
            el('h2', { cls: 'art-brief-h', text: item[0] }),
            el('p', { cls: 'desc', style: { marginTop: '0', fontSize: '15.5px' }, text: item[1] }),
          ])
        )
      ),

      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s5' }, [
          el('span', { cls: 'lbl', text: 'The essay' }),
          el('div', { cls: 'art-prose' }, st.body.map((p) => el('p', { text: p }))),
        ]),
        el('aside', { cls: 'c s3' }, [
          el('span', { cls: 'lbl', text: 'In the margin' }),
          el('blockquote', { cls: 'art-quote' }, [
            el('span', { text: `“${(st.quote || st.deck).replace(/^“|”$/g, '')}”` }),
            el('cite', { text: st.quoteBy || st.authorName }),
          ]),
          el('div', { cls: 'art-note' }, [
            el('span', { cls: 'lbl', text: 'Archival note' }),
            el('p', { style: { margin: '0' }, text: st.fieldNote }),
          ]),
        ]),
      ]),

      el(
        'section',
        { cls: 'row art-3' },
        st.metrics.slice(0, 3).map((m) =>
          el('div', { cls: 'c tight' }, [
            el('span', { cls: 'fig', text: m[0] }),
            el('span', { cls: 'lbl', style: { marginTop: '14px' }, text: m[1] }),
            el('p', { cls: 'desc', style: { marginTop: '0', fontSize: '15px' }, text: m[2] }),
          ])
        )
      ),

      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s4' }, [
          el('span', { cls: 'lbl', text: 'Part I · Clinical & theoretical frame' }),
          el('h2', { cls: 'art-h2', text: st.sec2Title }),
          el('div', { cls: 'art-prose' }, sec2Paras.map((p) => el('p', { text: p }))),
        ]),
        el('div', { cls: 'c s4' }, [
          el('span', { cls: 'lbl', text: 'Part II · Implications' }),
          el('h2', { cls: 'art-h2', text: st.sec3Title }),
          el('div', { cls: 'art-prose' }, sec3Paras.map((p) => el('p', { text: p }))),
        ]),
      ]),

      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s8 art-banner' }, [
          el('span', { cls: 'lbl', text: 'Closing reflection' }),
          el('p', { text: st.callout || `“${st.headline}”` }),
        ]),
      ]),

      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s3' }, [
          el('h2', { cls: 'h3', text: 'Index & bibliography' }),
          el('dl', { cls: 'dl', style: { marginTop: '16px' } }, factsKids),
          el('div', { cls: 'art-note', style: { borderTop: '0', paddingTop: '0', marginTop: '20px' } }, [
            el('span', { cls: 'lbl', text: 'School focus' }),
            el('p', { style: { margin: '0' }, text: `${st.authorName} writes on ${getCategory(st.category).desc.toLowerCase()}.` }),
          ]),
        ]),
        el('div', { cls: 'c s5', id: 'art-comments-box' }, renderCommentsInner(st, comments)),
      ]),

      el('section', { cls: 'row' }, [
        el('div', { cls: 'c s8 tight' }, [el('span', { cls: 'lbl', style: { marginBottom: '0' }, text: 'Further reading' })]),
      ]),
      el('section', { cls: 'row' }, related.map((rs) => storyTextCardNode(rs))),
    ];
  };

  function renderCommentsInner(st: EssayPost, comments: CommentItem[]): ChildInput {
    const commentItems = comments.map((cm) =>
      el('li', null, [
        el('div', { cls: 'who', text: cm.by }),
        el('div', { text: cm.text }),
      ])
    );
    const needsSignInForCloud = st.source === 'cloud' && !authState.user;

    return [
      el('h2', { cls: 'h3', text: `Reader seminar (${comments.length})` }),
      commentItems.length
        ? el('ul', { cls: 'thread' }, commentItems)
        : el('p', {
            style: { marginTop: '14px' },
            text: 'No responses yet. Contribute a clinical observation or theoretical question below.',
          }),
      needsSignInForCloud
        ? el('div', { cls: 'admin-box', style: { marginTop: '20px' } }, [
            el('p', {
              style: { margin: '0 0 12px', fontSize: '16px' },
              text: 'Sign in with Google to publish a verified comment to this essay.',
            }),
            el('button', { cls: 'btn on', type: 'button', 'data-act': 'googlesignin', text: 'Sign in with Google' }),
          ])
        : [
            el('label', { cls: 'fld', style: { marginTop: '20px' } }, [
              el('span', { cls: 'lbl', text: 'Add a response' }),
              el('textarea', {
                cls: 'ta',
                id: 'story-cm',
                placeholder: 'Share clinical reflections, textual references, or a question...',
              }),
            ]),
            el('div', { cls: 'dr-actions' }, [
              el('button', { cls: 'btn on', type: 'button', 'data-act': 'postcm', 'data-id': st.id, text: 'Post response' }),
            ]),
          ],
    ];
  }

  /* ================= drawers & modals ================= */
  const drawer = document.getElementById('drawer') as HTMLElement;
  const veil = document.getElementById('veil') as HTMLElement;
  const modal = document.getElementById('modal') as HTMLElement;
  let lastFocus: Element | null = null;

  function openDrawer(nodes: ChildInput, left = false) {
    lastFocus = document.activeElement;
    drawer.className = 'drawer' + (left ? ' left' : '');
    setNodes(drawer, nodes);
    void drawer.offsetWidth;
    drawer.classList.add('on');
    veil.classList.add('on');
    drawer.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      const f = drawer.querySelector('button, textarea, input') as HTMLElement | null;
      if (f) f.focus({ preventScroll: true });
    }, 60);
  }

  function openModal(nodes: ChildInput) {
    lastFocus = document.activeElement;
    setNodes(modal, [
      el('div', { cls: 'modal-frame' }, [
        el('div', { cls: 'ml' }),
        el('div', { cls: 'modal-body' }, [el('div', { cls: 'wip' }, nodes)]),
        el('div', { cls: 'mr' }),
      ]),
    ]);
    modal.scrollTop = 0;
    void modal.offsetWidth;
    modal.classList.add('on');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      const f = modal.querySelector('input, textarea, button') as HTMLElement | null;
      if (f) f.focus({ preventScroll: true });
    }, 100);
  }

  function closeAll(silent = false) {
    closeMenus();
    const had = drawer.classList.contains('on') || modal.classList.contains('on');
    drawer.classList.remove('on');
    veil.classList.remove('on');
    drawer.setAttribute('aria-hidden', 'true');
    modal.classList.remove('on');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (had && !silent && lastFocus && (lastFocus as HTMLElement).focus) {
      try {
        (lastFocus as HTMLElement).focus({ preventScroll: true });
      } catch {
        /* noop */
      }
    }
  }
  veil.addEventListener('click', () => closeAll());

  function openThinkerDrawer(id: string) {
    const l = getThinker(id);
    const w = state.thinkerWatch[id];
    const audit = thinkerAuditState(id);
    const related = activePosts().filter((s) => s.category === l.category).slice(0, 4);

    openDrawer(
      [
        el('div', { cls: 'dr-top' }, [
          el('span', { cls: 'idc', text: `Thinker Dossier · ${l.id}` }),
          el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close panel' }),
        ]),
        el('h2', { cls: 'dr-h', text: l.name }),
        el('p', { cls: 'q', text: l.summary }),
        el('dl', { cls: 'dl' }, [
          el('dt', { text: 'School' }),
          el('dd', { text: getCategory(l.category).name }),
          el('dt', { text: 'Core focus' }),
          el('dd', { text: l.focus }),
          el('dt', { text: 'Citations' }),
          el('dd', { text: String(l.citations) }),
          el('dt', { text: 'Relevance' }),
          el('dd', { text: `${w.score} / 100` }),
          el('dt', { text: 'Archive' }),
          el('dd', { text: audit.state }),
        ]),
        el('div', { cls: 'blk' }, [
          el('h3', { cls: 'h3', text: 'Related essays' }),
          el(
            'ul',
            { cls: 'thread' },
            related.map((s) =>
              el('li', { style: { cursor: 'pointer' }, 'data-act': 'openstory', 'data-id': s.id }, [
                el('div', { cls: 'who', text: `${fd(s.publishedDate)} · ${getCategory(s.category).name}` }),
                el('div', { style: { textDecoration: 'underline' }, text: s.headline }),
              ])
            )
          ),
        ]),
      ],
      false
    );
  }

  function openAuditDrawer(id: string) {
    const l = getThinker(id);
    const t = state.transparency[id];
    openDrawer(
      [
        el('div', { cls: 'dr-top' }, [
          el('span', { cls: 'idc', text: `Archive Status · ${l.id}` }),
          el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close panel' }),
        ]),
        el('h2', { cls: 'dr-h', text: l.name }),
        el('p', { cls: 'q', text: 'Update bibliographic and case-archive completeness verified by the editorial desk.' }),
        el(
          'div',
          { cls: 'grid-f', style: { marginTop: '24px' } },
          TRANSP_COLS.map((c) =>
            el('div', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: c[1] }),
              selNode('pick', ['Verified', 'Partial', 'Missing'], t[c[0]], 'full', { 'data-audit': String(c[0]) }),
            ])
          )
        ),
        el('div', { cls: 'dr-actions', style: { marginTop: '26px' } }, [
          el('button', { cls: 'btn on lg', type: 'button', 'data-act': 'auditsave', 'data-id': id, text: 'Save status' }),
          el('button', { cls: 'btn lg', type: 'button', 'data-act': 'close', text: 'Cancel' }),
        ]),
      ],
      true
    );
  }

  function openPlateModal(plate: MediaPlate) {
    openModal([
      el('div', { cls: 'm-top' }, [
        el('div', null, [
          el('span', { cls: 'lbl', text: `${getCategory(plate.category).name} · Visual Plate` }),
          el('h2', { cls: 'lead2', text: plate.title }),
        ]),
        el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
      ]),
      el('div', { cls: 'lead-photo', style: { aspectRatio: '16 / 10' } }, [
        photoImg(plate.imageUrl, plate.title, true),
      ]),
      el('p', { cls: 'sub', style: { marginTop: '14px' }, text: plate.caption }),
    ]);
  }

  function openSubModal() {
    openModal([
      el('div', { cls: 'm-top' }, [
        el('h2', { cls: 'lead2' }, ['Subscribe to ', brandWordmark()]),
        el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
      ]),
      el('p', {
        cls: 'sub',
        style: { marginTop: '0', marginBottom: '24px' },
        text: 'Receive weekly psychoanalytic essays, clinical reflections, and new archival plates. Preferences stored locally in this browser.',
      }),
      el('div', { cls: 'form2' }, [
        el('label', { cls: 'fld wide' }, [
          el('span', { cls: 'lbl', text: 'Email address' }),
          el('input', {
            cls: 'inp',
            id: 'm-nl-email',
            type: 'email',
            placeholder: 'reader@domain.example',
            value: state.newsletter ? state.newsletter.email : '',
          }),
        ]),
        el('div', { cls: 'fld' }, [
          el('span', { cls: 'lbl', text: 'Primary school' }),
          selNode(
            'pick',
            ['All Schools', 'Freudian', 'Lacanian', 'Object Relations', 'Dream-Work', 'Clinical & Culture'],
            state.newsletter ? state.newsletter.beat : 'All Schools',
            'full',
            { id: 'm-nl-beat' }
          ),
        ]),
        el('div', { cls: 'fld' }, [
          el('span', { cls: 'lbl', text: 'Cadence' }),
          selNode(
            'pick',
            ['Weekly Sunday', 'Bi-weekly Monograph', 'New Issue Alerts'],
            state.newsletter ? state.newsletter.freq : 'Weekly Sunday',
            'full',
            { id: 'm-nl-freq' }
          ),
        ]),
      ]),
      el('div', { cls: 'm-actions' }, [
        state.newsletter
          ? el('button', { cls: 'btn', type: 'button', 'data-act': 'unsub', text: 'Unsubscribe' })
          : el('span', { cls: 'muted', text: 'Free · Independent · Zero tracking.' }),
        el('button', { cls: 'go', type: 'button', 'data-act': 'submodalsave' }, [
          el('span', { text: state.newsletter ? 'Update subscription' : 'Subscribe free' }),
          el('span', { cls: 'arr' }, [arrowSvg()]),
        ]),
      ]),
    ]);
  }

  /* ================= ADMINISTRATOR STUDIO MODAL ================= */
  type AdminTab = 'posts' | 'compose' | 'media' | 'access';
  let adminTab: AdminTab = 'posts';
  let adminPostFilter: 'all' | 'published' | 'draft' = 'all';
  let adminPostQuery = '';
  let editingPostId: string | null = null;
  let editingMediaId: string | null = null;
  let draftHeroUrl = GENERATED_PLATES[0].imageUrl;
  let draftGalleryUrls: string[] = [];

  function renderAdminPostsTableNodes(): ChildInput {
    const q = adminPostQuery.trim().toLowerCase();
    const all = activePosts().filter((st) => {
      if (adminPostFilter === 'published' && !st.published) return false;
      if (adminPostFilter === 'draft' && st.published) return false;
      if (q) {
        const hay = `${st.headline} ${st.deck} ${st.authorName} ${st.category} ${st.status}`.toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    if (!all.length) {
      return [el('p', { cls: 'empty', text: 'No posts match this filter.' })];
    }

    return [
      el('div', { cls: 'adm-posts-list' }, all.map((st) => {
        const imgCount = 1 + (st.galleryImages ? st.galleryImages.length : 0);
        return el('div', { cls: 'adm-post-row' }, [
          el('div', { cls: 'adm-post-thumb' }, [photoImg(st.heroImage, st.headline, true)]),
          el('div', { cls: 'adm-post-info' }, [
            el('div', { cls: 'adm-status-row' }, [
              el('span', { cls: 'crit', text: st.published ? 'Published' : 'Draft' }),
              st.featuredOnHome ? el('span', { cls: 'mono', text: 'On Front Page' }) : null,
              el('span', { cls: 'mono', text: st.source === 'cloud' ? 'Cloud Saved' : 'Starter Essay' }),
              el('span', { cls: 'mono', text: `${getCategory(st.category).name} · ${imgCount} ${imgCount === 1 ? 'image' : 'images'}` }),
            ]),
            el('h3', { cls: 'adm-post-title', text: st.headline }),
            el('p', { cls: 'adm-post-meta', text: `${st.authorName} · ${fd(st.publishedDate)} · ${st.readMin} min` }),
          ]),
          el('div', { cls: 'adm-post-actions' }, [
            el('button', {
              type: 'button',
              cls: 'btn on',
              'data-act': 'editpost',
              'data-id': st.id,
              text: 'Edit Post & Images',
            }),
            el('button', {
              type: 'button',
              cls: 'btn',
              'data-act': 'togglepostpub',
              'data-id': st.id,
              'data-next': String(!st.published),
              text: st.published ? 'Unpublish' : 'Publish',
            }),
            el('button', {
              type: 'button',
              cls: 'btn',
              'data-act': 'toggleposthome',
              'data-id': st.id,
              'data-next': String(!st.featuredOnHome),
              text: st.featuredOnHome ? 'Remove Home' : 'Feature Home',
            }),
            el('button', {
              type: 'button',
              cls: 'btn',
              'data-act': 'openpostfromadmin',
              'data-id': st.id,
              text: 'View',
            }),
            st.source === 'cloud'
              ? el('button', {
                  type: 'button',
                  cls: 'btn',
                  'data-act': 'deletecloudpost',
                  'data-id': st.id,
                  text: 'Delete',
                })
              : null,
          ]),
        ]);
      })),
    ];
  }

  function renderGalleryListNodes(): ChildInput {
    if (!draftGalleryUrls.length) {
      return [
        el('p', {
          cls: 'muted',
          style: { margin: '10px 0 0', fontSize: '14px' },
          text: 'No additional gallery images attached yet. Upload, paste a URL, or pick from the Image Library above.',
        }),
      ];
    }
    return [
      el(
        'div',
        { cls: 'gallery-chips', id: 'adm-gal-list' },
        draftGalleryUrls.map((g, idx) =>
          el('div', { cls: 'adm-gal-card' }, [
            el('div', { cls: 'adm-gal-thumb' }, [photoImg(g, `Gallery plate ${idx + 1}`, true)]),
            el('div', { cls: 'adm-gal-meta' }, [
              el('span', { cls: 'mono', text: `Gallery Image ${idx + 1}` }),
              el('div', { cls: 'adm-gal-btns' }, [
                el('label', { cls: 'btn' }, [
                  el('span', { text: 'Replace' }),
                  el('input', {
                    type: 'file',
                    accept: 'image/*',
                    style: { display: 'none' },
                    onChange: (ev: Event) => handleGalleryReplaceUpload(ev, idx),
                  }),
                ]),
                idx > 0
                  ? el('button', {
                      type: 'button',
                      cls: 'btn',
                      'data-act': 'movegal',
                      'data-idx': String(idx),
                      'data-dir': '-1',
                      'aria-label': 'Move image earlier',
                      text: '←',
                    })
                  : null,
                idx < draftGalleryUrls.length - 1
                  ? el('button', {
                      type: 'button',
                      cls: 'btn',
                      'data-act': 'movegal',
                      'data-idx': String(idx),
                      'data-dir': '1',
                      'aria-label': 'Move image later',
                      text: '→',
                    })
                  : null,
                el('button', {
                  type: 'button',
                  cls: 'btn',
                  'data-act': 'rmgal',
                  'data-idx': String(idx),
                  text: 'Remove',
                }),
              ]),
            ]),
          ])
        )
      ),
    ];
  }

  function refreshGalleryBoxInPlace() {
    const countEl = document.getElementById('adm-gal-count');
    if (countEl) countEl.textContent = `Additional post gallery images (${draftGalleryUrls.length} / 6)`;
    const wrap = document.getElementById('adm-gal-list-wrap');
    if (wrap) setNodes(wrap, renderGalleryListNodes());
  }

  function openAdminModal(initialTab?: AdminTab, postToEditId?: string | null) {
    if (initialTab) adminTab = initialTab;
    if (postToEditId === null) {
      editingPostId = null;
      draftHeroUrl = GENERATED_PLATES[0].imageUrl;
      draftGalleryUrls = [];
    } else if (typeof postToEditId === 'string') {
      editingPostId = postToEditId;
      const found = activePosts().find((p) => p.id === postToEditId);
      if (found) {
        draftHeroUrl = found.heroImage;
        draftGalleryUrls = [...(found.galleryImages || [])];
      }
    } else if (!editingPostId) {
      draftHeroUrl = GENERATED_PLATES[0].imageUrl;
      draftGalleryUrls = [];
    }

    if (!authState.user) {
      openModal([
        el('div', { cls: 'm-top' }, [
          el('div', null, [
            el('span', { cls: 'lbl', text: 'Administrator Access' }),
            el('h2', { cls: 'lead2' }, ['Sign in to ', brandWordmark(), ' Studio']),
          ]),
          el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
        ]),
        el('div', { cls: 'admin-box' }, [
          el('p', {
            cls: 'sub',
            style: { marginTop: '0' },
            text: `Sign in with your Google administrator account (${ADMIN_EMAIL}) to view all posts, edit essays and images anytime, and manage the Visual Archive.`,
          }),
          el('div', { cls: 'dr-actions', style: { marginTop: '24px' } }, [
            el('button', { cls: 'go', type: 'button', 'data-act': 'googlesignin' }, [
              el('span', { text: 'Sign in with Google' }),
              el('span', { cls: 'arr' }, [arrowSvg()]),
            ]),
          ]),
        ]),
      ]);
      return;
    }

    if (!authState.isAdmin) {
      openModal([
        el('div', { cls: 'm-top' }, [
          el('div', null, [
            el('span', { cls: 'lbl', text: 'Signed-in Reader Account' }),
            el('h2', { cls: 'lead2', text: authState.user.displayName || authState.user.email || 'Signed in' }),
          ]),
          el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
        ]),
        el('div', { cls: 'admin-box' }, [
          el('p', {
            cls: 'sub',
            style: { marginTop: '0' },
            text: `Signed in as ${authState.user.email}. You have verified reader access to post comments on published essays. Administrator publishing is restricted to ${ADMIN_EMAIL} or accounts added by an administrator.`,
          }),
          el('p', {
            cls: 'mono',
            style: { marginTop: '14px' },
            text: `Your UID: ${authState.user.uid}`,
          }),
          el('div', { cls: 'dr-actions', style: { marginTop: '22px' } }, [
            el('button', { cls: 'btn', type: 'button', 'data-act': 'googlesignout', text: 'Sign out' }),
            el('button', { cls: 'btn', type: 'button', 'data-act': 'googlesignin', text: 'Switch Google account' }),
          ]),
        ]),
      ]);
      return;
    }

    const allPosts = activePosts();
    const editingPost = editingPostId ? allPosts.find((p) => p.id === editingPostId) || null : null;
    const allPlates = getAllMediaPlates();
    const editingPlate = editingMediaId ? allPlates.find((p) => p.id === editingMediaId) || null : null;

    const bodyNodes: ChildInput[] = [
      el('div', { cls: 'm-top' }, [
        el('div', null, [
          el('span', { cls: 'lbl', text: `Administrator Studio · ${authState.user.email}` }),
          el('h2', { cls: 'lead2' }, [brandWordmark(), ' Editorial Desk']),
        ]),
        el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
          el('button', { cls: 'btn', type: 'button', 'data-act': 'googlesignout', text: 'Sign out' }),
          el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
        ]),
      ]),
      el('div', { cls: 'admin-tabs' }, [
        el('button', {
          type: 'button',
          cls: 'btn' + (adminTab === 'posts' ? ' on' : ''),
          'data-act': 'admintab',
          'data-tab': 'posts',
          text: `All Posts (${allPosts.length})`,
        }),
        el('button', {
          type: 'button',
          cls: 'btn' + (adminTab === 'compose' ? ' on' : ''),
          'data-act': 'admintab',
          'data-tab': 'compose',
          text: editingPost ? `Editing: ${editingPost.headline.slice(0, 24)}…` : '+ Write Essay',
        }),
        el('button', {
          type: 'button',
          cls: 'btn' + (adminTab === 'media' ? ' on' : ''),
          'data-act': 'admintab',
          'data-tab': 'media',
          text: `Image Library (${allPlates.length})`,
        }),
        el('button', {
          type: 'button',
          cls: 'btn' + (adminTab === 'access' ? ' on' : ''),
          'data-act': 'admintab',
          'data-tab': 'access',
          text: 'Sync & Access',
        }),
      ]),
    ];

    if (adminTab === 'posts') {
      const pubCount = allPosts.filter((p) => p.published).length;
      const draftCount = allPosts.length - pubCount;
      const hasUnsyncedSeeds = allPosts.some((p) => p.source === 'seed');

      bodyNodes.push(
        el('div', { cls: 'admin-box' }, [
          el('div', { cls: 'adm-posts-toolbar' }, [
            el('div', { cls: 'seg', role: 'group', 'aria-label': 'Filter admin posts' }, [
              el('button', {
                type: 'button',
                cls: 'btn' + (adminPostFilter === 'all' ? ' on' : ''),
                'data-act': 'admpostfilter',
                'data-f': 'all',
                text: `All (${allPosts.length})`,
              }),
              el('button', {
                type: 'button',
                cls: 'btn' + (adminPostFilter === 'published' ? ' on' : ''),
                'data-act': 'admpostfilter',
                'data-f': 'published',
                text: `Published (${pubCount})`,
              }),
              el('button', {
                type: 'button',
                cls: 'btn' + (adminPostFilter === 'draft' ? ' on' : ''),
                'data-act': 'admpostfilter',
                'data-f': 'draft',
                text: `Drafts (${draftCount})`,
              }),
            ]),
            el('input', {
              cls: 'inp',
              id: 'adm-posts-q',
              type: 'search',
              placeholder: 'Search posts by title, author, or category…',
              value: adminPostQuery,
              style: { maxWidth: '280px', padding: '7px 10px', fontSize: '15px' },
            }),
            el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginLeft: 'auto' } }, [
              hasUnsyncedSeeds
                ? el('button', {
                    type: 'button',
                    cls: 'btn',
                    'data-act': 'syncseeds',
                    text: 'Sync starter essays',
                  })
                : null,
              el('button', {
                type: 'button',
                cls: 'btn on',
                'data-act': 'newstory',
                text: '+ Write New Essay',
              }),
            ]),
          ]),
        ]),
        el('div', { id: 'adm-posts-table' }, renderAdminPostsTableNodes())
      );
    } else if (adminTab === 'compose') {
      const postOptions: Array<[string, string]> = [
        ['__new__', '+ Write a brand-new essay'],
        ...allPosts.map((p): [string, string] => [
          p.id,
          `${p.published ? 'Live' : 'Draft'} · ${p.headline.slice(0, 56)}`,
        ]),
      ];
      const editorBodyText = editingPost
        ? editingPost.source === 'seed'
          ? [...editingPost.body, ...editingPost.sec2Body, ...editingPost.sec3Body].join('\n\n')
          : editingPost.body.join('\n\n')
        : '';

      bodyNodes.push(
        el('div', { cls: 'admin-box' }, [
          el('div', { cls: 'form2', style: { alignItems: 'end' } }, [
            el('div', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: 'Switch post to edit or create new' }),
              selNode('adminpostpick', postOptions, editingPostId || '__new__', 'full', { id: 'adm-post-pick' }),
            ]),
            el('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' } }, [
              el('button', {
                type: 'button',
                cls: 'btn',
                'data-act': 'admintab',
                'data-tab': 'posts',
                text: '← All Posts',
              }),
              editingPost
                ? el('button', {
                    type: 'button',
                    cls: 'btn',
                    'data-act': 'openpostfromadmin',
                    'data-id': editingPost.id,
                    text: 'View essay',
                  })
                : null,
              editingPost && editingPost.source === 'cloud'
                ? el('button', {
                    type: 'button',
                    cls: 'btn',
                    'data-act': 'deletecloudpost',
                    'data-id': editingPost.id,
                    text: 'Delete essay',
                  })
                : null,
            ]),
          ]),
        ]),
        el('div', { cls: 'form2' }, [
          el('label', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Essay headline' }),
            el('input', {
              cls: 'inp',
              id: 'adm-title',
              placeholder: 'e.g. Listening for the slip: clinical notes on free association',
              value: editingPost ? editingPost.headline : '',
            }),
          ]),
          el('label', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Subtitle / deck' }),
            el('input', {
              cls: 'inp',
              id: 'adm-deck',
              placeholder: 'One concise paragraph framing the psychoanalytic inquiry',
              value: editingPost ? editingPost.deck : '',
            }),
          ]),
          el('div', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'School / Category' }),
            selNode(
              'pick',
              CATEGORIES.map((c): [string, string] => [c.id, c.name]),
              editingPost ? editingPost.category : 'clinical',
              'full',
              { id: 'adm-cat' }
            ),
          ]),
          el('div', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Format' }),
            selNode(
              'pick',
              ['Essay', 'Case Note', 'Symposium', 'Monograph'],
              editingPost ? editingPost.status : 'Essay',
              'full',
              { id: 'adm-status' }
            ),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Author name' }),
            el('input', {
              cls: 'inp',
              id: 'adm-author',
              value: editingPost ? editingPost.authorName : authState.user.displayName || 'Dr. Clara Weiss',
            }),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Author role / affiliation' }),
            el('input', {
              cls: 'inp',
              id: 'adm-role',
              value: editingPost ? editingPost.authorRole : 'Psychoanalyst & Editor',
            }),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Journal context' }),
            el('input', {
              cls: 'inp',
              id: 'adm-ctx',
              value: editingPost ? editingPost.journalContext : 'Clinical Frame',
            }),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Publication date' }),
            el('input', {
              cls: 'inp',
              id: 'adm-date',
              type: 'date',
              value: editingPost ? editingPost.publishedDate : iso(TODAY),
            }),
          ]),
          /* Lead Image Upload + Picker */
          el('div', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Lead image (upload replacement file, paste URL, or pick from archive)' }),
            el('div', { cls: 'upload-zone' }, [
              el('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' } }, [
                el('div', { style: { width: '128px', height: '84px', border: '1px solid var(--ink)', overflow: 'hidden', flexShrink: '0' } }, [
                  photoImg(draftHeroUrl, 'Lead image preview', true),
                ]),
                el('div', { style: { flex: '1', minWidth: '220px', display: 'grid', gap: '8px' } }, [
                  el('input', {
                    cls: 'inp',
                    id: 'adm-hero-url',
                    placeholder: 'Paste image URL or upload below',
                    value: draftHeroUrl,
                    onInput: (ev: Event) => {
                      const val = (ev.target as HTMLInputElement).value.trim();
                      if (val) {
                        draftHeroUrl = val;
                        const preview = $('.upload-zone img') as HTMLImageElement | null;
                        if (preview) preview.src = resolveImageSrc(val);
                      }
                    },
                  }),
                  el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' } }, [
                    el('label', { cls: 'btn' }, [
                      el('span', { text: 'Upload lead image' }),
                      el('input', {
                        type: 'file',
                        accept: 'image/*',
                        style: { display: 'none' },
                        id: 'adm-hero-file',
                        onChange: (ev: Event) => handleHeroFileUpload(ev),
                      }),
                    ]),
                    selNode(
                      'heropick',
                      allPlates.map((p): [string, string] => [
                        p.source === 'cloud' && p.imageUrl.length > 1400 ? `media:${p.id}` : p.imageUrl,
                        `Archive: ${p.title}`,
                      ]),
                      draftHeroUrl,
                      '',
                      { id: 'adm-hero-pick' }
                    ),
                  ]),
                ]),
              ]),
            ]),
          ]),
          el('label', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Lead image caption' }),
            el('input', {
              cls: 'inp',
              id: 'adm-hero-cap',
              placeholder: 'Quiet morning light in the consulting room.',
              value: editingPost ? editingPost.heroCaption : '',
            }),
          ]),
          /* Additional Gallery Images */
          el('div', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', id: 'adm-gal-count', text: `Additional post gallery images (${draftGalleryUrls.length} / 6)` }),
            el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' } }, [
              el('label', { cls: 'btn' }, [
                el('span', { text: '+ Upload gallery image' }),
                el('input', {
                  type: 'file',
                  accept: 'image/*',
                  style: { display: 'none' },
                  onChange: (ev: Event) => handleGalleryFileUpload(ev),
                }),
              ]),
              selNode(
                'galpick',
                [
                  ['', 'Add from Image Library…'],
                  ...allPlates.map((p): [string, string] => [
                    p.source === 'cloud' && p.imageUrl.length > 1400 ? `media:${p.id}` : p.imageUrl,
                    p.title,
                  ]),
                ],
                '',
                '',
                { id: 'adm-gal-pick' }
              ),
              el('input', {
                cls: 'inp',
                id: 'adm-gal-url',
                style: { maxWidth: '280px' },
                placeholder: 'Or paste image URL and click Add',
              }),
              el('button', { type: 'button', cls: 'btn', 'data-act': 'addgalurl', text: 'Add URL' }),
            ]),
            el('div', { id: 'adm-gal-list-wrap' }, renderGalleryListNodes()),
          ]),
          el('label', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Essay body (separate paragraphs with a blank line)' }),
            el('textarea', {
              cls: 'ta',
              style: { minHeight: '220px' },
              id: 'adm-body',
              placeholder: 'Write your psychoanalytic essay paragraphs here...',
              value: editorBodyText,
            }),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Pull quote (optional)' }),
            el('input', {
              cls: 'inp',
              id: 'adm-quote',
              placeholder: 'Key quote highlighted in the margin',
              value: editingPost ? editingPost.quote : '',
            }),
          ]),
          el('label', { cls: 'fld' }, [
            el('span', { cls: 'lbl', text: 'Quote attribution (optional)' }),
            el('input', {
              cls: 'inp',
              id: 'adm-quoteby',
              placeholder: 'Author or primary text citation',
              value: editingPost ? editingPost.quoteBy : '',
            }),
          ]),
          el('label', { cls: 'fld wide' }, [
            el('span', { cls: 'lbl', text: 'Closing reflection / callout (optional)' }),
            el('input', {
              cls: 'inp',
              id: 'adm-callout',
              placeholder: 'A single concluding aphorism or question',
              value: editingPost ? editingPost.callout : '',
            }),
          ]),
          el('div', { cls: 'fld' }, [
            el('label', { cls: 'chk-row' }, [
              el('input', { type: 'checkbox', id: 'adm-pub', checked: editingPost ? editingPost.published : true }),
              el('span', { text: 'Published (visible to all visitors)' }),
            ]),
          ]),
          el('div', { cls: 'fld' }, [
            el('label', { cls: 'chk-row' }, [
              el('input', {
                type: 'checkbox',
                id: 'adm-home',
                checked: editingPost ? editingPost.featuredOnHome : true,
              }),
              el('span', { text: 'Feature on Front Page' }),
            ]),
          ]),
        ]),
        el('div', { cls: 'm-actions' }, [
          el('span', {
            cls: 'muted',
            text: editingPost ? `Editing: ${editingPost.id}` : 'Saved to cloud archive and synced live across visitors.',
          }),
          el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, [
            el('button', {
              cls: 'btn lg',
              type: 'button',
              'data-act': 'savecloudpost_stay',
              text: editingPost ? 'Save & back to All Posts' : 'Publish & back to All Posts',
            }),
            el('button', { cls: 'go', type: 'button', 'data-act': 'savecloudpost', id: 'adm-save-btn' }, [
              el('span', { text: editingPost ? 'Save & view essay' : 'Publish & view essay' }),
              el('span', { cls: 'arr' }, [arrowSvg()]),
            ]),
          ]),
        ])
      );
    } else if (adminTab === 'media') {
      bodyNodes.push(
        el('div', { cls: 'admin-box' }, [
          el('div', { cls: 'blk-h', style: { marginBottom: '14px' } }, [
            el('h3', {
              cls: 'h3',
              text: editingPlate ? `Edit plate: ${editingPlate.title}` : 'Upload a new image plate',
            }),
            editingPlate
              ? el('button', { type: 'button', cls: 'btn', 'data-act': 'canceleditplate', text: 'Cancel edit' })
              : null,
          ]),
          editingPlate
            ? el('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' } }, [
                el('div', { style: { width: '120px', height: '80px', border: '1px solid var(--ink)', overflow: 'hidden', flexShrink: '0' } }, [
                  photoImg(editingPlate.imageUrl, editingPlate.title, true),
                ]),
                el('p', {
                  cls: 'muted',
                  style: { margin: '0', fontSize: '14px', maxWidth: '48ch' },
                  text: 'Update the title, caption, category, landing page placement, or upload/paste a replacement image below.',
                }),
              ])
            : null,
          el('div', { cls: 'form2' }, [
            el('label', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: 'Plate title' }),
              el('input', {
                cls: 'inp',
                id: 'med-title',
                placeholder: 'e.g. Consulting Room Study II',
                value: editingPlate ? editingPlate.title : '',
              }),
            ]),
            el('div', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: 'School / Archive tag' }),
              selNode(
                'pick',
                CATEGORIES.map((c): [string, string] => [c.id, c.name]),
                editingPlate ? editingPlate.category : 'clinical',
                'full',
                { id: 'med-cat' }
              ),
            ]),
            el('label', { cls: 'fld wide' }, [
              el('span', { cls: 'lbl', text: 'Caption' }),
              el('input', {
                cls: 'inp',
                id: 'med-cap',
                placeholder: 'Brief editorial caption for the plate',
                value: editingPlate ? editingPlate.caption : '',
              }),
            ]),
            el('label', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: editingPlate ? 'Replace with image file (optional)' : 'Upload image file' }),
              el('input', { cls: 'inp', id: 'med-file', type: 'file', accept: 'image/*' }),
            ]),
            el('label', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: editingPlate ? 'Or replace with image URL (optional)' : 'Or paste image URL' }),
              el('input', {
                cls: 'inp',
                id: 'med-url',
                placeholder: 'https://...',
                value: editingPlate && editingPlate.imageUrl.length <= 1400 ? editingPlate.imageUrl : '',
              }),
            ]),
            el('div', { cls: 'fld wide' }, [
              el('label', { cls: 'chk-row' }, [
                el('input', {
                  type: 'checkbox',
                  id: 'med-home',
                  checked: editingPlate ? editingPlate.featuredOnHome : true,
                }),
                el('span', { text: 'Feature this image in the Landing Page Visual Archive' }),
              ]),
            ]),
          ]),
          el('div', { cls: 'dr-actions', style: { marginTop: '18px' } }, [
            el('button', {
              cls: 'btn on lg',
              type: 'button',
              'data-act': 'uploadplate',
              text: editingPlate ? 'Save plate changes' : 'Upload & save plate',
            }),
          ]),
        ]),
        el('h3', { cls: 'h3', text: 'Visual Archive Plates' }),
        el(
          'div',
          { cls: 'plate-grid' },
          allPlates.map((pl) =>
            el('div', { cls: 'plate-item' }, [
              el('div', { cls: 'plate-item-img' }, [photoImg(pl.imageUrl, pl.title, true)]),
              el('div', { cls: 'plate-item-body' }, [
                el('span', {
                  cls: 'lbl',
                  style: { marginBottom: '0' },
                  text: `${pl.source === 'cloud' ? 'Uploaded' : 'Curated'} · ${getCategory(pl.category).name}`,
                }),
                el('strong', { style: { fontFamily: 'var(--display)', fontSize: '17px' }, text: pl.title }),
                el('p', { cls: 'muted', style: { margin: '0', fontSize: '13px' }, text: pl.caption }),
                el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } }, [
                  el('button', {
                    type: 'button',
                    cls: 'btn on',
                    'data-act': 'editplate',
                    'data-id': pl.id,
                    text: 'Edit plate',
                  }),
                  el('button', {
                    type: 'button',
                    cls: 'btn',
                    'data-act': 'useplateinpost',
                    'data-ref': pl.source === 'cloud' && pl.imageUrl.length > 1400 ? `media:${pl.id}` : pl.imageUrl,
                    text: 'Use in essay',
                  }),
                  el('button', {
                    type: 'button',
                    cls: 'btn' + (pl.featuredOnHome ? ' on' : ''),
                    'data-act': 'toggleplatehome',
                    'data-id': pl.id,
                    'data-next': String(!pl.featuredOnHome),
                    text: pl.featuredOnHome ? 'On Home' : 'Feature Home',
                  }),
                  pl.source === 'cloud'
                    ? el('button', {
                        type: 'button',
                        cls: 'btn',
                        'data-act': 'deleteplate',
                        'data-id': pl.id,
                        text: 'Delete',
                      })
                    : null,
                ]),
              ]),
            ])
          )
        )
      );
    } else {
      bodyNodes.push(
        el('div', { cls: 'admin-box' }, [
          el('h3', { cls: 'h3', text: 'Starter Essay Cloud Sync' }),
          el('p', {
            cls: 'desc',
            text: `Currently ${cloudPosts.length} saved essays and ${cloudMedia.length} uploaded plates live in the archive database. You can also edit any starter essay directly from All Posts, or sync all remaining starter essays at once below.`,
          }),
          el('div', { cls: 'dr-actions', style: { marginTop: '16px' } }, [
            el('button', { cls: 'btn on', type: 'button', 'data-act': 'syncseeds', text: 'Sync all starter essays' }),
          ]),
        ]),
        el('div', { cls: 'admin-box' }, [
          el('h3', { cls: 'h3', text: 'Grant co-administrator access' }),
          el('p', {
            cls: 'desc',
            text: `Primary administrator: ${ADMIN_EMAIL}. To authorize an additional contributor, enter their Account UID and email below.`,
          }),
          el('div', { cls: 'form2', style: { marginTop: '14px' } }, [
            el('label', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: 'User UID' }),
              el('input', { cls: 'inp', id: 'coadm-uid', placeholder: 'e.g. 9xK2mP...' }),
            ]),
            el('label', { cls: 'fld' }, [
              el('span', { cls: 'lbl', text: 'Email address' }),
              el('input', { cls: 'inp', id: 'coadm-email', type: 'email', placeholder: 'colleague@domain.example' }),
            ]),
          ]),
          el('div', { cls: 'dr-actions', style: { marginTop: '16px' } }, [
            el('button', { cls: 'btn on', type: 'button', 'data-act': 'addcoadmin', text: 'Grant admin role' }),
          ]),
        ])
      );
    }

    openModal(bodyNodes);
  }

  async function handleHeroFileUpload(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    toast('Compressing & uploading lead image...');
    try {
      const res = await uploadEditorialImage({
        file,
        title: ($('#adm-title') as HTMLInputElement | null)?.value || file.name.replace(/\.[^.]+$/, ''),
        caption: ($('#adm-hero-cap') as HTMLInputElement | null)?.value || 'Editorial essay lead plate',
        category: $('#adm-cat')?.getAttribute('data-val') || 'clinical',
        featuredOnHome: true,
      });
      draftHeroUrl = res.postRef;
      const urlInp = $('#adm-hero-url') as HTMLInputElement | null;
      if (urlInp) urlInp.value = res.postRef;
      const preview = $('.upload-zone img') as HTMLImageElement | null;
      if (preview) preview.src = res.previewUrl;
      toast('Lead image uploaded and attached.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to upload image.');
    }
  }

  async function handleGalleryFileUpload(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (draftGalleryUrls.length >= 6) {
      toast('Maximum 6 gallery images per essay.');
      return;
    }
    toast('Uploading gallery image...');
    try {
      const res = await uploadEditorialImage({
        file,
        title: file.name.replace(/\.[^.]+$/, ''),
        caption: 'Essay accompanying plate',
        category: $('#adm-cat')?.getAttribute('data-val') || 'clinical',
        featuredOnHome: false,
      });
      draftGalleryUrls.push(res.postRef);
      input.value = '';
      refreshGalleryBoxInPlace();
      toast('Gallery image added.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  async function handleGalleryReplaceUpload(ev: Event, idx: number) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || idx < 0 || idx >= draftGalleryUrls.length) return;
    toast('Uploading replacement gallery image...');
    try {
      const res = await uploadEditorialImage({
        file,
        title: file.name.replace(/\.[^.]+$/, ''),
        caption: 'Essay accompanying plate',
        category: $('#adm-cat')?.getAttribute('data-val') || 'clinical',
        featuredOnHome: false,
      });
      draftGalleryUrls[idx] = res.postRef;
      input.value = '';
      refreshGalleryBoxInPlace();
      toast(`Gallery image ${idx + 1} replaced.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  function openKeysModal() {
    openModal([
      el('div', { cls: 'm-top' }, [
        el('h2', { cls: 'lead2', text: 'Keyboard shortcuts' }),
        el('button', { cls: 'btn', type: 'button', 'data-act': 'close', text: 'Close' }),
      ]),
      el(
        'ul',
        { cls: 'keys-list' },
        (
          [
            [['G', 'F'], 'Front Page broadsheet'],
            [['G', 'L'], 'Essays & Archive'],
            [['G', 'R'], 'Thinkers & Frameworks'],
            [['G', 'S'], 'Saved reading list & digest'],
            [['N'], 'Open Administrator Studio / Publish'],
            [['Esc'], 'Close panel or dialog'],
            [['?'], 'Open shortcuts sheet'],
          ] as Array<[string[], string]>
        ).map((row) =>
          el('li', null, [
            el(
              'span',
              null,
              row[0].map((k) => el('span', { cls: 'kbd', text: k }))
            ),
            el('span', { text: row[1] }),
          ])
        )
      ),
    ]);
  }

  /* ================= actions ================= */
  const ACT: Record<string, (node: HTMLElement, e?: Event) => void> = {
    keys: () => openKeysModal(),
    submodal: () => openSubModal(),
    adminmodal: () => openAdminModal('posts'),
    adminmedia: () => openAdminModal('media'),
    close: () => closeAll(),
    print: () => window.print(),
    printdigest: (_node, e) => {
      if (e) e.preventDefault();
      if (parseRoute().base !== '/saved') {
        location.hash = '#/saved';
        setTimeout(() => window.print(), 600);
      } else window.print();
    },
    openstory: (node) => {
      const id = node.getAttribute('data-id');
      if (id) location.hash = '#/article/' + encodeURIComponent(id);
    },
    openplate: (node) => {
      const pid = node.getAttribute('data-plate');
      const plate = getAllMediaPlates().find((p) => p.id === pid);
      if (plate) openPlateModal(plate);
    },
    zoomimg: (node) => {
      const src = node.getAttribute('data-src') || '';
      const cap = node.getAttribute('data-cap') || 'Visual Plate';
      openPlateModal({
        id: 'zoom',
        source: 'seed',
        title: cap,
        caption: '',
        category: 'clinical',
        imageUrl: src,
        published: true,
        featuredOnHome: false,
      });
    },
    togglesave: (node, e) => {
      if (e) e.stopPropagation();
      const id = node.getAttribute('data-id') || '';
      const on = toggleSave(id);
      toast(on ? 'Saved to your reading list.' : 'Removed from your reading list.');
      const b = parseRoute().base;
      if (b === '/' || b === '/article') render(true);
      else if (b === '/latest') refreshWire();
      else if (b === '/saved') refreshSaved();
    },
    artsave: (node) => {
      const id = node.getAttribute('data-id') || '';
      const on = toggleSave(id);
      toast(on ? 'Saved to your reading list.' : 'Removed from your reading list.');
      render(true);
    },
    artrec: (node) => {
      const id = node.getAttribute('data-id') || '';
      const on = toggleRec(id);
      toast(on ? 'Recommended this essay.' : 'Recommendation removed.');
      render(true);
    },
    copyshare: () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(location.href).catch(() => {});
      }
      toast('Essay link copied to clipboard.');
    },
    postcm: async (node) => {
      const id = node.getAttribute('data-id') || '';
      const st = postById(id);
      const ta = $('#story-cm') as HTMLTextAreaElement | null;
      if (!st || !ta) return;
      const txt = ta.value.trim();
      if (!txt) {
        ta.focus();
        toast('Write a response before posting.');
        return;
      }
      if (st.source === 'cloud') {
        try {
          await addCloudComment(st.id, txt);
          const loaded = await loadPostComments(st.id);
          cloudCommentCache.set(st.id, loaded);
          render(true);
          toast('Response published to essay seminar.');
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Unable to post comment.');
        }
      } else {
        st.comments = st.comments || [];
        st.comments.push({
          by: authState.user?.displayName || 'Reader · Just now',
          at: new Date().toISOString(),
          text: txt,
        });
        saveLocal();
        render(true);
        toast('Response added locally.');
      }
    },
    subscribe: () => {
      const emEl = $('#nl-email') as HTMLInputElement | null;
      const em = (emEl?.value || '').trim();
      if (!em || em.indexOf('@') < 1 || em.indexOf('.') < 0) {
        emEl?.focus();
        toast('Enter a valid email address first.');
        return;
      }
      state.newsletter = {
        email: em,
        beat: $('#nl-beat')?.getAttribute('data-val') || 'All Schools',
        freq: $('#nl-freq')?.getAttribute('data-val') || 'Weekly Sunday',
      };
      saveLocal();
      justSubbed = true;
      if (parseRoute().base === '/') refreshFront();
      else render(true);
      toast(`Subscribed ${em} to Dialog•nosis.`);
    },
    submodalsave: () => {
      const emEl = $('#m-nl-email') as HTMLInputElement | null;
      const em = (emEl?.value || '').trim();
      if (!em || em.indexOf('@') < 1 || em.indexOf('.') < 0) {
        emEl?.focus();
        toast('Enter a valid email address first.');
        return;
      }
      state.newsletter = {
        email: em,
        beat: $('#m-nl-beat')?.getAttribute('data-val') || 'All Schools',
        freq: $('#m-nl-freq')?.getAttribute('data-val') || 'Weekly Sunday',
      };
      saveLocal();
      justSubbed = true;
      closeAll();
      syncHeaderButtons();
      if (parseRoute().base === '/' || parseRoute().base === '/saved') render(true);
      toast(`Subscribed ${em} to Dialog•nosis.`);
    },
    unsub: () => {
      state.newsletter = null;
      saveLocal();
      closeAll();
      syncHeaderButtons();
      if (parseRoute().base === '/' || parseRoute().base === '/saved') render(true);
      toast('Newsletter preferences cleared.');
    },
    wirebeat: (node) => {
      state.ui.wireBeat = node.getAttribute('data-f') || 'all';
      saveLocal();
      refreshWire();
    },
    newstory: () => openAdminModal('compose', null),
    editpost: (node, e) => {
      if (e) e.stopPropagation();
      const id = node.getAttribute('data-id') || undefined;
      openAdminModal('compose', id);
    },
    openpostfromadmin: (node) => {
      const id = node.getAttribute('data-id');
      if (id) {
        closeAll();
        location.hash = '#/article/' + encodeURIComponent(id);
      }
    },
    admpostfilter: (node) => {
      adminPostFilter = (node.getAttribute('data-f') || 'all') as 'all' | 'published' | 'draft';
      openAdminModal('posts');
    },
    togglepostpub: async (node) => {
      const id = node.getAttribute('data-id') || '';
      const next = node.getAttribute('data-next') === 'true';
      const st = postById(id);
      if (!st) return;
      try {
        await togglePostPublished(st, next);
        openAdminModal('posts');
        render(true);
        toast(next ? 'Essay published live.' : 'Essay moved to drafts.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to update publication status.');
      }
    },
    toggleposthome: async (node) => {
      const id = node.getAttribute('data-id') || '';
      const next = node.getAttribute('data-next') === 'true';
      const st = postById(id);
      if (!st) return;
      try {
        await togglePostFeatured(st, next);
        openAdminModal('posts');
        render(true);
        toast(next ? 'Essay featured on Front Page.' : 'Removed from Front Page featured slot.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to update Front Page status.');
      }
    },
    googlesignin: async () => {
      try {
        await signInWithGoogleAdmin();
        await refreshCloudContent();
        syncHeaderButtons();
        if (modal.classList.contains('on')) openAdminModal(adminTab);
        render(true);
        toast(authState.isAdmin ? 'Signed in as Dialog•nosis Administrator.' : 'Signed in with Google.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Sign-in cancelled or failed.');
      }
    },
    googlesignout: async () => {
      await signOutAccount();
      await refreshCloudContent();
      syncHeaderButtons();
      closeAll();
      render(true);
      toast('Signed out.');
    },
    admintab: (node) => {
      const tab = (node.getAttribute('data-tab') || 'posts') as AdminTab;
      if (tab !== 'media') editingMediaId = null;
      openAdminModal(tab);
    },
    addgalurl: () => {
      const inp = $('#adm-gal-url') as HTMLInputElement | null;
      const u = (inp?.value || '').trim();
      if (!u) {
        toast('Paste an image URL first.');
        return;
      }
      if (draftGalleryUrls.length >= 6) {
        toast('Maximum 6 gallery images.');
        return;
      }
      draftGalleryUrls.push(u);
      if (inp) inp.value = '';
      refreshGalleryBoxInPlace();
      toast('Gallery image added.');
    },
    movegal: (node) => {
      const idx = +(node.getAttribute('data-idx') || '-1');
      const dir = +(node.getAttribute('data-dir') || '0');
      const target = idx + dir;
      if (idx >= 0 && target >= 0 && target < draftGalleryUrls.length) {
        const tmp = draftGalleryUrls[idx];
        draftGalleryUrls[idx] = draftGalleryUrls[target];
        draftGalleryUrls[target] = tmp;
        refreshGalleryBoxInPlace();
      }
    },
    rmgal: (node) => {
      const idx = +(node.getAttribute('data-idx') || '-1');
      if (idx >= 0) {
        draftGalleryUrls.splice(idx, 1);
        refreshGalleryBoxInPlace();
      }
    },
    savecloudpost: async () => {
      await handleSaveCloudPost(false);
    },
    savecloudpost_stay: async () => {
      await handleSaveCloudPost(true);
    },
    deletecloudpost: async (node) => {
      const id = node.getAttribute('data-id') || '';
      if (!id) return;
      if (node.getAttribute('data-arm') !== '1') {
        node.setAttribute('data-arm', '1');
        node.textContent = 'Confirm delete';
        setTimeout(() => {
          node.removeAttribute('data-arm');
          node.textContent = adminTab === 'posts' ? 'Delete' : 'Delete essay';
        }, 3500);
        return;
      }
      try {
        await deleteCloudPost(id);
        if (editingPostId === id) editingPostId = null;
        openAdminModal('posts');
        render(true);
        toast('Essay deleted from cloud archive.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to delete essay.');
      }
    },
    editplate: (node) => {
      editingMediaId = node.getAttribute('data-id') || null;
      openAdminModal('media');
      modal.scrollTop = 0;
    },
    canceleditplate: () => {
      editingMediaId = null;
      openAdminModal('media');
    },
    uploadplate: async () => {
      const fileInp = $('#med-file') as HTMLInputElement | null;
      const urlInp = $('#med-url') as HTMLInputElement | null;
      const file = fileInp?.files?.[0];
      const url = (urlInp?.value || '').trim();
      if (!editingMediaId && !file && !url) {
        toast('Select an image file or enter an image URL.');
        return;
      }
      toast(editingMediaId ? 'Saving plate changes...' : 'Uploading plate to Visual Archive...');
      try {
        const wasEditing = Boolean(editingMediaId);
        await uploadEditorialImage({
          existingMediaId: editingMediaId || undefined,
          file,
          externalUrl: url,
          title: ($('#med-title') as HTMLInputElement | null)?.value || 'Studio Plate',
          caption: ($('#med-cap') as HTMLInputElement | null)?.value || '',
          category: $('#med-cat')?.getAttribute('data-val') || 'clinical',
          featuredOnHome: ($('#med-home') as HTMLInputElement | null)?.checked ?? true,
        });
        editingMediaId = null;
        openAdminModal('media');
        render(true);
        toast(wasEditing ? 'Plate updated in Visual Archive.' : 'Plate added to Image Library.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Upload failed.');
      }
    },
    useplateinpost: (node) => {
      draftHeroUrl = node.getAttribute('data-ref') || GENERATED_PLATES[0].imageUrl;
      openAdminModal('compose');
      toast('Selected plate as lead essay image.');
    },
    toggleplatehome: async (node) => {
      const id = node.getAttribute('data-id') || '';
      const next = node.getAttribute('data-next') === 'true';
      try {
        await toggleMediaFeatured(id, next);
        openAdminModal('media');
        render(true);
        toast(next ? 'Plate featured on Landing Page.' : 'Plate removed from Landing Page.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to update plate.');
      }
    },
    deleteplate: async (node) => {
      const id = node.getAttribute('data-id') || '';
      try {
        await deleteCloudMedia(id);
        if (editingMediaId === id) editingMediaId = null;
        openAdminModal('media');
        render(true);
        toast('Uploaded plate removed.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to delete plate.');
      }
    },
    syncseeds: async () => {
      toast('Syncing all starter essays to archive database...');
      try {
        const count = await syncStarterEssaysToCloud(TODAY);
        openAdminModal(adminTab);
        render(true);
        toast(count ? `Synced ${count} starter essays to cloud archive.` : 'All starter essays are already synced.');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Sync failed.');
      }
    },
    addcoadmin: async () => {
      const uid = ($('#coadm-uid') as HTMLInputElement | null)?.value.trim() || '';
      const email = ($('#coadm-email') as HTMLInputElement | null)?.value.trim() || '';
      if (!uid || !email) {
        toast('Provide both Firebase UID and email.');
        return;
      }
      try {
        await setDoc(doc(db, 'admins', uid), {
          email,
          role: 'admin',
          createdAt: serverTimestamp(),
        });
        toast(`Authorized ${email} as administrator.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
      }
    },
    vote: (node, e) => {
      if (e) e.preventDefault();
      const id = +(node.getAttribute('data-id') || '0');
      const v = node.getAttribute('data-v') as 'Agree' | 'Skeptical';
      const d = state.debates.find((x) => x.id === id);
      if (!d || d.voted) return;
      state.undo.push({
        type: 'vote',
        id,
        prev: { agree: d.agree, skeptical: d.skeptical, voted: d.voted },
        label: `voted ${v} on question ${pad(id, 2)}`,
      });
      d.voted = v;
      if (v === 'Agree') d.agree++;
      else d.skeptical++;
      saveLocal();
      refreshWire();
      toast(`Perspective recorded: ${v}.`);
    },
    undo: () => {
      const u = state.undo.pop();
      if (!u) return;
      const d = state.debates.find((x) => x.id === u.id);
      if (d) {
        d.agree = u.prev.agree;
        d.skeptical = u.prev.skeptical;
        d.voted = u.prev.voted;
      }
      saveLocal();
      refreshWire();
      toast('Undone: ' + u.label + '.');
    },
    savedtab: (node) => {
      state.ui.savedTab = node.getAttribute('data-f') || 'saved';
      saveLocal();
      refreshSaved();
    },
    lscore: (node) => {
      const id = node.getAttribute('data-id') || '';
      const w = state.thinkerWatch[id];
      if (!w) return;
      w.score = clamp(w.score + +(node.getAttribute('data-d') || '0'), 50, 100);
      saveLocal();
      const elv = document.getElementById('ls-' + id);
      if (elv) elv.textContent = String(w.score);
      const avg = Math.round(
        THINKERS.reduce((a, l) => a + state.thinkerWatch[l.id].score, 0) / THINKERS.length
      );
      const avEl = document.getElementById('avg-score');
      if (avEl) avEl.textContent = avg + ' / 100';
    },
    labdossier: (node) => openThinkerDrawer(node.getAttribute('data-id') || '01'),
    labmark: (node) => {
      const id = node.getAttribute('data-id') || '01';
      state.thinkerWatch[id].bookmarked = !state.thinkerWatch[id].bookmarked;
      saveLocal();
      refreshReports();
      toast(
        state.thinkerWatch[id].bookmarked
          ? `Saved ${getThinker(id).name} dossier.`
          : `Removed ${getThinker(id).name} dossier.`
      );
    },
    savealllabs: () => {
      THINKERS.forEach((l) => (state.thinkerWatch[l.id].bookmarked = true));
      saveLocal();
      refreshReports();
      toast('All ten thinker dossiers saved.');
    },
    auditedit: (node, e) => {
      if (e) e.preventDefault();
      openAuditDrawer(node.getAttribute('data-id') || '01');
    },
    auditsave: (node) => {
      const id = node.getAttribute('data-id') || '01';
      const t = { ...state.transparency[id] };
      $$('#drawer [data-audit]').forEach((sel) => {
        const key = sel.getAttribute('data-audit') as keyof typeof t;
        const val = sel.getAttribute('data-val') as 'Verified' | 'Partial' | 'Missing';
        if (key && val) t[key] = val;
      });
      state.transparency[id] = t;
      saveLocal();
      closeAll();
      refreshReports();
      toast(`Updated archival completeness for ${getThinker(id).name}.`);
    },
  };

  async function handleSaveCloudPost(stayInAdmin: boolean) {
    const title = ($('#adm-title') as HTMLInputElement | null)?.value.trim() || '';
    if (title.length < 3) {
      $('#adm-title')?.focus();
      toast('Enter an essay headline (at least 3 characters).');
      return;
    }
    const deck = ($('#adm-deck') as HTMLInputElement | null)?.value.trim() || '';
    const rawBody = ($('#adm-body') as HTMLTextAreaElement | null)?.value.trim() || '';
    const paras = rawBody
      ? rawBody.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
      : [deck || title];
    const heroUrl = ($('#adm-hero-url') as HTMLInputElement | null)?.value.trim() || draftHeroUrl;

    try {
      const savedId = await saveCloudPost(
        {
          title,
          deck: deck || paras[0],
          category: ($('#adm-cat')?.getAttribute('data-val') || 'clinical') as CategoryId,
          status: ($('#adm-status')?.getAttribute('data-val') || 'Essay') as PostStatus,
          authorName: ($('#adm-author') as HTMLInputElement | null)?.value || 'Editorial Desk',
          authorRole: ($('#adm-role') as HTMLInputElement | null)?.value || 'Psychoanalytic Contributor',
          journalContext: ($('#adm-ctx') as HTMLInputElement | null)?.value || 'Dialog•nosis',
          publishedDate: ($('#adm-date') as HTMLInputElement | null)?.value || iso(TODAY),
          published: ($('#adm-pub') as HTMLInputElement | null)?.checked ?? true,
          featuredOnHome: ($('#adm-home') as HTMLInputElement | null)?.checked ?? true,
          heroImage: heroUrl,
          heroCaption: ($('#adm-hero-cap') as HTMLInputElement | null)?.value || '',
          galleryImages: draftGalleryUrls,
          body: paras,
          quote: ($('#adm-quote') as HTMLInputElement | null)?.value || '',
          quoteBy: ($('#adm-quoteby') as HTMLInputElement | null)?.value || '',
          callout: ($('#adm-callout') as HTMLInputElement | null)?.value || '',
        },
        editingPostId || undefined
      );
      editingPostId = null;
      if (stayInAdmin) {
        render(true);
        openAdminModal('posts');
        toast('Essay saved. Viewing all posts.');
      } else {
        closeAll();
        location.hash = '#/article/' + encodeURIComponent(savedId);
        toast('Essay saved to Dialog•nosis.');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save essay.');
    }
  }

  const MENU: Record<string, (v: string) => void> = {
    nav: (v) => {
      if (v === 'keys') openKeysModal();
      else if (v === 'sub') openSubModal();
      else if (v === 'admin') openAdminModal('posts');
      else location.hash = '#' + v;
    },
    wiresort: (v) => {
      state.ui.wireSort = v;
      saveLocal();
      setNodes('rfi-table', wireTableNodes());
    },
    adminpostpick: (v) => {
      if (v === '__new__') openAdminModal('compose', null);
      else openAdminModal('compose', v);
    },
    heropick: (v) => {
      draftHeroUrl = v;
      const urlInp = $('#adm-hero-url') as HTMLInputElement | null;
      if (urlInp) urlInp.value = v;
      const preview = $('.upload-zone img') as HTMLImageElement | null;
      if (preview) preview.src = resolveImageSrc(v);
    },
    galpick: (v) => {
      if (!v) return;
      if (draftGalleryUrls.length >= 6) {
        toast('Maximum 6 gallery images.');
        return;
      }
      draftGalleryUrls.push(v);
      refreshGalleryBoxInPlace();
      const sel = document.getElementById('adm-gal-pick');
      const sl = sel?.querySelector('.sl');
      if (sl) sl.textContent = 'Add from Image Library…';
      toast('Gallery image added.');
    },
  };

  /* ================= global event delegation ================= */
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    const trig = t.closest('.sel-t');
    if (trig && trig.parentNode) {
      const s = trig.parentNode as HTMLElement;
      const was = s.classList.contains('open');
      closeMenus();
      if (!was) s.classList.add('open');
      e.stopPropagation();
      return;
    }
    const li = t.closest('.sel .menu li');
    if (li) {
      const sel = li.closest('.sel') as HTMLElement | null;
      if (!sel) return;
      const v = li.getAttribute('data-v') || '';
      sel.setAttribute('data-val', v);
      $$('li', sel).forEach((x) => x.classList.toggle('on', x === li));
      const sl = sel.querySelector('.sl');
      if (sl) sl.textContent = li.textContent;
      closeMenus();
      const fn = MENU[sel.getAttribute('data-menu') || ''];
      if (fn) fn(v);
      e.stopPropagation();
      return;
    }
    if (!t.closest('.sel')) closeMenus();

    const a = t.closest('[data-act]') as HTMLElement | null;
    if (a && !(a as HTMLButtonElement).disabled) {
      const f = ACT[a.getAttribute('data-act') || ''];
      if (f) f(a, e);
    }
  });

  document.addEventListener('keydown', (e) => {
    const tgt = e.target as HTMLElement | null;
    if ((e.key === 'Enter' || e.key === ' ') && tgt && tgt.matches && tgt.matches('[data-act][tabindex]')) {
      e.preventDefault();
      const f = ACT[tgt.getAttribute('data-act') || ''];
      if (f) f(tgt, e);
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement | null;
    if (t && t.id === 'wire-q') {
      state.ui.wireQuery = t.value;
      saveLocal();
      setNodes('rfi-table', wireTableNodes());
    } else if (t && t.id === 'adm-posts-q') {
      adminPostQuery = t.value;
      setNodes('adm-posts-table', renderAdminPostsTableNodes());
    }
  });

  let gAt = 0;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAll();
      return;
    }
    const tg = e.target as HTMLElement | null;
    const typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable);
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (modal.classList.contains('on') && e.key !== '?') return;
    const k = e.key.toLowerCase();
    if (gAt && Date.now() - gAt < 1200) {
      gAt = 0;
      const m: Record<string, string> = { f: '/', l: '/latest', r: '/reports', s: '/saved' };
      if (m[k]) {
        e.preventDefault();
        closeAll(true);
        location.hash = '#' + m[k];
      }
      return;
    }
    if (k === 'g') {
      gAt = Date.now();
      return;
    }
    if (e.key === '?') {
      e.preventDefault();
      openKeysModal();
      return;
    }
    if (k === 'n') {
      e.preventDefault();
      openAdminModal('posts');
    }
  });

  /* ================= boot & live cloud sync ================= */
  const fdEl = document.getElementById('f-date');
  if (fdEl) fdEl.textContent = fd(TODAY);

  render(false);

  // Subscribe to Firebase Auth state & refresh cloud posts/media
  subscribeAuth(async () => {
    try {
      await refreshCloudContent();
    } catch {
      /* errors logged via handleFirestoreError */
    }
    syncHeaderButtons();
    if (!modal.classList.contains('on')) render(true);
  });

  // Initial public cloud fetch
  refreshCloudContent()
    .then(() => {
      if (!modal.classList.contains('on')) render(true);
    })
    .catch(() => {
      /* initial seed essays remain visible */
    });

  const curtain = document.getElementById('curtain');
  const t0 = Date.now();
  function drop() {
    if (booted) return;
    booted = true;
    curtain?.classList.add('gone');
    arm(main);
    setTimeout(sweepHidden, 1800);
  }
  if (RM.matches) {
    drop();
  } else {
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : null;
    const go = () => setTimeout(drop, Math.max(0, 160 - (Date.now() - t0)));
    if (fontsReady) fontsReady.then(go, go);
    else go();
    setTimeout(drop, 2400);
  }
})();
