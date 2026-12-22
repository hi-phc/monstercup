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
    visible: s.visible !== false, captain: s.captain !== false, plate };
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
const writeState = (room, secret, state, t) => patchDb({ [at(room, 'state')]: { ...state, t }, [at(room, 'w/' + secret + '/t')]: t });
// 처음이면 이 개인키의 주인으로 등록하고, 이미 등록됐으면 주인이 맞는지 확인한다
async function claim(room, secret) {
  const check = () => patchDb({ [at(room, 'w/' + secret + '/check')]: true });
  const r = await check();
  if (r !== 'denied') return r;
  const made = await patchDb({ [at(room, 'owner')]: secret });
  return made === 'ok' ? check() : made;
}
