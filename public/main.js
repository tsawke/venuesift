'use strict';
const $ = (id) => document.getElementById(id),
  panel = $('panel'),
  num = (n) => Number(n).toLocaleString('en-US');
function esc(x) {
  return String(x ?? '').replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m],
  );
}
const icon = (n, z = 17) =>
  `<svg width="${z}" height="${z}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]}</svg>`;
function button(a, body, cl = '', v = '', title = '') {
  return `<button type="button" data-a="${a}" data-v="${esc(v)}" class="${cl}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${body}</button>`;
}
const link = (u, body, cl = '') =>
  /^https?:\/\//.test(u)
    ? `<a class="${cl}" target="_blank" rel="noopener noreferrer" href="${esc(u)}">${body}</a>`
    : '';
const get = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem('venues.' + k)) ?? d;
  } catch {
    return d;
  }
};
function save(k, v) {
  try {
    localStorage.setItem('venues.' + k, JSON.stringify(v));
  } catch {
    toast(t('浏览器禁止保存', 'Storage unavailable'));
  }
}
function systemZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
function savedZone() {
  const stored = get('zone', 'auto');
  if (stored === 'auto' || typeof stored !== 'string') return 'auto';
  try {
    new Intl.DateTimeFormat('en', { timeZone: stored });
    return stored;
  } catch {
    return 'auto';
  }
}
const resolveZone = (preference) => (preference === 'auto' ? systemZone() : preference);
let en = get('en', true),
  dark = get('dark', false),
  zoneMode = savedZone(),
  zone = resolveZone(zoneMode),
  favs = new Set(get('saved', [])),
  view = get('view', 'cards');
const t = (z, e) => (en ? e : z),
  lang = () => (en ? 'en' : 'zh-CN');
const groups = {
  AI: ['人工智能', 'Artificial intelligence', 'BrainCircuit'],
  DS: ['计算机体系结构', 'Architecture', 'Cpu'],
  NW: ['计算机网络', 'Networks', 'Network'],
  SC: ['网络与信息安全', 'Security', 'ShieldCheck'],
  SE: ['软件工程与系统', 'Software & systems', 'CodeXml'],
  DB: ['数据库与数据挖掘', 'Data management', 'Database'],
  CT: ['计算机科学理论', 'Computing theory', 'Sigma'],
  CG: ['图形学与多媒体', 'Graphics & media', 'Image'],
  HI: ['人机交互与普适计算', 'HCI & ubiquitous', 'MousePointer2'],
  MX: ['交叉与新兴领域', 'Interdisciplinary', 'Shapes'],
};
const fields = { '计算机科学': 'Computer science', '工程技术': 'Engineering' };
const opts = () => ({
  state: {
    upcoming: t('即将截止', 'Upcoming'),
    regular: t('常规期刊', 'Regular journals'),
    pending: t('时间待定', 'Pending'),
    past: t('已截止', 'Past'),
    undated: t('仅有会期', 'Meeting dates only'),
  },
  mode: {
    rolling: t('全年收稿', 'Rolling'),
    regular: t('常规投稿', 'Regular submissions'),
    rounds: t('按轮次投稿', 'Submission rounds'),
    window: t('限时窗口', 'Submission window'),
    issue: t('特刊征稿', 'Special issues'),
    openTrack: t('单独开放的栏目', 'Open track'),
    archive: t('更名或停刊', 'Archived title'),
    guide: t('仅查到投稿指引', 'Guide only'),
    unknown: t('收稿时间待核实', 'Schedule unverified'),
  },
  kind: {
    start: t('开始收稿', 'Submissions open'),
    review: t('首轮通知', 'First review'),
    review2: t('第二轮通知', 'Second review'),
    revision2: t('二次修回截止', 'Second revision'),
    revision: t('修回截止', 'Revision due'),
    final: t('终稿截止', 'Final manuscript'),
    paper: t('全文投稿', 'Papers'),
    abstract: t('摘要投稿', 'Abstracts'),
    response: t('作者回复', 'Rebuttals'),
    decision: t('录用通知', 'Decisions'),
    open: t('会议召开', 'Openings'),
    issue: t('特刊截稿', 'Special issue deadline'),
  },
  sort: {
    date: t('截止时间', 'Deadline'),
    rank: t('CCF 评级', 'CCF rank'),
    cas: t('中科院分区', 'CAS tier'),
    xr: t('新锐分区', 'XR tier'),
    jcr: t('JCR 分区', 'JCR quartile'),
    impact: t('影响因子', 'Impact factor'),
    name: t('名称 A-Z', 'Name A-Z'),
  },
});
const defaultQ = () => ({ q: '', type: 'all', sort: 'date', page: 1, nav: 'home' });
let s = defaultQ(),
  data = null,
  events = [],
  abort,
  timer,
  noticeTimer,
  chosen,
  opened = new Set(['ccf', 'sub', 'mode']),
  activeYear = '',
  month = '',
  letter = {};
const allowed = [
  'q',
  'type',
  'sort',
  'page',
  'nav',
  'ccf',
  'cas',
  'xr',
  'jcr',
  'core',
  'thcpl',
  'sub',
  'field',
  'state',
  'year',
  'kind',
  'mode',
  'oa',
  'top',
  'past',
  'hidePast',
  'base',
];
function readUrl() {
  s = defaultQ();
  const p = new URLSearchParams(location.search);
  for (const k of allowed) if (p.has(k)) s[k] = p.get(k);
  if (!Object.hasOwn(opts().sort, s.sort)) s.sort = 'date';
  if (!['home', 'saved', 'timeline'].includes(s.nav)) s.nav = 'home';
  if (!['j', 'c', 'all'].includes(s.type)) s.type = 'all';
  if (!Number.isInteger(+s.page) || +s.page < 1) s.page = 1;
  if (!Number.isInteger(+s.base) || +s.base < 946684800 || +s.base > 7258118400) delete s.base;
  if (s.nav !== 'timeline') delete s.past;
  if (p.get('view') === 'table') view = 'table';
  if (p.get('onlySaved') === '1') s.onlySaved = '1';
  $('q').value = s.q;
}
function params(api = true) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(s))
    if (v && String(v) !== String(defaultQ()[k]) && (!api || k !== 'nav')) p.set(k, v);
  if (api && (s.nav === 'saved' || s.onlySaved)) p.set('ids', [...favs].join(',') || '-');
  if (s.nav === 'timeline' && !s.kind && api)
    p.set(
      'kind',
      'abstract,paper,issue,response,decision,open,start,review,revision,review2,revision2,final',
    );
  if (!api && view === 'table') p.set('view', 'table');
  return p;
}
function updateUrl() {
  const p = params(false).toString();
  history.replaceState(null, '', location.pathname + (p ? '?' + p : ''));
}
const vals = (k) => (s[k] || '').split(',').filter(Boolean),
  has = (k, v) => vals(k).includes(v);
function toggle(k, v) {
  const a = new Set(vals(k));
  if (a.has(v)) a.delete(v);
  else a.add(v);
  s[k] = [...a].join(',');
}
function toast(msg) {
  const node = $('toast');
  (panel.open ? panel : document.body).append(node);
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}
async function copy(txt) {
  try {
    await navigator.clipboard.writeText(txt);
    toast(t('已复制到剪贴板', 'Copied'));
  } catch {
    window.prompt(t('复制链接', 'Copy link'), txt);
  }
}
const fmtCache = new Map();
function date(at, dateOnly = false, z = zone) {
  if (!at) return '';
  let key = z + dateOnly;
  if (!fmtCache.has(key))
    fmtCache.set(
      key,
      new Intl.DateTimeFormat('sv-SE', {
        timeZone: z,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        ...(!dateOnly ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' } : {}),
      }),
    );
  return fmtCache.get(key).format(new Date(at * 1000));
}
function now() {
  return +s.base || Math.floor(Date.now() / 1000);
}
const subName = (k) => groups[k]?.[+en] || k,
  fieldName = (k) => (en ? fields[k] || k : k);
const pretty = (r) => (r.type === 'c' ? r.title : r.abbr || r.title);
const star = (id) =>
  button(
    'star',
    icon('Star', 20),
    'star sq ' + (favs.has(id) ? 'on' : ''),
    id,
    favs.has(id) ? t('取消收藏', 'Unsave') : t('收藏', 'Save'),
  );
function ribbon() {
  const c = $('ribbon'),
    w = c.clientWidth,
    h = c.clientHeight,
    p = Math.min(devicePixelRatio, 2);
  if (!w) return;
  c.width = w * p;
  c.height = h * p;
  const ctx = c.getContext('2d');
  ctx.scale((w * p) / 880, (h * p) / 200);
  // Two edge curves of a ruled surface. Their intersection forms the fold.
  const ink = dark ? '133,169,255' : '44,91,231';
  const grad = ctx.createLinearGradient(0, 0, 880, 0);
  [
    [0, 0],
    [0.22, 0.13],
    [0.5, 0.59],
    [0.76, 0.92],
    [1, 0.24],
  ].forEach(([a, b]) => grad.addColorStop(a, 'rgba(' + ink + ',' + b + ')'));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 0.9;
  for (let n = 0; n <= 64; n++) {
    const a = n / 64,
      b = Math.sin(a * Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, 104 + 104 * a);
    ctx.bezierCurveTo(190, 67 + 153 * a, 235 + 27 * b, 248 - 196 * a, 408, 138 - 37 * a);
    ctx.bezierCurveTo(552 + 45 * a, 42 + 171 * a, 576 + 120 * a, -19 + 220 * a, 711 + 76 * a, 68 + 25 * a);
    ctx.bezierCurveTo(801 + 32 * a, 135 - 103 * a, 863, -6 + 112 * a, 915, 30 + 96 * a);
    ctx.stroke();
  }
  ctx.lineWidth = 0.8;
  for (let a = 0; a < 3; a++) {
    ctx.beginPath();
    ctx.moveTo(130, 180 - a * 24);
    ctx.bezierCurveTo(368, -84 + a * 27, 558, 291 - a * 48, 910, 50 + a * 20);
    ctx.globalAlpha = 0.46;
    ctx.stroke();
  }
  ctx.globalAlpha = 0.9;
  for (const [x, y, r] of [
    [340, 67, 2.5],
    [496, 109, 3],
    [753, 115, 2.6],
    [643, 149, 2],
    [546, 32, 2],
    [781, 47, 1.8],
    [282, 148, 2],
    [394, 30, 1.6],
  ]) {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
function header() {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.lang = lang();
  document.title = 'VenueSift | ' + t('期刊与会议', 'Journals & Conferences');
  document.querySelector('meta[name="description"]').content = t(
    '查找中科院、新锐、JCR 分区和 CCF 评级，跟踪期刊与会议投稿时间。',
    'Compare journal rankings and track journal and conference deadlines.',
  );
  const names = {
    home: ['Library', t('投稿目录', 'Directory')],
    timeline: ['CalendarDays', t('时间线', 'Timeline')],
    saved: ['Star', t('我的收藏', 'Saved')],
  };
  const zoneCity =
    zone === 'Asia/Shanghai'
      ? t('北京时间', 'Beijing')
      : zone === 'UTC'
        ? 'UTC'
        : zone.split('/').pop().replaceAll('_', ' ');
  const zoneLabel = zoneMode === 'auto' ? t('自动', 'Auto') + ' (' + zoneCity + ')' : zoneCity;
  $('nav').innerHTML =
    `<a href="/" class="brand"><img src="/mark.svg" width="35" alt="">VenueSift</a><nav>${Object.entries(
      names,
    )
      .map(([k, [i, l]]) =>
        button(
          'nav',
          icon(i, 17) + l + (k === 'saved' && favs.size ? ' <small>' + favs.size + '</small>' : ''),
          s.nav === k ? 'current' : '',
          k,
        ),
      )
      .join('')}</nav>
  <div class="right">${button('zone', icon('Globe2') + '<span>' + esc(zoneLabel) + '</span>' + icon('ChevronDown', 13), 'zone', '', t('时区与基准时间', 'Time zone and reference time') + ' / ' + zoneLabel)}
  ${button('lang', t('EN', '中文'), 'sq language', '', t('English', '切换到简体中文'))}${button('dark', icon(dark ? 'Sun' : 'Moon', 18), 'sq', '', t('切换主题', 'Switch theme'))}
  ${button('subscribe', icon('CalendarPlus') + t('订阅', 'Subscribe'), 'primary')}</div>`;
  document.querySelector('h1').textContent =
    s.nav === 'home'
      ? t('期刊与会议示例', 'VenueSift demo')
      : s.nav === 'timeline'
        ? t('投稿时间线', 'Timeline')
        : t('我的收藏', 'Saved venues');
  $('sample').textContent = data?.sample ? t('示例数据', 'Sample data') : '';
  $('sample').hidden = !data?.sample;
  $('magnify').innerHTML = icon('Search', 21);
  $('q').placeholder = t('搜索期刊、会议、简称或 ISSN', 'Search by venue, acronym or ISSN');
  $('q').setAttribute('aria-label', $('q').placeholder);
  if (data)
    $('tally').innerHTML =
      s.nav === 'saved'
        ? t('当前浏览器保存了 ', 'Saved here: ') + num(favs.size)
        : `<span>${num(data.journals)} ${t('种期刊', 'journals')}</span><i></i><span>${num(data.confs)} ${t('个会议系列', 'conference series')}</span>`;
  ribbon();
}
function title(k) {
  return {
    ccf: t('CCF 评级', 'CCF rank'),
    core: 'CORE',
    thcpl: 'TH-CPL',
    sub: t('计算机领域', 'Computing fields'),
    cas: t('中科院 2025', 'CAS 2025'),
    xr: t('新锐 2026', 'XR 2026'),
    jcr: 'JCR 2025',
    mode: t('期刊投稿方式', 'Journal submissions'),
    kind: t('日期类型', 'Date type'),
    state: t('投稿状态', 'Status'),
    year: t('届次 / 截稿年份', 'Edition / cutoff year'),
    field: t('期刊学科', 'Disciplines'),
    oa: t('开放获取', 'Open access'),
    top: t('仅 Top 期刊', 'Top journals'),
    past: t('显示过往节点', 'Include past events'),
    hidePast: t('隐藏已截止', 'Hide past deadlines'),
    base: t('基准时间', 'Reference time'),
  }[k];
}
function label(k, v) {
  if (k === 'sub') return subName(v);
  if (k === 'field') return fieldName(v);
  if (['cas', 'xr'].includes(k)) return en ? 'Tier ' + v : v + ' 区';
  if (v === 'N') return t('未列', 'Other');
  return opts()[k]?.[v] ?? v;
}
function filterBlock(k, arr) {
  const check = ['field', 'sub', 'state', 'kind', 'mode'].includes(k);
  const hasValue = vals(k).length;
  return `<details data-key="${k}" ${opened.has(k) || hasValue ? 'open' : ''}><summary>${title(k)}${hasValue ? '<small>' + hasValue + '</small>' : ''}${icon('ChevronDown', 15)}</summary>
  <div class="${check ? 'checks' : 'chips'} ${k}">${arr.map((v) => button('filter', (check ? '<span class="check">' + icon('Check', 12) + '</span>' : '') + (k === 'sub' ? icon(groups[v][2], 16) : '') + esc(label(k, v)), has(k, v) ? 'sel' : '', k + '|' + v)).join('')}</div></details>`;
}
function filters() {
  const f = $('filters');
  const codes = {
    ccf: ['A', 'B', 'C', 'N'],
    sub: Object.keys(groups),
    field: data?.fields || [],
    state:
      s.type === 'j'
        ? ['upcoming', 'regular', 'past']
        : s.type === 'c'
          ? ['upcoming', 'pending', 'past', 'undated']
          : Object.keys(opts().state),
    mode: Object.keys(opts().mode),
    kind: Object.keys(opts().kind).filter((k) =>
      s.type === 'j'
        ? k !== 'open'
        : s.type !== 'c' ||
          !['issue', 'review', 'review2', 'revision2', 'start', 'revision', 'final'].includes(k),
    ),
    cas: ['1', '2', '3', '4'],
    xr: ['1', '2', '3', '4'],
    jcr: ['Q1', 'Q2', 'Q3', 'Q4'],
    core: ['A*', 'A', 'B', 'C', 'N'],
    thcpl: ['A', 'B', 'N'],
    year: data?.years || [],
  };
  const order =
    s.type === 'j'
      ? ['mode', 'ccf', 'cas', 'xr', 'jcr', 'field', 'sub', 'state', 'kind', 'year']
      : s.type === 'c'
        ? ['ccf', 'sub', 'state', 'kind', 'year', 'core', 'thcpl', 'xr']
        : ['ccf', 'sub', 'mode', 'cas', 'xr', 'jcr', 'field', 'state', 'kind', 'core', 'thcpl', 'year'];
  f.innerHTML =
    `<div class="f-head">${icon('SlidersHorizontal', 17)}${t('筛选条件', 'Filters')}${button('reset', icon('RotateCcw', 14) + t('重置', 'Reset'), 'reset')}${button('closeFilters', icon('X'), 'mobile sq', '', t('关闭', 'Close'))}</div>` +
    order.map((k) => filterBlock(k, codes[k])).join('') +
    '<div class="switches">' +
    [s.nav === 'timeline' ? 'past' : 'hidePast', ...(s.type !== 'c' ? ['oa', 'top'] : [])]
      .map((k) => button('flag', title(k) + '<i></i>', s[k] ? 'sel' : '', k))
      .join('') +
    '</div>' +
    button('closeFilters', t('查看结果', 'View results'), 'primary mobile done');
  f.querySelectorAll('details').forEach(
    (el) =>
      (el.ontoggle = () => {
        if (el.isConnected) el.open ? opened.add(el.dataset.key) : opened.delete(el.dataset.key);
      }),
  );
  f.querySelectorAll('[data-a="filter"],[data-a="flag"]').forEach((b) =>
    b.setAttribute('aria-pressed', b.classList.contains('sel')),
  );
}
function select(id, o, v, cl = '') {
  return `<label class="select ${cl}">${id === 'sort' ? icon('ArrowUpDown', 15) : ''}<select aria-label="${id === 'sort' ? t('排序', 'Sort') : esc(id)}" id="${id}">${Object.entries(
    o,
  )
    .map(([k, l]) => `<option ${v === k ? 'selected' : ''} value="${esc(k)}">${esc(l)}</option>`)
    .join('')}</select>${icon('ChevronDown', 14)}</label>`;
}
function tools() {
  const tl = s.nav === 'timeline';
  const a = Object.keys(s).filter((k) => title(k) && s[k]);
  const tabs = [
    ['all', t('全部', 'All'), 'Layers3'],
    ['j', t('期刊', 'Journals'), 'BookOpen'],
    ['c', t('会议', 'Conferences'), 'CalendarDays'],
  ];
  $('tools').innerHTML =
    `<div class="tabs">${tabs.map(([k, l, i]) => button('type', icon(i) + l, s.type === k ? 'selected' : '', k)).join('')}</div><div class="display">
  ${button('filters', icon('SlidersHorizontal', 16) + t('筛选', 'Filters') + (a.length ? ' ' + a.length : ''), 'mobile')}
  ${tl ? button('onlySaved', icon('Star') + t('仅收藏', 'Saved only'), s.onlySaved ? 'accent' : '') : select('sort', opts().sort, s.sort)}
  <div class="view">${(tl
    ? [
        ['cards', 'List', t('时间线', 'Timeline')],
        ['table', 'CalendarDays', t('月历', 'Month')],
      ]
    : [
        ['cards', 'List', t('列表', 'List')],
        ['table', 'Table2', t('表格', 'Table')],
      ]
  )
    .map(([k, i, l]) => button('view', icon(i, 17), 'sq ' + (k === view ? 'sel' : ''), k, l))
    .join('')}</div></div>`;
  $('active').innerHTML =
    a
      .map((k) =>
        vals(k)
          .map((v) =>
            button(
              'remove',
              esc(
                ['top', 'oa', 'past', 'hidePast'].includes(k)
                  ? title(k)
                  : k === 'base'
                    ? date(+v)
                    : (['cas', 'xr', 'ccf', 'core', 'thcpl'].includes(k) ? title(k) + ' ' : '') + label(k, v),
              ) + icon('X', 13),
              'chip',
              k + '|' + v,
            ),
          )
          .join(''),
      )
      .join('') + (a.length ? button('reset', t('清空筛选', 'Clear all'), 'muted') : '');
}

const tag = (x, cl = '') => `<span class="tag ${cl}">${esc(x)}</span>`;
const topMark = (top) => (top ? '<span class="top-mark">Top</span>' : '');
function tierTag(source, tier, top, field = '') {
  if (!tier) return '';
  const cas = source === 'cas';
  const name = cas ? t('中科院 25', 'CAS 25') : t('新锐 26', 'XR 26');
  const category = field ? ' ' + fieldName(field) : '';
  return `<span class="tag ${cas ? 'A' : 'B'}" data-source="${source}">${esc(name + category + '  ' + label(source, tier))}${topMark(top)}</span>`;
}
function badges(r) {
  const c = r.type === 'c',
    ccf = r.ccf === 'N' ? '' : tag('CCF ' + r.ccf, r.ccf);
  if (c)
    return (
      ccf +
      (r.core !== 'N' ? tag('CORE ' + r.core) : '') +
      (r.thcpl !== 'N' ? tag('TH-CPL ' + r.thcpl) : '') +
      (r.xr ? tag(t('新锐 1 区', 'XR 1'), 'B') : '')
    );
  return (
    tierTag('cas', r.cas, r.casTop) +
    tierTag('xr', r.xr, r.xrTop, r.xr2 ? r.xrField : '') +
    tierTag('xr', r.xr2, r.xrTop2, r.xrField2) +
    (r.jcr?.length ? tag('JCR ' + r.jcr[0], 'C') : '') +
    ccf +
    (r.warning ? tag('Under Review', 'warn') : '')
  );
}
const metric = (a) => (a ? (a.rate * 100).toFixed(1) + '%' : '');
const entryTitle = (r) =>
  r.type === 'c' ? r.title + (r.edition ? ' ' + r.edition.year : '') : r.abbr || r.title;
function count(t0) {
  const sec = t0 - now(),
    n = Math.max(0, sec),
    h = Math.floor(n / 3600) % 24,
    m = Math.floor(n / 60) % 60,
    ss = n % 60;
  if (sec <= 0) return t('已截止', 'Passed');
  return `${Math.floor(n / 86400)}<small> ${t('天', 'd')} </small>${[h, m, ss].map((x) => String(x).padStart(2, '0')).join(':')}`;
}
function ticks() {
  let done = false;
  document.querySelectorAll('[data-time]').forEach((el) => {
    el.innerHTML = count(+el.dataset.time);
    if (+el.dataset.time <= now()) done = true;
  });
  if (done && !s.base) loadData();
}

function historyButton(r) {
  if (r.type === 'j' && r.callCount)
    return button(
      'history',
      icon('History', 15) + t('历年投稿', 'Calls') + ' (' + r.callCount + ')',
      'history-link',
      r.id,
    );
  if (!r.editionCount) return '';
  return button(
    'history',
    icon('History', 15) + t('历届日程', 'History') + ' (' + r.editionCount + ')',
    'history-link',
    r.id,
  );
}
function previousDate(r) {
  const edge = r.lastEvent || r.lastSubmission;
  if (!edge) return '';
  const label =
    edge.kind === 'paper'
      ? edge.year === r.edition?.year
        ? t('上次全文截止', 'Last paper deadline')
        : edge.year + t(' 届全文截止', ' paper deadline')
      : roundTitle(edge.kind);
  return `<small class="last-date">${label}<br>${esc(edge.date || date(edge.at))}</small>`;
}
function right(r) {
  const n = r.next;
  if (!n || r.state !== 'upcoming')
    return r.type === 'j'
      ? `<div class="impact">${r.impact ? 'IF ' + esc(r.impact) : ''}</div><small>${r.lastEvent ? t('上次记录 ', 'Last listed ') + esc(r.lastEvent.date || date(r.lastEvent.at, true)) : esc(label('mode', r.mode))}</small>`
      : `<b class="inactive">${!r.edition ? t('暂无日程', 'No dates') : opts().state[r.state]}</b>${previousDate(r)}`;
  if (n.date && n.kind === 'open')
    return '<span>' + opts().kind.open + '</span><b class="impact">' + esc(n.date) + '</b>';
  if (n.date)
    return `<span>${esc(roundTitle(n.kind) || opts().kind[n.kind])}</span><b class="impact">${n.date}</b>`;
  return `<div class="clock-label">${icon('Clock3', 14)}${{ paper: t('全文截止', 'Paper deadline'), abstract: t('摘要截止', 'Abstract deadline') }[n.kind] || opts().kind[n.kind]}${n.round > 1 ? ' / R' + n.round : ''}</div><strong class="${n.at - now() < 86400 ? 'red' : n.at - now() < 259200 ? 'orange' : ''}" data-time="${n.at}">${count(n.at)}</strong><small>${date(n.at)}</small>`;
}
const meta = (ico, s) => (s ? `<span>${icon(ico, 15)}${esc(s)}</span>` : '');
function card(r) {
  const c = r.type === 'c',
    e = r.edition,
    id = esc(r.id);
  let desc = c ? r.description : r.abbr ? r.title : r.publisher;
  const href = c ? e?.link : r.next?.url || r.guide;
  return `<article class="venue" data-item="${id}">
  <div class="vmain"><div class="vtitle">${button('open', esc(entryTitle(r)), 'name', r.id)}${href ? link(href, icon('ArrowUpRight', 17), 'out') : ''}<div class="tags">${badges(r)}</div></div>
  ${desc ? '<div class="desc">' + esc(desc) + '</div>' : ''}
  <div class="meta">${c ? meta(groups[r.sub][2], subName(r.sub)) + meta('MapPin', e?.place) + meta('CalendarDays', e?.date) + meta('ChartNoAxesCombined', r.rate ? metric(r.rate) + ' (' + r.rate.year + ')' : '') + historyButton(r) : meta('BookOpen', fieldName(r.casField || r.xrField) || t('期刊', 'Journal')) + meta('FileText', r.issn.length ? 'ISSN ' + r.issn.join(' / ') : '') + meta('ChartNoAxesCombined', r.next && r.impact ? 'IF ' + r.impact : '') + (r.callCount ? callModes(r) + historyButton(r) : '')}</div>
  ${!c && r.next ? '<div class="call">' + esc(r.next.note) + (r.next.origin === 'rule' ? ' / ' + sourceHint(r.next) : '') + '</div>' : ''}</div>
  <div class="clock">${right(r)}</div>${star(r.id)}</article>`;
}
function table(rows) {
  return `<div class="tablebox"><table><thead><tr>${[t('名称', 'Venue'), t('评级与分区', 'Rankings'), t('领域 / 学科', 'Subject'), t('录用率 / 影响因子', 'Rate / IF'), t('日期', 'Date'), ''].map((l) => '<th>' + l + '</th>').join('')}</tr></thead><tbody>${rows.map((r) => `<tr data-item="${esc(r.id)}"><td>${button('open', esc(entryTitle(r)), 'name', r.id)}${historyButton(r)}</td><td><div class="tags">${badges(r)}</div></td><td>${esc(r.type === 'c' ? subName(r.sub) : fieldName(r.casField || r.xrField))}</td><td>${r.type === 'j' ? esc(r.impact) : r.rate ? metric(r.rate) + ' (' + r.rate.year + ')' : '—'}</td><td>${r.next ? esc(r.next.date || date(r.next.at)) + '<br>' + opts().kind[r.next.kind] : r.type === 'j' ? callModes(r) : opts().state[r.state] + previousDate(r)}</td><td>${star(r.id)}</td></tr>`).join('')}</tbody></table></div>`;
}
function results() {
  const d = data,
    tl = s.nav === 'timeline';
  if (!d) return;
  const total = tl ? events.length : d.total;
  $('status').textContent = num(total) + t(' 条结果', total === 1 ? ' result' : ' results');
  if (s.q || Object.keys(s).some((k) => title(k) && s[k])) $('tally').textContent = $('status').textContent;
  else if (s.nav !== 'saved')
    $('tally').innerHTML =
      '<span>' +
      num(data.journals) +
      t(' 种期刊', ' journals') +
      '</span><i></i><span>' +
      num(data.confs) +
      t(' 个会议系列', ' conference series') +
      '</span>';
  $('pages').innerHTML = '';
  if (!total) {
    const empty = s.nav === 'saved' && !favs.size;
    $('list').innerHTML =
      `<div class="empty">${icon(empty ? 'Star' : 'Search', 34)}<h2>${empty ? t('收藏夹还是空的', 'No saved venues') : tl ? t('暂无符合条件的日期', 'No matching dates') : t('没有匹配的期刊或会议', 'No matches')}</h2><p>${empty ? t('点击名称旁的星标，随时查看投稿计划。', 'Use a star to save a venue.') : t('试试其他名称，或放宽筛选条件。', 'Try a new search or remove some filters.')}</p>${button('home', t('返回投稿目录', 'Browse directory'), 'primary')}</div>`;
  } else if (tl) timeline();
  else {
    $('list').innerHTML = view === 'table' ? table(d.rows) : d.rows.map(card).join('');
    const pages = Math.ceil(total / d.size);
    $('pages').innerHTML =
      `<span>${t('共 ', '')}${num(total)} ${t('条', total === 1 ? 'result' : 'results')}</span>` +
      (pages > 1
        ? button('page', icon('ChevronLeft'), 'sq', Math.max(1, d.page - 1), t('上一页', 'Previous')) +
          `<input id="page" type="number" min="1" max="${pages}" aria-label="Page" value="${d.page}"> / ${pages}` +
          button('page', icon('ChevronRight'), 'sq', Math.min(pages, d.page + 1), t('下一页', 'Next'))
        : '');
  }
  $('foot').innerHTML =
    `<span>VenueSift &nbsp; / &nbsp; ${t('本地目录', 'Local directory')}</span>${button('about', t('数据来源与说明', 'Data sources'))}${button('connect', t('MCP 待定', 'MCP (TBD)'))}${link('https://github.com/KiyaLab/venuesift/discussions', t('社区讨论', 'GitHub Discussions'))}`;
}
async function fetchJSON(path, signal) {
  const resp = await fetch(path, { signal });
  if (!resp.ok) throw new Error('Request failed');
  return resp.json();
}
async function loadData() {
  abort?.abort();
  const ctrl = (abort = new AbortController()),
    p = params(),
    tl = s.nav === 'timeline';
  updateUrl();
  $('list').setAttribute('aria-busy', 'true');
  try {
    const [d, e] = await Promise.all([
      fetchJSON('/api/list?' + p, ctrl.signal),
      tl ? fetchJSON('/api/timeline?' + p, ctrl.signal) : Promise.resolve([]),
    ]);
    if (abort !== ctrl) return;
    const first = !data;
    data = d;
    events = e;
    s.page = d.page;
    if (first) {
      header();
      filters();
    }
    results();
  } catch (err) {
    if (ctrl.signal.aborted) return;
    $('list').innerHTML =
      `<div class="empty">${t('目录加载失败', 'Could not load directory')}${button('retry', t('重试', 'Retry'), 'primary')}</div>`;
  } finally {
    if (abort === ctrl) $('list').removeAttribute('aria-busy');
  }
}
function refresh(top = false) {
  const prev = document.activeElement,
    action = prev?.dataset.a,
    value = prev?.dataset.v;
  clearTimeout(timer);
  s.page = 1;
  month = '';
  header();
  filters();
  tools();
  loadData();
  if (action) {
    const next = [...document.querySelectorAll('[data-a]')].find(
      (el) => el.dataset.a === action && el.dataset.v === value,
    );
    next?.focus({ preventScroll: true });
  }
  if (top) window.scrollTo(0, 0);
}
function timeline() {
  const stamp = (e) => e.date || date(e.at, true);
  events.sort((a, b) => stamp(a).localeCompare(stamp(b)) || a.at - b.at);
  if (view === 'cards') {
    let prev = '';
    $('list').innerHTML =
      '<div class="agenda">' +
      events
        .map((e) => {
          const day = stamp(e),
            title = day !== prev ? '<h3>' + day + '</h3>' : '';
          prev = day;
          return (
            title +
            `<div data-item="${esc(e.id)}" data-ed="${esc(e.eid)}" class="event"><time>${e.date ? t('全天', 'All day') : date(e.at).slice(11)}</time>${button('open', esc(e.name) + ' ' + (e.origin ? ' / ' + esc(e.note) : e.year || ''), 'name', e.id)}<span>${e.origin === 'estimated' ? t('推算 ', 'Est. ') : ''}${opts().kind[e.kind]}${e.round > 1 ? ' R' + e.round : ''}</span>${star(e.id)}</div>`
          );
        })
        .join('') +
      '</div>';
  } else {
    if (!month) month = stamp(events[0]).slice(0, 7);
    const [y, m] = month.split('-').map(Number),
      days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let html = `<div class="cal"><div class="cal-head">${button('month', icon('ChevronLeft'), 'sq', '-1', t('上月', 'Previous'))}<b>${month}</b>${button('month', icon('ChevronRight'), 'sq', '1', t('下月', 'Next'))}${button('month', t('今天', 'Today'), 'accent', '0')}</div><div class="week">`;
    html += (en ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : [...'一二三四五六日'])
      .map((z) => '<span>' + z + '</span>')
      .join('');
    html += '<div></div>'.repeat((new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7);
    for (let i = 1; i <= days; i++) {
      const day = month + '-' + String(i).padStart(2, '0');
      html += `<div class="${day === date(now(), true) ? 'today' : ''}">${i}${events
        .filter((e) => stamp(e) === day)
        .map((e) =>
          button(
            'event',
            esc(e.name),
            'tiny',
            e.id + '|' + (e.eid || ''),
            opts().kind[e.kind] + ' ' + (e.date || date(e.at)),
          ),
        )
        .join('')}</div>`;
    }
    $('list').innerHTML = html + '</div></div>';
  }
}
function dialog(name, body, wide = false) {
  panel.className = wide ? 'wide' : '';
  if (panel.contains($('toast'))) document.body.append($('toast'));
  panel.innerHTML = `<div class="p-head"><h2 id="pTitle">${esc(name)}</h2>${button('close', icon('X', 20), 'sq', '', t('关闭', 'Close'))}</div><div class="body">${body}</div>`;
  panel.setAttribute('aria-labelledby', 'pTitle');
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function grid(rows) {
  return (
    '<dl>' +
    rows
      .filter((r) => r[1])
      .map(([a, b, top]) => '<dt>' + esc(a) + '</dt><dd>' + esc(b) + topMark(top) + '</dd>')
      .join('') +
    '</dl>'
  );
}
function section(name, body) {
  return body ? '<h3>' + esc(name) + '</h3>' + body : '';
}
const urlBtn = (url, text) => link(url, esc(text) + icon('ArrowUpRight', 15), 'linkbtn');
function calBtns(t0, ed, r) {
  const p = new URLSearchParams({ ids: r.id, kind: t0.kind, at: t0.at, past: '1' });
  if (ed || t0.eid) p.set('eid', ed?.id || t0.eid);
  const stamp = (x) => new Date(x * 1000).toISOString().replace(/[-:]/g, '').replace('.000Z', 'Z');
  const dates = t0.date
    ? t0.date.replaceAll('-', '') + '/' + stamp(t0.at + 86400).slice(0, 8)
    : stamp(t0.at) + '/' + stamp(t0.at + 900);
  const g = new URLSearchParams({
    action: 'TEMPLATE',
    text: pretty(r) + ' ' + (ed?.year || t0.note || '') + ' ' + opts().kind[t0.kind],
    dates,
    details: [t0.note, ed?.link || t0.url].filter(Boolean).join(' / '),
  });
  return `<div class="links"><a download href="/api/feed.ics?${esc(p)}">${icon('CalendarPlus', 15)} iCal</a>${link('https://calendar.google.com/calendar/render?' + g, 'Google')}</div>`;
}
function callModes(r) {
  const visible = r.modes.filter((v) => v !== 'unknown' || r.modes.length === 1);
  return visible
    .map((v) => '<span class="mechanism ' + esc(v) + '">' + esc(label('mode', v)) + '</span>')
    .join('');
}
function sourceHint(e) {
  return (
    {
      notice: t('征稿消息', 'Call announcement'),
      secondary: t('第三方信息，待核实', 'Third-party listing, unverified'),
      estimated: t('推算，待新公告确认', 'Estimated, pending a new call'),
      rule: t('按规则计算', 'Rule-based'),
      track: t(
        '会议关联投稿',
        'Linked conference track',
      ),
      aoe: t('全球最晚时区，原文仅列日期', 'Anywhere on Earth, date only'),
      eastern: t('美国东部，仅列日期', 'US Eastern, date only'),
    }[e.origin] || t('出版方公告', 'Publisher call')
  );
}
function journalHeader(r) {
  const descriptions = {
    guide: t(
      '已找到期刊投稿入口或往年指南。常规稿的当前收稿规则待核实，请以期刊最新公告为准。',
      'A submission link or earlier guide is available. Check the journal for its current intake policy.',
    ),
    unknown: t(
      '常规稿的收稿时间待核实。投稿前请查阅最新指南。',
      'The regular submission schedule is unverified. Check the latest author instructions.',
    ),
    regular: t(
      '可直接向期刊投稿。常规稿是否全年开放仍需核对，特刊时间仅适用于相应专题。',
      'Submit regular papers directly to the journal. Year-round availability is unconfirmed. Special issue dates apply only to their calls.',
    ),
    rolling: t(
      '常规稿可随时投稿。特刊另有截止日期。',
      'Regular submissions are accepted year-round. Special issues have separate deadlines.',
    ),
  };
  const message = [r.notes?.[+en], !r.notes?.length || r.mode === 'guide' ? descriptions[r.mode] : '']
    .filter(Boolean)
    .join(' ');
  return (
    '<div class="mechanisms">' +
    callModes(r) +
    '</div>' +
    (message ? '<p>' + esc(message) + '</p>' : '') +
    '<div class="actions">' +
    (r.guide ? urlBtn(r.guide, t('期刊与投稿信息', 'Journal & submissions')) : '') +
    (r.extra
      ? urlBtn(
          r.extra,
          /editorialmanager.com|atyponrex.com|manuscriptcentral.com/.test(r.extra)
            ? t('在线投稿', 'Submit a paper')
            : t('补充说明', 'Policy details'),
        )
      : '') +
    '</div>'
  );
}
function journalSchedule(r) {
  if (!r.events.length) return '';
  const groups = new Map();
  for (const e of r.events) {
    if (!groups.has(e.eid)) groups.set(e.eid, []);
    groups.get(e.eid).push(e);
  }
  const upcoming = (e) => (e.dayEnd ?? e.at + (e.date ? 86399 : 0)) >= now();

  const rows = Array.from(groups.values()).map((points) => ({
    points,
    e: points.find((p) => ['paper', 'issue'].includes(p.kind)),
  }));
  const selected =
    rows.find((x) => x.e.eid === activeYear) ||
    rows.find((x) => !['secondary', 'estimated'].includes(x.e.origin) && upcoming(x.e)) ||
    rows.find((x) => upcoming(x.e)) ||
    rows.at(-1);
  activeYear = selected.e.eid;
  const years = [...new Set(rows.map((x) => x.e.year))].sort((a, b) => b - a);
  const body = years
    .map((year) => {
      const subset = rows.filter((x) => x.e.year === year).sort((a, b) => a.e.at - b.e.at);
      const open = year === selected.e.year;
      const count = subset.length;
      const stamp = ({ e }) => e.date || date(e.at, true);
      const range = stamp(subset[0]) + (count > 1 ? ' – ' + stamp(subset.at(-1)) : '');
      const content = subset
        .map(({ e, points }) => {
          const title = esc(e.note) + (e.round > 1 ? ' / R' + e.round : '');
          const show = e.eid === selected.e.eid;
          const scope =
            e.origin === 'secondary'
              ? t('待核实', 'Unverified')
              : e.origin === 'estimated'
                ? t('推算', 'Estimate')
                : e.kind === 'issue'
                  ? t('特刊', 'Special issue')
                  : t('全文', 'Paper');
          const track = e.conf
            ? button(
                'event',
                icon('CalendarDays', 14) + t('查看会期与地点', 'Meeting & location'),
                'linkbtn',
                e.conf + '|' + e.edition,
              )
            : '';
          return (
            '<details class="cycle" ' +
            (show ? 'open' : '') +
            ' data-cycle="' +
            esc(e.eid) +
            '"><summary><span>' +
            title +
            '</span><span>' +
            scope +
            ' ' +
            esc(e.date || date(e.at, true)) +
            '</span>' +
            icon('ChevronDown', 15) +
            '</summary><div class="round"><p>' +
            sourceHint(e) +
            '</p>' +
            points
              .map(
                (p) =>
                  '<div class="point ' +
                  (upcoming(p) ? '' : 'passed') +
                  '" data-kind="' +
                  p.kind +
                  '"><span>' +
                  esc(roundTitle(p.kind) || opts().kind[p.kind]) +
                  '</span><b>' +
                  esc(p.date || date(p.at)) +
                  '</b>' +
                  (!['secondary', 'estimated'].includes(p.origin) ? calBtns(p, null, r) : '') +
                  '</div>',
              )
              .join('') +
            '<div class="actions edition-links">' +
            urlBtn(e.url, t('原始来源', 'Source')) +
            track +
            button('shareEdition', icon('Link2', 14) + t('复制本轮链接', 'Copy link'), 'linkbtn', e.eid) +
            '</div></div></details>'
          );
        })
        .join('');
      return (
        '<details class="edition journal-year" data-year="' +
        year +
        '" ' +
        (open ? 'open' : '') +
        '><summary><b>' +
        year +
        '</b><span class="where">' +
        t(count + ' 轮征稿', count + (count === 1 ? ' call' : ' calls')) +
        '<small>' +
        range +
        '</small></span><span class="round-count">' +
        (subset.some((x) => upcoming(x.e) && !['estimated', 'secondary'].includes(x.e.origin))
          ? t('即将截稿', 'Upcoming')
          : subset.every((x) => x.e.origin === 'secondary')
            ? t('待核实', 'Unverified')
            : subset.every((x) => x.e.origin === 'estimated')
              ? t('推算', 'Estimate')
              : t('已过期', 'Past')) +
        '</span>' +
        icon('ChevronDown', 16) +
        '</summary><div class="edition-content">' +
        content +
        '</div></details>'
      );
    })
    .join('');
  return section(
    t('历年投稿日程', 'Submission history'),
    '<div class="ed-zone">' +
      icon('Globe2', 14) +
      t('显示时区', 'Display zone') +
      ' ' +
      esc(zone) +
      '</div><p class="record-note">' +
      t(
        '按原始全文截止年份分组。具体时刻按所选时区显示，仅有日期的记录保留原日期。只收录有来源的部分征稿。',
        'Grouped by the original submission year. Date-only deadlines keep their original day. Coverage varies by call.',
      ) +
      '</p><div class="editions" id="journalYears">' +
      body +
      '</div>',
  );
}

function journal(r) {
  const detail = (parts) =>
    grid(
      (parts || []).map(([name, rank, pos]) => {
        if (en && /[a-z]/i.test(name) && /\p{Script=Han}/u.test(name)) {
          name =
            name
              .replace(/^[^a-z]+(?=[a-z])/i, '')
              .replace(/\s*\p{Script=Han}.*/u, '')
              .trim() || name;
        }
        if (en) rank = rank.replace(/^(\d)\s*区/, 'Tier $1');
        return [name, [rank, pos].filter(Boolean).join('  ')];
      }),
    );
  return (
    journalHeader(r) +
    journalSchedule(r) +
    grid([
      ['ISSN', r.issn.join(' / ')],
      [t('出版社', 'Publisher'), r.publisher],
      [t('收录', 'Index'), r.index],
      [t('影响因子 (2025)', 'Impact factor (2025)'), r.impact],
      ['CCF 2026', r.ccf === 'N' ? '' : r.ccf + ' / ' + r.subjects.map(subName).join(t('、', ', '))],
    ]) +
    section(
      t('中科院分区 2025', 'CAS 2025'),
      r.cas ? grid([[fieldName(r.casField), r.casRank, r.casTop]]) + detail(r.casSub) : '',
    ) +
    section(
      t('新锐分区 2026', 'XR 2026'),
      r.xr
        ? grid([
            [fieldName(r.xrField), label('xr', r.xr), r.xrTop],
            [fieldName(r.xrField2), r.xr2 ? label('xr', r.xr2) : '', r.xrTop2],
          ]) + detail(r.xrSub)
        : '',
    ) +
    section(t('JCR 2026 版 / 2025 数据', 'JCR 2026 / 2025 data'), detail(r.jcrSub)) +
    `<p>${t('未显示的分区在当前来源中没有匹配的值。', 'Unshown rankings have no match in this snapshot.')}</p><div class="actions">${r.issn.length ? urlBtn('https://portal.issn.org/resource/ISSN/' + r.issn[0], 'ISSN Portal') : ''}${urlBtn('https://www.google.com/search?q=' + encodeURIComponent(r.title + ' journal author guidelines'), t('查找投稿指南', 'Find author guidelines'))}</div>`
  );
}

function hasPapers(ed) {
  return ed.events.some((e) => e.kind === 'paper' || e.kind === 'abstract');
}
function dateLabel(v) {
  return !v || v === 'TBD' || v === 'TBA' ? t('未公布', 'Not announced') : v;
}
function editionSummary(ed) {
  const count = ed.timeline.length;
  const info = !hasPapers(ed)
    ? ed.archive || ed.year < +date(now(), true).slice(0, 4)
      ? t('仅有会期', 'Dates only')
      : t('截稿待定', 'Deadline pending')
    : t(count + ' 轮', count + (count === 1 ? ' round' : ' rounds'));
  return `<summary><b>${esc(ed.year)}</b><span class="where">${esc(dateLabel(ed.place))}<small>${esc(dateLabel(ed.date))}</small></span><span class="round-count">${info}</span>${icon('ChevronDown', 16)}</summary>`;
}
function roundTitle(kind) {
  return {
    abstract: t('摘要截止', 'Abstract deadline'),
    paper: t('全文截止', 'Paper deadline'),
    response: t('作者回复截止', 'Rebuttal deadline'),
    decision: t('录用通知', 'Decision'),
    open: t('会议召开', 'Opening'),
  }[kind];
}
function editionBody(r, ed) {
  const point = (e) =>
    `<div data-kind="${e.kind}" class="point ${e.at < now() ? 'passed' : ''}"><span>${roundTitle(e.kind)}</span><b>${esc(e.date || date(e.at))}</b>${calBtns(e, ed, r)}</div>`;
  const op = ed.events.find((a) => a.kind === 'open');
  const finished = op ? op.at + (op.date ? 86400 : 0) < now() : ed.year < +date(now(), true).slice(0, 4);
  const rows = ed.timeline
    .map((a, i) => {
      const items = ed.events.filter((v) => v.round === i + 1);
      const missing = ['abstract', 'paper', 'response', 'decision'].filter(
        (k, idx) =>
          a[['abstract_deadline', 'deadline', 'rebuttal_deadline', 'decision_deadline'][idx]] === 'TBD',
      );
      return `<div class="round"><h4>${t('第 ' + (i + 1) + ' 轮', 'Round ' + (i + 1))}</h4>${a.comment && !/^(?:(?:first|second|third|fourth|\d+(?:st|nd|rd|th)?) round|round ?\d+)$/i.test(a.comment.trim()) ? '<p>' + esc(a.comment) + '</p>' : ''}
    ${items.map(point).join('')}${missing.map((k) => '<div class="point"><span>' + roundTitle(k) + '</span><b>' + (finished ? t('未收录', 'Not recorded') : t('待公布', 'Pending')) + '</b></div>').join('')}</div>`;
    })
    .join('');
  const actions = `<div class="actions edition-links">${urlBtn(ed.link, ed.listing ? t('第三方记录', 'Deadline listing') : ed.archive ? t('征稿公告', 'Call for papers') : t('会议官网', 'Official site'))}${ed.archive ? (ed.source !== ed.link ? urlBtn(ed.source, ed.source.startsWith('https://dblp.org/') ? t('论文集', 'Proceedings') : t('会议官网', 'Official site')) : '') : ''}${button('shareEdition', icon('Link2', 14) + t('复制本届链接', 'Copy edition link'), 'linkbtn', ed.id)}</div>`;
  const source = ed.timezone ? t('原时区 ', 'Source zone ') + esc(ed.timezone) : '';
  let estimate = '';
  if (!finished && !hasPapers(ed) && ed.timeline.some((a) => a.deadline === 'TBD')) {
    const last = r.editions.find((e) => e.year === ed.year - 1);
    for (const [key, kind] of [
      ['abstract_deadline', 'abstract'],
      ['deadline', 'paper'],
    ]) {
      const old = last?.timeline
        .map((a) => a[key])
        .filter((x) => x && x !== 'TBD')
        .sort()[0];
      if (!old) continue;
      const day = String(+old.slice(0, 4) + 1) + old.slice(4, 10);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        new Date(day).toISOString().slice(0, 10) !== day ||
        day < date(now(), true)
      )
        continue;
      estimate +=
        '<p>' +
        t('按上届推算的', 'Estimated ') +
        roundTitle(kind) +
        ' ' +
        day +
        ' (' +
        esc(last.timezone) +
        ')</p>';
    }
  }
  const empty =
    '<p class="record-note">' +
    t(
      '本届已收录会期和地点，暂无可核实的投稿日期。',
      'Meeting dates and location are available. No submission deadline is on file for this edition.',
    ) +
    '</p>';
  return `<div class="edition-content">${actions}<div class="ed-source"><span>${source}</span></div>${rows || empty}${estimate}${op ? point(op) : ''}</div>`;
}
function confDetail(r) {
  if (!r.editions.length) return '<p>' + t('暂未收录历届日程。', 'No edition records yet.') + '</p>';
  const ed = r.editions.find((e) => e.id === activeYear) || r.editions[0];
  const years = Object.fromEntries(r.editions.map((e) => [e.id, String(e.year)]));
  const entries = r.editions
    .map(
      (e) =>
        `<details class="edition" data-ed="${esc(e.id)}" ${expanded.has(e.id) ? 'open' : ''}>${editionSummary(e)}${editionBody(r, e)}</details>`,
    )
    .join('');
  return (
    `<div class="archive-toolbar"><h3>${t('历届日程', 'Edition history')}</h3>${select('edition', years, ed.id)}${r.editions.length > 1 ? button('expandYears', expanded.size === r.editions.length ? t('全部收起', 'Collapse all') : t('全部展开', 'Expand all'), 'accent') : ''}</div>
  <div class="ed-zone">${icon('Globe2', 14)}${t('显示时区', 'Display zone')} ${esc(zone)}</div><div class="editions">${entries}</div>
  <p class="record-note">${t('每届按原始资料列出已收录的节点。仅公布日期的事项保留原日期。', 'Each edition lists the dates available from its sources. Date-only events keep their original date.')}</p>` +
    section(
      t('历年录用率', 'Acceptance history'),
      r.rates
        .map(
          (a) =>
            `<div class="point"><b>${a.year}</b><span>${metric(a)} &nbsp; (${a.accepted} / ${a.submitted})</span>${urlBtn(a.source, t('来源', 'Source'))}</div>`,
        )
        .join(''),
    )
  );
}
let expanded = new Set();
function syncEditions() {
  const nodes = [...panel.querySelectorAll('.edition')];
  expanded = new Set(nodes.filter((d) => d.open).map((d) => d.dataset.ed));
  const button = panel.querySelector('[data-a="expandYears"]');
  if (button)
    button.textContent =
      expanded.size === nodes.length ? t('全部收起', 'Collapse all') : t('全部展开', 'Expand all');
}
function jumpEdition(id) {
  const target = [...panel.querySelectorAll('.edition')].find((d) => d.dataset.ed === id);
  if (!target) return;
  target.open = true;
  activeYear = id;
  $('edition').value = id;
  syncEditions();
  target.scrollIntoView({ block: 'start' });
}
function drawDetail(reveal = false) {
  const r = chosen,
    c = r.type === 'c';
  dialog(
    pretty(r),
    `<div class="actions">${star(r.id)}${badges(r)}${button('share', icon('Share2', 16) + t('分享', 'Share'), 'linkbtn', r.id)}</div><p class="full">${esc(c ? r.description : r.abbr ? r.title : r.cn)}</p>` +
      (c
        ? '<p>' +
          esc(subName(r.sub)) +
          ' ' +
          (r.ccf !== 'N' ? ' / CCF 2026' : '') +
          (r.feedRank ? ' / ' + t('CCFDDL 标记为 ', 'CCFDDL lists ') + esc(r.feedRank) : '') +
          '</p>'
        : '') +
      (c ? confDetail(r) : journal(r)) +
      `<div class="actions">${r.dblp ? urlBtn('https://dblp.org/db/' + (c ? 'conf' : 'journals') + '/' + encodeURIComponent(r.dblp) + '/', 'DBLP') : ''}${button('about', t('数据说明', 'Sources'), 'linkbtn')}</div>`,
    true,
  );
  if (!c && $('journalYears') && activeYear) {
    const node = [...panel.querySelectorAll('.cycle')].find((el) => el.dataset.cycle === activeYear);
    for (const cycle of panel.querySelectorAll('.cycle'))
      cycle.addEventListener('toggle', () => {
        if (cycle.isConnected && cycle.open) activeYear = cycle.dataset.cycle;
      });
    if (reveal && node && node.getBoundingClientRect().top > window.innerHeight * 0.75)
      node.scrollIntoView({ block: 'center' });
  }
  if (c && $('edition')) {
    $('edition').setAttribute('aria-label', t('选择会议年份', 'Select edition'));
    for (const d of panel.querySelectorAll('.edition')) {
      d.addEventListener('toggle', () => {
        if (d.isConnected) syncEditions();
      });
      d.querySelector('summary').addEventListener('click', () => {
        if (!d.open) {
          activeYear = d.dataset.ed;
          $('edition').value = activeYear;
        }
      });
    }
  }
}
let ticket = 0;
async function openItem(id, eid = '') {
  const n = ++ticket;
  dialog(t('详情', 'Details'), '<div class="loading"></div>', true);
  try {
    const r = await fetchJSON('/api/item?id=' + encodeURIComponent(id));
    if (n !== ticket || !panel.open) return;
    chosen = r;
    const shown = data?.rows.find((a) => a.id === id);
    const requested = r.editions?.find((e) => e.id === eid);
    const selected = requested || r.editions?.find((e) => e.id === shown?.edition?.id) || r.editions?.[0];
    activeYear =
      r.type === 'j'
        ? eid ||
          shown?.next?.eid ||
          (shown?.lastEvent &&
          !r.events.some((e) => ['estimated', 'secondary'].includes(e.origin) && e.at >= now())
            ? shown.lastEvent.eid
            : '') ||
          ''
        : selected?.id || '';
    expanded = new Set(activeYear ? [activeYear] : []);
    if (selected && !hasPapers(selected)) {
      const last = r.editions.find((e) => e.year < selected.year && hasPapers(e));
      if (last) {
        if (!requested && !s.year && !s.q.match(/\d{4}$/)) {
          expanded.delete(selected.id);
          activeYear = last.id;
        }
        expanded.add(last.id);
      }
    }
    drawDetail(!!eid);
    if (selected && r.editions.indexOf(selected) > 1) jumpEdition(selected.id);
  } catch {
    if (n === ticket && panel.open)
      dialog(t('加载失败', 'Failed to load'), button('open', t('重试', 'Retry'), 'primary', id));
  }
}

function about() {
  dialog(
    t('本地目录', 'Local directory'),
    '<p>' + t(
      '随附的期刊、会议、评级和日期均为虚构示例。使用真实记录前，请核对来源和使用权限。',
      'The bundled venues, rankings and dates are fictional. Check your sources and permissions before using other records.',
    ) + '</p><div class="actions">' +
      urlBtn('https://github.com/KiyaLab/venuesift', 'GitHub') +
      urlBtn('https://github.com/ccfddl/ccf-deadlines', 'CCFDDL') +
      '<a href="/CCFDDL-LICENSE.txt">CCFDDL license</a></div>',
  );
}
function subscribe() {
  const p = params();
  for (const k of ['base', 'sort', 'page', 'past']) p.delete(k);
  const u = location.origin + '/api/feed.',
    ics = u + 'ics?' + p,
    rss = u + 'xml?' + p;
  dialog(
    t('订阅投稿日历', 'Subscribe to deadlines'),
    `<p>${t('订阅使用当前筛选。更新收藏后请重新生成地址。本地订阅需要日历客户端能访问当前服务器。', 'Feeds use your current filters. Regenerate the URL when your saved venues change. Your calendar app needs access to this server.')}</p>
  <h3>iCalendar</h3><input class="url" readonly value="${esc(ics)}">
  <div class="actions">${button('copy', icon('Copy') + t('复制订阅地址', 'Copy feed'), 'primary', ics)}<a class="linkbtn" href="${esc(ics.replace(/^https?:/, 'webcal:'))}">Apple / Outlook</a><a class="linkbtn" download href="${esc(ics)}">${icon('Download', 15)} .ics</a></div>
  <h3>RSS</h3><div class="actions">${button('copy', icon('Rss') + t('复制 RSS 地址', 'Copy RSS URL'), 'linkbtn', rss)}${urlBtn(rss, t('打开订阅源', 'View feed'))}</div>
  `,
  );
}
function applyZone(preference) {
  const resolved = resolveZone(preference);
  if (preference === zoneMode && resolved === zone) return;
  zoneMode = preference;
  zone = resolved;
  header();
  tools();
  results();
  if (panel.open && ($('edition') || $('journalYears'))) {
    const scroll = panel.scrollTop;
    drawDetail();
    panel.scrollTop = scroll;
  }
}
function previewZone() {
  const field = $('zone');
  if (!panel.open || !field) return;
  const local = systemZone();
  const current = field.value === 'auto' ? local : field.value;
  const offset = new Intl.DateTimeFormat('en', {
    timeZone: current,
    timeZoneName: 'longOffset',
  })
    .formatToParts()
    .find((part) => part.type === 'timeZoneName')?.value;
  $('zonePreview').textContent = current + (offset ? ' (' + offset.replace('GMT', 'UTC') + ')' : '');
  $('followZone').hidden = field.value === 'auto';
  const base = $('base');
  if (base.dataset.system !== local && base.value === base.dataset.original) {
    base.value = s.base ? date(+s.base, false, local).replace(' ', 'T') : '';
    base.dataset.original = base.value;
  }
  base.dataset.system = local;
}
function syncSystemZone() {
  if (document.hidden) return;
  if (zoneMode === 'auto') applyZone('auto');
  if (panel.open && $('zone')) previewZone();
}
function settings() {
  syncSystemZone();
  const zones = [
    ...new Set([
      'Asia/Shanghai',
      'UTC',
      'Etc/GMT+12',
      'America/Los_Angeles',
      'America/New_York',
      'Europe/London',
      systemZone(),
      zone,
      ...(Intl.supportedValuesOf?.('timeZone') || []),
    ]),
  ];
  dialog(
    t('时区与时间', 'Time settings'),
    `<div class="zone-head"><h3 id="zoneLabel">${t('显示时区', 'Display time zone')}</h3><span id="followZone">${button('followZone', t('跟随系统', 'Use system zone'), 'accent')}</span></div>
    ${select('zone', { auto: t('自动跟随系统时区', 'Automatic (follow system)'), ...Object.fromEntries(zones.map((z) => [z, z === 'Etc/GMT+12' ? 'AoE (UTC−12)' : z])) }, zoneMode)}
    <p id="zonePreview" role="status"></p>
  <h3>${t('倒计时基准', 'Reference time')}</h3><p>${t('留空使用实时时钟。自定义时间使用设备本地时区。', 'Leave blank for live time. Enter a fixed instant in your device time zone.')}</p><input type="datetime-local" step="1" id="base" min="2000-01-01T00:00" max="2199-12-31T23:59" value="${s.base ? date(+s.base, false, systemZone()).replace(' ', 'T') : ''}">
  <div class="actions">${button('time', t('保存', 'Save'), 'primary')}${button('live', t('恢复实时', 'Use live time'), 'linkbtn')}</div>`,
  );
  $('zone').setAttribute('aria-labelledby', 'zoneLabel');
  $('zone').setAttribute('aria-describedby', 'zonePreview');
  $('base').dataset.original = $('base').value;
  $('base').dataset.system = systemZone();
  previewZone();
}
function toggleStar(v) {
  if (favs.has(v)) favs.delete(v);
  else favs.add(v);
  save('saved', [...favs]);
  header();
  document.querySelectorAll('[data-a="star"]').forEach((b) => {
    if (b.dataset.v === v) b.outerHTML = star(v);
  });
  toast(favs.has(v) ? t('已加入收藏', 'Saved') : t('已取消收藏', 'Removed'));
  if (s.nav === 'saved' || s.onlySaved) loadData();
}
function navigate(nav) {
  s = { ...defaultQ(), nav };
  $('q').value = '';
  opened = new Set(['ccf', 'sub']);
  refresh(true);
}
function goPage(n) {
  s.page = n;
  loadData();
  document.querySelector('main').scrollIntoView();
}
function setInert(on) {
  for (const el of document.querySelectorAll('header,.hero,.main,footer')) el.inert = on;
}
function closeFilters() {
  if (!document.body.classList.contains('filtering')) return;
  setInert(false);
  document.body.classList.remove('filtering');
  document.querySelector('[data-a="filters"]').focus();
}
const actions = {
  star: toggleStar,
  nav: navigate,
  home: () => navigate('home'),
  open: openItem,
  history: (id) => {
    const row = data.rows.find((a) => a.id === id);
    openItem(id, row?.type === 'j' ? row?.next?.eid || '' : row?.lastSubmission?.eid || row?.edition?.id);
  },
  shareEdition: (id) =>
    copy(location.origin + '/?item=' + encodeURIComponent(chosen.id) + '&edition=' + encodeURIComponent(id)),
  expandYears: () => {
    const entries = panel.querySelectorAll('.edition');
    const show = expanded.size !== entries.length;
    for (const entry of entries) entry.open = show;
    syncEditions();
  },
  event: (v) => openItem(...v.split('|')),
  retry: loadData,
  about,
  subscribe,
  zone: settings,
  close: () => panel.close(),
  filters: () => {
    document.body.classList.add('filtering');
    setInert(true);
    $('filters').querySelector('[data-a="closeFilters"]').focus();
  },
  closeFilters,
  connect: () =>
    dialog(
      t('VenueSift MCP 待定', 'VenueSift MCP (TBD)'),
      '<p>' +
        t(
          '模型上下文协议（Model Context Protocol，MCP）可供助手查询期刊和会议信息。VenueSift 的服务尚未开放，具体计划待定（To Be Determined，TBD）。',
          'The Model Context Protocol (MCP) lets assistants query a service for journal and conference information. VenueSift has no live MCP endpoint yet. The launch date is to be determined (TBD).',
        ) +
        '</p>',
    ),
  share: (v) =>
    copy(
      location.origin +
        '/?item=' +
        encodeURIComponent(v) +
        (activeYear ? '&edition=' + encodeURIComponent(activeYear) : ''),
    ),
  copy,
  dark: () => {
    document.documentElement.classList.add('switch-theme');
    dark = !dark;
    save('dark', dark);
    header();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.documentElement.classList.remove('switch-theme')),
    );
  },
  lang: () => {
    en = !en;
    save('en', en);
    header();
    filters();
    tools();
    results();
  },
  filter: (v) => {
    const [k, x] = v.split('|');
    toggle(k, x);
    if (k === 'state') {
      delete s.past;
      delete s.hidePast;
    }
    refresh();
  },
  flag: (v) => {
    s[v] = s[v] ? '' : '1';
    if (v === 'past' || v === 'hidePast') delete s.state;
    refresh();
  },
  remove: (v) => {
    const [k, x] = v.split('|');
    toggle(k, x);
    refresh();
  },
  reset: () => {
    s = { ...defaultQ(), type: s.type, nav: s.nav };
    $('q').value = '';
    refresh();
  },
  type: (v) => {
    s.type = v;
    for (const k of v === 'j'
      ? ['core', 'thcpl', 'year', 'past', 'hidePast', 'kind']
      : v === 'c'
        ? ['cas', 'jcr', 'field', 'oa', 'top', 'mode', 'kind']
        : [])
      delete s[k];
    if (v !== 'all') delete s.state;
    if (v === 'c' && has('kind', 'issue')) toggle('kind', 'issue');
    if (v === 'c' && ['impact', 'cas', 'jcr'].includes(s.sort)) s.sort = 'date';
    opened = new Set(v === 'j' ? ['mode', 'ccf', 'cas', 'xr', 'jcr'] : ['ccf', 'sub']);
    refresh();
  },
  page: goPage,
  view: (v) => {
    view = v;
    save('view', v);
    updateUrl();
    tools();
    results();
  },
  onlySaved: () => {
    s.onlySaved = s.onlySaved ? '' : '1';
    refresh();
  },
  followZone: () => {
    $('zone').value = 'auto';
    previewZone();
    $('zone').focus();
  },
  time: () => {
    const input = $('base');
    if (!input.reportValidity()) return;
    const pref = $('zone').value;
    const changed = input.value !== input.dataset.original;
    if (changed) s.base = input.value ? Math.floor(new Date(input.value).getTime() / 1000) : '';
    panel.close();
    save('zone', pref);
    applyZone(pref);
    if (changed) refresh();
  },
  live: () => {
    $('base').value = '';
    actions.time();
  },
  month: (v) => {
    if (!+v) month = date(now(), true).slice(0, 7);
    else {
      let [y, m] = month.split('-').map(Number);
      month = new Date(Date.UTC(y, m - 1 + Number(v), 1)).toISOString().slice(0, 7);
    }
    timeline();
  },
};
document.addEventListener('click', (e) => {
  if (e.target === panel) {
    const b = panel.getBoundingClientRect();
    if (e.clientX < b.x || e.clientX > b.right || e.clientY < b.y || e.clientY > b.bottom) panel.close();
    return;
  }
  if (e.target.closest('a,input,select,summary')) return;
  const b = e.target.closest('[data-a]'),
    row = e.target.closest('[data-item]');
  if (b) {
    if (b.dataset.a === 'open' && row?.dataset.ed) openItem(b.dataset.v, row.dataset.ed);
    else actions[b.dataset.a]?.(b.dataset.v);
  } else if (row && !window.getSelection().toString()) openItem(row.dataset.item, row.dataset.ed);
});
document.addEventListener('change', (e) => {
  const a = e.target;
  if (a.id === 'zone') previewZone();
  if (a.id === 'sort') {
    s.sort = a.value;
    refresh();
  }
  if (a.id === 'edition') {
    jumpEdition(a.value);
  }
  if (a.id === 'page') goPage(Math.min(+a.max, Math.max(1, Math.floor(+a.value))));
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeFilters();
  if (e.key === 'Tab' && document.body.classList.contains('filtering')) {
    const focusable = [...$('filters').querySelectorAll('button,summary')].filter((b) => b.offsetWidth);
    if (e.shiftKey && e.target === focusable[0]) {
      e.preventDefault();
      focusable.at(-1).focus();
    }
    if (!e.shiftKey && e.target === focusable.at(-1)) {
      e.preventDefault();
      focusable[0].focus();
    }
  }
  if (e.key === '/' && !panel.open && !e.target.closest('input,select')) {
    e.preventDefault();
    $('q').focus();
  }
  if (e.key === 'Enter' && e.target.id === 'page') e.target.blur();
});
$('shade').onclick = closeFilters;
$('q').oninput = (e) => {
  s.q = e.target.value;
  s.page = 1;
  month = '';
  clearTimeout(timer);
  timer = setTimeout(loadData, 200);
};
window.addEventListener('resize', () => {
  ribbon();
  if (innerWidth > 960) closeFilters();
});
window.addEventListener('focus', syncSystemZone);
window.addEventListener('pageshow', syncSystemZone);
document.addEventListener('visibilitychange', syncSystemZone);
setInterval(syncSystemZone, 15000);
window.addEventListener('storage', (event) => {
  if (event.key === 'venues.zone' || event.key === null) {
    const unedited = $('zone')?.value === zoneMode;
    applyZone(savedZone());
    if (panel.open && unedited) {
      if (zoneMode !== 'auto' && ![...$('zone').options].some((entry) => entry.value === zoneMode))
        $('zone').add(new Option(zoneMode, zoneMode));
      $('zone').value = zoneMode;
      previewZone();
    }
    if (event.key) return;
  }
  favs = new Set(get('saved', []));
  header();
  loadData();
});
readUrl();
if (s.type === 'j') opened = new Set(['mode', 'cas', 'xr', 'jcr', 'ccf']);
header();
filters();
tools();
const initialItem = new URLSearchParams(location.search).get('item');
const initialEdition = new URLSearchParams(location.search).get('edition');
loadData().then(() => {
  if (initialItem) openItem(initialItem, initialEdition);
});
setInterval(ticks, 1000);
