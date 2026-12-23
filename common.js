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
const DEFAULT_STATE = {
  left: '갱생불가',
  right: '하면하지',
  leftWins: 0,
  rightWins: 0,
  visible: true,
  captain: true, // 팀명 아래에 팀장 이름 표시
  names: true, // 경기 화면 양옆 선수 닉네임 표시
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
    visible: s.visible !== false, captain: s.captain !== false, names: s.names !== false, plate };
}
const DB = typeof FIREBASE_URL === 'string' ? FIREBASE_URL.replace(/\/+$/, '') : '';
// 서버의 변경을 실시간으로 받는다. 끊기면 알아서 다시 연결한다
function listen(room, onData, onLink) {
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
    seen = Date.now(); es = new EventSource(DB + '/rooms/' + room + '/state.json');
    es.addEventListener('put', apply(false)); es.addEventListener('patch', apply(true));
    es.addEventListener('keep-alive', () => { seen = Date.now(); onLink(true); });
    es.addEventListener('cancel', () => { es.close(); onLink(false); });
    es.onerror = () => onLink(false);
  };
  open();
  setInterval(() => { const quiet = Date.now() - seen; if (quiet > 75000 || (es.readyState === 2 && quiet > 5000)) open(); }, 2000);
}
// 오버레이 자동 업데이트. 새 버전이 올라오면 방송 화면에 안 보이는 동안에만 다시 불러온다. 실패하면 지금 화면을 그대로 둔다
const UPDATE = { every: 5 * 60e3, settle: 11 * 60e3, hidden: 3000 };
function autoUpdate() {
  const mine = Date.parse(document.lastModified); // 지금 떠 있는 파일의 수정 시각
  if (!/^https?:$/.test(location.protocol) || !mine) return;
  let shown = true, busy = false, timer = 0;
  const hidden = () => document.hidden || !shown;
  // 새 버전이면 그 수정 시각, 아니면 0. 캐시(10분)가 모두 끝나도록 올린 지 11분이 지난 것만 받는다
  const newer = async () => {
    const r = await fetch(location.pathname + '?u=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
    const made = Date.parse(r.headers.get('last-modified')), now = Date.parse(r.headers.get('date'));
    return r.ok && made > mine && now - made > UPDATE.settle ? made : 0;
  };
  const check = async () => {
    if (busy || !hidden()) return;
    busy = true;
    try {
      const made = await newer(), q = new URLSearchParams(location.search);
      // 같은 버전으로 두 번 시도하지 않는다. 주소 뒤 옵션과 개인키(#)는 그대로 둔다
      if (made && hidden() && q.get('u') !== String(made)) { q.set('u', made); location.replace(location.pathname + '?' + q + location.hash); }
    } catch (e) {}
    busy = false;
  };
  // 장면을 잠깐 넘겼다 돌아올 수 있으니 3초 넘게 안 보일 때만 확인한다
  const later = () => { clearTimeout(timer); if (hidden()) timer = setTimeout(check, UPDATE.hidden); };
  document.addEventListener('visibilitychange', later);
  addEventListener('obsSourceVisibleChanged', e => { shown = !(e.detail && e.detail.visible === false); later(); });
  setInterval(check, UPDATE.every);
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
// 닉네임은 껐을 때만 names: false로 저장한다. 켜진 상태는 항목이 없는 것과 같다
const writeState = (room, secret, state, t) => {
  const body = { ...state, t };
  if (body.names !== false) delete body.names;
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
