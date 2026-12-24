// 풀리그 결과 판정. 대기화면 3, 컨트롤러, 밴픽화면이 함께 쓴다. 고치면 세 곳의 judge.js?v= 숫자도 올린다
/* ---- 판정 ----
   순위: 승점 > 세트 득실 > 승자승(동률 팀끼리의 경기에서 얻은 승점) > 평균 승리 시간(짧은 팀) > 추첨. 승자승까지 같은 묶음이 4위와 5위에 걸치면 두 팀이 단판으로 가린다
   받는 값: sets(경기마다 두 세트의 { w: 이긴 쪽 'a'나 'b', t: 초 }), duel({ a, b, w, t } = 4·5위전). 시트의 순위는 4·5위전 결과를 반영하지 못할 수 있어 쓰지 않는다
   풀리그의 승패나 경기 시간이 하나라도 비었으면 missing에 적고 판정하지 않는다. 4·5위전은 두 팀과 승패만 있으면 끝난 것으로 본다. 시간은 순위에 쓰지 않으므로 없어도 된다(팀이나 승패가 없이 다른 값만 있으면 half에 빠진 것을 적는다)
   kind: open = 집계 중, 1 = 두 팀이 4·5위전, 2 = 3팀 동률에서 3위가 먼저 진출, 3 = 3팀 동률에서 6위가 먼저 탈락, 4 = 4·5위전 없음, 0 = 그 밖의 4·5위전(4팀 이상 동률) */
function judge(b) {
  const T = {}, missing = [], games = [], total = b.rows.length * (b.rows.length - 1) / 2;
  b.rows.forEach(r => T[r.name] = { name: r.name, w: 0, d: 0, l: 0, p: 0, gap: 0, h: 0, sets: 0, sum: 0 });
  (b.days || []).forEach(d => d.games.forEach(g => {
    if (!T[g.a] || !T[g.b]) return;
    const sets = b.sets && b.sets[g.n - 1], blank = [], part = [];
    games.push(sets ? { a: g.a, b: g.b, x: sets.filter(s => s.w === 'a').length, y: sets.filter(s => s.w === 'b').length } : g);
    (sets || [{}, {}]).forEach((s, i) => {
      if (s.w && s.t) { const t = T[s.w === 'a' ? g.a : g.b]; t.sets++; t.sum += s.t; } else if (!s.w && !s.t) blank.push(i + 1); else part.push(i + 1 + '세트 ' + (s.w ? '경기 시간' : '승패'));
    });
    if (blank.length) part.unshift(blank.join('·') + '세트 기록');
    if (part.length) missing.push({ n: g.n, day: d.name, a: g.a, b: g.b, what: part.join(', ') });
  }));
  Object.keys(T).forEach(k => { const t = T[k]; if (t.sets) t.avg = t.sum / t.sets; });
  const done = games.filter(g => g.x + g.y === 2);
  done.forEach(g => {
    const A = T[g.a], B = T[g.b];
    A.gap += g.x - g.y; B.gap += g.y - g.x;
    if (g.x === g.y) { A.d++; B.d++; A.p++; B.p++; } else { const [W, L] = g.x > g.y ? [A, B] : [B, A]; W.w++; W.p += 3; L.l++; }
  });
  const near = (a, b) => a.p === b.p && a.gap === b.gap, same = (a, b) => near(a, b) && a.h === b.h;
  done.forEach(g => { const A = T[g.a], B = T[g.b]; if (near(A, B)) { if (g.x === g.y) { A.h++; B.h++; } else (g.x > g.y ? A : B).h += 3; } });
  const list = b.rows.map(r => T[r.name]), at = t => t.avg === undefined ? 1e9 : t.avg; // 이긴 세트가 없으면 맨 뒤
  list.sort((a, b) => b.p - a.p || b.gap - a.gap || b.h - a.h || at(a) - at(b));
  const v = { kind: 'open', list, total, missing, half: '', lot: false, group: null, pair: null, win: '', byTime: [], top: null };
  if (missing.length || games.length !== total) return v;
  for (let i = 0; i < list.length;) {
    let j = i + 1; while (j < list.length && same(list[i], list[j])) j++;
    const again = i < 4 && j > 4;
    for (let k = i; k < j - 1; k++) {
      if (again && k === 3) continue; // 4위와 5위 사이는 시간이 아니라 단판으로 가린다
      const [a, c] = [list[k], list[k + 1]];
      if (at(a) === at(c)) v.lot = true;
      [a, c].forEach(t => { if (!v.byTime.includes(t)) v.byTime.push(t); });
    }
    if (i === 0 && j > 1 && j < 5) v.top = list.slice(0, j); // 1위가 동률이라 평균 승리 시간으로 정해졌다. 1위는 플레이오프 상대를 고르므로 시간을 이름 아래에도 보여준다
    if (again) { v.group = list.slice(i, j); v.pair = [list[3], list[4]]; if (j - i > 2) v.group.forEach(t => { if (!v.byTime.includes(t)) v.byTime.push(t); }); v.kind = j - i === 2 ? 1 : i === 2 && j === 5 ? 2 : i === 3 && j === 6 ? 3 : 0; }
    i = j;
  }
  if (v.lot) { v.kind = 'open'; v.group = v.pair = v.top = null; return v; }
  if (!v.pair) { v.kind = 4; return v; }
  const r = b.duel, names = v.pair.map(t => t.name);
  if (r && (r.w || r.t)) {
    const teams = r.a !== r.b && names.includes(r.a) && names.includes(r.b);
    v.half = [teams ? '' : '팀', r.w ? '' : '승패'].filter(Boolean).join(', ');
    if (!v.half) {
      v.win = r.w === 'a' ? r.a : r.b;
      if (list[4].name === v.win) { const t = list[3]; list[3] = list[4]; list[4] = t; }
    }
  }
  return v;
}
// 1위가 고른 플레이오프 1경기 상대. 네 팀이 정해진 뒤에 3위나 4위인 팀만 받는다
const foeOf = (v, foe) => (v.kind === 4 || v.win) && v.list.slice(2, 4).some(t => t.name === foe) ? foe : '';
// 풀리그 데이터가 다 찼고 4·5위전이 있으면 다음 경기는 단판이다
const isSingle = b => !!b && !!judge(b).pair;
