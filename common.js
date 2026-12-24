// 팀 목록과 기본값. 팀명이나 선수가 바뀌면 여기만 고치면 됩니다. members는 탑, 정글, 미드, 원딜, 서폿 순서
const TEAMS = [
  { name: '갱생불가', captain: '갱맘', members: ['한동숙', '소우릎', '갱맘', '조강현', '인간젤리'] },
  { name: '뱅어택', captain: '뱅', members: ['얍얍', '고수달', '헤징', '뱅', '니니아'] },
  { name: '베릴클럽', captain: '베릴', members: ['파카', '꼴랑이', '빅헤드', '서새봄', '베릴'] },
  { name: '찬밥', captain: '앰비션', members: ['룩삼', '앰비션', '피닉스박', '따효니', '탬탬버린'] },
  { name: '하면하지', captain: '큐베', members: ['러너', '큐베', '네클릿', '플러리', '던'] },
  { name: '호종사랑단', captain: '플레임', members: ['플레임', '삼식', '소풍왔니', '괴물쥐', '다주'] },
];
// 1920x1080 기준. 점수판 양끝의 빈 공간(드래곤 아이콘 바깥쪽)을 덮는 위치
const DEFAULT_PLATE = { shift: 0, y: 0, width: 245, height: 62, size: 30 };
const INNER_EDGE = 482;
const SETS = 2; // BO2
const SCREENS = ['pick', 'wait', 'wait2', 'wait3']; // 'game'은 기본값이라 저장하지 않는다
const DEFAULT_STATE = {
  left: '갱생불가',
  right: '하면하지',
  leftWins: 0,
  rightWins: 0,
  visible: true,
  captain: true, // 팀명 아래에 팀장 이름 표시
  names: true, // 경기 화면 양옆 선수 닉네임 표시
  odds: false, // 대기화면 1, 2의 순위표에 진출 확률 표시
  screen: 'game', // 방송에 띄울 화면. 'game' = 인게임, 'pick' = 밴픽, 'wait' = 대기 1(오늘 대진), 'wait2' = 대기 2(1~5일차), 'wait3' = 대기 3(풀리그 결과)
  reload: 0, // 컨트롤러에서 '오버레이 새로고침'을 누른 시각
  duel: '', // 4·5위 결정전(단판)에서 이긴 팀
  duelSet: '', // 컨트롤러가 팀 선택을 자동으로 맞춘 4·5위 결정전('팀|팀'). 같은 경기에서 두 번 맞추지 않으려고 남긴다
  foe: '', // 대기화면 3에서 1위가 고른 플레이오프 1경기 상대 팀
  plate: DEFAULT_PLATE,
};
// 받은 값을 정해진 형식으로만 받아들인다
function fullState(s) {
  s = s || {};
  const text = (v, d) => typeof v === 'string' ? v.slice(0, 20) : d;
  const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
  const wins = v => Math.min(SETS, Math.max(0, Math.round(num(v, 0))));
  const plate = {};
  for (const k in DEFAULT_PLATE) plate[k] = num((s.plate || {})[k], DEFAULT_PLATE[k]);
  // 기본 높이가 61이던 때(한국 시각 2026-12-23 새벽 1시 전)에 저장된 61은 새 기본값으로 읽는다. 그 뒤에 직접 고른 61은 그대로 둔다
  if (plate.height === 61 && s.t < Date.UTC(2026, 11, 22, 16)) plate.height = DEFAULT_PLATE.height;
  return { left: text(s.left, DEFAULT_STATE.left), right: text(s.right, DEFAULT_STATE.right), leftWins: wins(s.leftWins), rightWins: wins(s.rightWins),
    visible: s.visible !== false, captain: s.captain !== false, names: s.names !== false, odds: s.odds === undefined ? s.hold === false : s.odds === true, screen: SCREENS.includes(s.screen) ? s.screen : 'game', reload: num(s.reload, 0), duel: text(s.duel, ''), duelSet: typeof s.duelSet === 'string' ? s.duelSet.slice(0, 41) : '', foe: text(s.foe, ''), plate };
}
// 순위표. 시트를 읽는 프로그램이 board에 { t, rows: [{ rank, name, w, d, l, p }], day: { name, date, games: [{ n, a, b, x, y }] }, days: [day, ...] }로 올린다. day는 오늘 대진과 점수, days는 모든 일차다. 한 줄이라도 이상하면 null을 돌려주고 이전 표를 그대로 쓴다
function fullBoard(b) {
  const rows = b && b.rows, count = v => typeof v === 'number' && v >= 0 && v < 1000 && Math.floor(v) === v;
  if (!Array.isArray(rows) || !rows.length || rows.length > 8 || typeof b.t !== 'number') return null;
  const names = new Set(rows.map(r => r && r.name));
  if (names.size !== rows.length || !rows.every(r => r && typeof r.name === 'string' && r.name.trim() && r.name.length <= 20 && [r.rank, r.w, r.d, r.l, r.p].every(count))) return null;
  const text = v => typeof v === 'string' && v.trim() && v.length <= 20, wins = v => v === 0 || v === 1 || v === 2;
  const fullDay = d => d && text(d.name) && text(d.date) && Array.isArray(d.games) && d.games.length && d.games.length <= 4
    && d.games.every(g => g && count(g.n) && text(g.a) && text(g.b) && wins(g.x) && wins(g.y)) ? { name: d.name, date: d.date, games: d.games } : null;
  const days = Array.isArray(b.days) && b.days.length && b.days.length <= 7 && b.days.every(fullDay) ? b.days.map(fullDay) : null;
  // 세트 기록. 진출 확률과 풀리그 결과 판정에 쓴다. 없어도 되고, 이상하면 그 값만 버린다. sets = 경기 순서대로 'a1773 b1800'(이긴 쪽과 경기 시간(초). 승패가 없으면 -, 시간이 없으면 0)
  const set = v => { const m = /^([ab-])(\d{1,5})$/.exec(v); return m && { w: m[1] === '-' ? '' : m[1], t: +m[2] }; };
  const sets = Array.isArray(b.sets) && b.sets.length <= 28 ? b.sets.map(v => String(v).split(' ').map(set)) : null;
  return { t: b.t, day: fullDay(b.day), days, sets: sets && sets.every(g => g.length === 2 && g.every(Boolean)) ? sets : null, rows: rows.map(r => ({ rank: r.rank, name: r.name, w: r.w, d: r.d, l: r.l, p: r.p })) };
}
const DB = typeof FIREBASE_URL === 'string' ? FIREBASE_URL.replace(/\/+$/, '') : '';
// 서버의 변경을 실시간으로 받는다. 끊기면 알아서 다시 연결한다. path를 주면 방 대신 그 위치를 받는다
function listen(room, onData, onLink, path) {
  let es, seen = 0, cache = null;
  const apply = patch => e => {
    seen = Date.now();
    const m = JSON.parse(e.data), keys = m.path.split('/').filter(Boolean);
    const root = { v: cache }; let at = root, key = 'v';
    for (const k of keys) { if (!at[key] || typeof at[key] !== 'object') at[key] = {}; at = at[key]; key = k; }
    at[key] = patch ? Object.assign({}, at[key], m.data) : m.data;
    cache = root.v; onLink(true); onData(cache);
  };
  const open = () => {
    if (es) es.close();
    seen = Date.now(); es = new EventSource(DB + (path || '/rooms/' + room + '/state') + '.json');
    es.addEventListener('put', apply(false)); es.addEventListener('patch', apply(true));
    es.addEventListener('keep-alive', () => { seen = Date.now(); onLink(true); });
    es.addEventListener('cancel', () => { es.close(); onLink(false); });
    es.onerror = () => onLink(false);
  };
  open();
  setInterval(() => { const quiet = Date.now() - seen; if (quiet > 75000 || (es.readyState === 2 && quiet > 5000)) open(); }, 2000);
}
// 오버레이 자동 업데이트. 새 버전이 올라오면 다음 중 하나일 때 다시 불러온다. 실패하면 지금 화면을 그대로 둔다
//  1) 화면에 안 보일 때  2) OBS가 방송도 녹화도 하지 않을 때  3) 컨트롤러 버튼을 눌러 화면이 바뀔 때(방송 중에도)
// 새 버전 확인은 5분마다, 그리고 버튼을 누를 때마다(3초에 한 번까지) 한다
const UPDATE = { every: 5 * 60e3, settle: 60e3, same: 60e3, press: 3000, hidden: 3000 };
// OBS가 방송, 녹화, 가상 카메라를 모두 쉬고 있으면 true. 알 수 없으면 방송 중으로 본다
const obsIdle = () => new Promise(done => {
  setTimeout(done, 1000, false);
  try { window.obsstudio.getStatus(s => done(!!s && s.streaming === false && s.recording === false && !s.virtualcam)); } catch (e) { done(false); }
});
// 컨트롤러의 값이 올 때마다 부를 함수를 돌려준다
function autoUpdate() {
  const mine = Date.parse(document.lastModified); // 지금 떠 있는 파일의 수정 시각
  if (!/^https?:$/.test(location.protocol) || !mine) return () => {};
  let shown = true, busy = false, timer = 0, again = false, asked = 0, last = '';
  const hidden = () => document.hidden || !shown;
  // 새 버전이면 그 수정 시각, 아니면 0. 배포가 자리 잡도록 올린 지 1분이 지난 것만 받는다.
  // 같은 배포라도 서버마다 수정 시각이 몇 초씩 달라서 1분 안쪽 차이는 같은 버전으로 본다
  const newer = async () => {
    const r = await fetch(location.pathname + '?u=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
    const made = Date.parse(r.headers.get('last-modified')), now = Date.parse(r.headers.get('date'));
    return r.ok && made > mine + UPDATE.same && now - made > UPDATE.settle ? made : 0;
  };
  // 브라우저에 저장된 옛 js를 새것으로 바꾼다. 하나라도 못 받거나 아직 옛 파일이면 다시 불러오지 않는다
  const freshen = made => Promise.all([...document.scripts].filter(s => s.src.startsWith(location.origin + '/')).map(async s => {
    const r = await fetch(s.src, { cache: 'no-cache' });
    await r.text();
    if (!r.ok || Date.parse(r.headers.get('last-modified')) < made - UPDATE.same) throw new Error('old');
  }));
  const check = async pressed => {
    if (busy) { again = again || pressed; return; } // 확인하는 중에 누른 버튼은 끝난 뒤 처리한다
    busy = true;
    try {
      const made = await newer(), q = new URLSearchParams(location.search);
      // 같은 버전으로 두 번 시도하지 않는다. 주소 뒤 옵션과 개인키(#)는 그대로 둔다
      const fresh = made && Math.abs(made - q.get('u')) > UPDATE.same;
      if (fresh && (pressed || hidden() || await obsIdle())) {
        await freshen(made);
        // 새 화면이 서버를 기다리는 동안 비지 않도록 지금 값을 넘긴다
        try { sessionStorage.setItem('last', JSON.stringify([location.hash, last])); } catch (e) {}
        q.set('u', made); location.replace(location.pathname + '?' + q + location.hash);
      }
    } catch (e) {}
    busy = false;
    if (again) { again = false; check(true); }
  };
  // 장면을 잠깐 넘겼다 돌아올 수 있으니 3초 넘게 안 보일 때만 확인한다
  const later = () => { clearTimeout(timer); if (hidden()) timer = setTimeout(() => { if (hidden()) check(false); }, UPDATE.hidden); };
  document.addEventListener('visibilitychange', later);
  addEventListener('obsSourceVisibleChanged', e => { shown = !(e.detail && e.detail.visible === false); later(); });
  setInterval(() => check(false), UPDATE.every);
  // 처음 받은 값이나 다시 연결되어 똑같이 온 값은 버튼 조작이 아니다
  return state => {
    const now = JSON.stringify(state), pressed = last && now !== last;
    last = now;
    if (pressed && Date.now() - asked > UPDATE.press) { asked = Date.now(); check(true); }
  };
}
// 새로고침 신호. 처음 받은 값은 기준으로만 삼고, 그 뒤에 다른 숫자로 바뀌면 한 번만 true를 돌려준다. 그래서 다시 열려도 되풀이되지 않는다
//  - 오버레이 하나: 방의 state/reload. 컨트롤러 버튼이 쓴다
//  - 모든 오버레이: board/reload. Firebase 콘솔에서만 쓸 수 있다. 시트에서 새 순위표가 오면 지워지지만 문제없다
function reloadSignal() {
  let was;
  return v => {
    v = typeof v === 'number' && isFinite(v) ? v : 0;
    const go = was !== undefined && v !== 0 && v !== was;
    was = v;
    return go;
  };
}
// 저장된 옛 파일을 모두 새로 받은 뒤 다시 연다. 하나라도 못 받으면 지금 화면을 그대로 두고 3초 뒤 다시 해 본다
let reloading = false;
async function reloadNow(state) {
  if (reloading) return;
  reloading = true;
  for (let i = 0; i < 5; i++) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      const files = [...document.scripts, ...document.querySelectorAll('iframe')].map(e => e.src).filter(src => src.startsWith(location.origin + '/'));
      const q = new URLSearchParams(location.search);
      q.set('r', Date.now());
      const next = location.pathname + '?' + q;
      await Promise.all([next, '../common.js', ...files].map(async f => { const r = await fetch(f, { cache: 'reload', signal: stop.signal }); await r.text(); if (!r.ok) throw new Error(f); }));
      // 새 화면이 서버를 기다리는 동안 비지 않도록 지금 값을 넘긴다
      try { if (state) sessionStorage.setItem('last', JSON.stringify([location.hash, JSON.stringify(state)])); } catch (e) {}
      return location.replace(next + location.hash);
    } catch (e) { clearTimeout(timer); stop.abort(); await new Promise(r => setTimeout(r, 3000)); }
  }
  reloading = false;
}
// 자동 업데이트로 다시 열렸으면 직전 값을 돌려준다. 한 번만 쓴다
function carried() {
  try {
    const [hash, last] = JSON.parse(sessionStorage.getItem('last'));
    sessionStorage.removeItem('last');
    return hash === location.hash ? JSON.parse(last) : null;
  } catch (e) { return null; }
}
// 여러 위치를 한 번에 쓴다. 'ok' | 'denied' | 'offline'
async function patchDb(body) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(DB + '/.json?print=silent', { method: 'PATCH', body: JSON.stringify(body), signal: stop.signal });
    return r.ok ? 'ok' : r.status === 401 || r.status === 403 ? 'denied' : 'offline';
  } catch (e) { return 'offline'; } finally { clearTimeout(timer); }
}
// room = 오버레이 주소에 들어가는 개인키(보기용), secret = 컨트롤러 브라우저에만 남는 조종용 값
const randomKey = n => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', a = []; while (a.length < n) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < A.length * 4) a.push(A[x % A.length]); } return a.join(''); };
const at = (room, path) => 'rooms/' + room + '/' + path;
// secret과 새 번호 t를 함께 보내야만 서버 규칙을 통과한다
// 닉네임은 껐을 때만 names: false로, 화면은 인게임이 아닐 때만 screen으로, 새로고침 신호는 보낸 적이 있을 때만 reload로 저장한다. 항목이 없으면 기본값이다
const writeState = (room, secret, state, t) => {
  const body = { ...state, t };
  if (body.names !== false) delete body.names;
  // 진출 확률은 켰을 때만 hold: false로 저장한다. 예전에 쓰던 이름이라 DB 규칙을 바꾸지 않아도 받아 준다
  if (body.odds) body.hold = false;
  delete body.odds;
  if (!SCREENS.includes(body.screen)) delete body.screen;
  if (!body.reload) delete body.reload;
  if (!body.duel) delete body.duel;
  if (!body.duelSet) delete body.duelSet;
  if (!body.foe) delete body.foe;
  return patchDb({ [at(room, 'state')]: body, [at(room, 'w/' + secret + '/t')]: t });
};
// 처음이면 이 개인키의 주인으로 등록하고, 이미 등록됐으면 주인이 맞는지 확인한다
async function claim(room, secret) {
  const check = () => patchDb({ [at(room, 'w/' + secret + '/check')]: true });
  const r = await check();
  if (r !== 'denied') return r;
  const made = await patchDb({ [at(room, 'owner')]: secret });
  return made === 'ok' ? check() : made;
}
