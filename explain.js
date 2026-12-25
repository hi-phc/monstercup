// 판정 결과(judge.js)를 말로 풀어 쓴다. 컨트롤러와 로컬 테스트 페이지가 함께 쓴다
// v: 판정, b: 순위표와 세트 기록, foe: 1위가 고른 상대. 돌려주는 값: { say: 상황, why: 이유 문장들 }. 다음 할 일은 화면마다 달라 각자 적는다
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b), COUNT = ['', '', '두', '세', '네', '다섯', '여섯'];
const clockOf = x => !x ? '없음' : Math.floor(Math.round(x) / 60) + ':' + String(Math.round(x) % 60).padStart(2, '0'), signed = n => (n > 0 ? '+' : '') + n;
const names = l => l.length === 2 ? josa(l[0].name, '과 ', '와 ') + l[1].name : l.map(t => t.name).join(', ');
// x가 g 안의 팀들과 붙은 경기 성적. 예: '1승 1무'
function meet(x, g, b) {
  const n = { '승': 0, '무': 0, '패': 0 };
  (b.days || []).forEach(d => d.games.forEach(m => { const other = m.a === x.name ? m.b : m.b === x.name ? m.a : ''; if (!g.some(y => y.name === other)) return; const sets = b.sets && b.sets[m.n - 1], own = m.a === x.name ? 'a' : 'b', mine = Array.isArray(sets) ? sets.filter(s => s.w === own).length : own === 'a' ? m.x : m.y; n[mine === 2 ? '승' : mine === 1 ? '무' : '패']++; }));
  return Object.keys(n).filter(k => n[k]).map(k => n[k] + k).join(' ');
}
function explain(v, b, foe) {
  const L = v.list, why = [], runs = [];
  if (v.kind === 'open') {
    if (v.lot) return { say: '추첨이 필요합니다', why: ['평균 승리 시간까지 똑같은 팀이 있어 순위를 정할 수 없습니다.'] };
    const m = v.missing;
    return { say: '아직 순위를 정할 수 없습니다', why: [m.length > 3 ? (m[m.length - 1].n - m[0].n === m.length - 1 ? m[0].n + '~' + m[m.length - 1].n : m.map(g => g.n).join(', ')) + '경기, 모두 ' + m.length + '경기의 결과가 비어 있습니다.' : josa(m.map(g => g.n + '경기 ' + g.a + ' vs ' + g.b + '의 ' + g.what).join(' / '), '이', '가') + ' 비어 있습니다.'] };
  }
  for (let i = 0; i < L.length;) { let j = i + 1; while (j < L.length && L[j].p === L[i].p) j++; if (j - i > 1) runs.push([i, j]); i = j; }
  runs.forEach(([i, j]) => {
    const l = L.slice(i, j), G = v.group, whole = G && G.length === l.length && i < 4 && j > 4, a = l[0], z = l[1];
    if (whole) {
      const all = names(G) + ' ' + COUNT[G.length] + ' 팀은 승점, 세트 득실, 승자승' + (G.length > 2 && G.every(x => meet(x, G, b) === meet(G[0], G, b)) ? '(서로 맞붙은 경기 모두 ' + meet(G[0], G, b) + ')' : '') + '이 모두 같습니다. ', rest = '남은 ' + names(G.filter(t => v.pair.includes(t))) + josa(G.filter(t => v.pair.includes(t))[1].name, '이', '가').slice(-1) + ' 단판전을 ' + (v.win ? '했습니다.' : '합니다.');
      return why.push(v.kind === 1 ? all + '그래서 단판전으로 ' + (v.win ? '가렸습니다.' : '가립니다.') : v.kind === 2 ? all + '타이브레이커인 평균 승리 시간이 가장 짧은 ' + G[0].name + '(' + clockOf(G[0].avg) + ')' + josa(G[0].name, '이', '가').slice(G[0].name.length) + ' 3위로 먼저 진출하고, ' + rest : v.kind === 3 ? all + '타이브레이커인 평균 승리 시간이 가장 긴 ' + G[2].name + '(' + clockOf(G[2].avg) + ')' + josa(G[2].name, '이', '가').slice(G[2].name.length) + ' 6위로 먼저 탈락하고, ' + rest : all + '타이브레이커인 평균 승리 시간이 짧은 순서로 세우고, 4위와 5위만 단판전으로 가립니다.');
    }
    const by = (x, y, k) => x.gap !== y.gap ? '세트 득실' : x.h !== y.h ? '승자승' : v.pair && k === 3 ? '단판전' : '평균 승리 시간';
    if (l.length === 2) { const how = by(a, z, i), tail = josa(a.name, '이', '가').slice(a.name.length) + ' ' + (i + 1) + '위입니다.';
      return why.push(josa(names(l), '은', '는') + ' 승점이 ' + a.p + '점으로 같습니다. ' + (how === '세트 득실' ? '세트 득실이 더 높은 ' + a.name + '(' + signed(a.gap) + ')' : how === '승자승' ? '서로 맞붙은 경기를 2:0으로 이긴 ' + a.name : '세트 득실과 승자승도 같아, 타이브레이커인 평균 승리 시간이 더 짧은 ' + a.name + '(' + clockOf(a.avg) + ')') + tail); }
    // 세 팀 이상: 세트 득실 → 서로 맞붙은 경기 → 단판전이나 시간 순서로, 실제 값을 보여 주며 풀어 쓴다
    let t = names(l) + ' ' + COUNT[l.length] + ' 팀은 승점이 ' + a.p + '점으로 같습니다.';
    const split = (l, k) => { const out = []; l.forEach(x => { const g = out[out.length - 1]; if (g && g[0][k] === x[k]) g.push(x); else out.push([x]); }); return out; }, gaps = split(l, 'gap');
    if (gaps.length > 1) t += ' 세트 득실은 ' + l.map(x => x.name + ' ' + signed(x.gap)).join(', ') + '입니다.';
    gaps.filter(g => g.length > 1).forEach(g => {
      const hs = split(g, 'h');
      if (hs.length > 1) t += (gaps.length > 1 ? ' 득실도 같은 ' + josa(names(g), '은', '는') : '') + ' 서로 맞붙은 경기만 보면 ' + g.map(x => x.name + ' ' + meet(x, g, b)).join(', ') + '입니다.';
      else t += (gaps.length > 1 ? ' ' + josa(names(g), '은', '는') + ' 서로' : ' 세트 득실과 서로') + ' 맞붙은 경기 성적까지 같아';
      hs.filter(x => x.length > 1).forEach(x => { const top = L.indexOf(x[0]), duel = v.pair && x.includes(v.pair[0]) && x.includes(v.pair[1]), who = (hs.length > 1 ? names(x) + josa(x[x.length - 1].name, '은', '는').slice(-1) + ' 이것까지 같아 ' : '');
        t += ' ' + who + (duel && x.length === 2 ? '단판전으로 ' + (v.win ? '가렸습니다.' : '가립니다.') : '타이브레이커인 평균 승리 시간이 짧은 순서(' + x.map(y => y.name + ' ' + clockOf(y.avg)).join(', ') + ')로 정합니다.' + (duel ? ' 4위와 5위만 단판전으로 가립니다.' : '')); });
    });
    const open = v.pair && !v.win ? v.pair : [], fixed = l.filter(x => !open.includes(x));
    if (fixed.length) t += ' 그래서 ' + fixed.map(x => L.indexOf(x) + 1 + '위 ' + x.name).join(', ') + '입니다.';
    why.push(t);
  });
  if (!why.length) why.push('여섯 팀의 승점이 모두 달라 승점순으로 정해집니다.');
  if (foe) return { say: '1위 ' + josa(L[0].name, '이', '가') + ' ' + josa(foe, '을', '를') + ' 골랐습니다', why };
  if (v.win) return { say: '단판전에서 ' + josa(v.win, '이', '가') + ' 이겨 4위가 됐습니다', why };
  if (!v.pair) return { say: '단판전 없이 순위가 모두 정해졌습니다', why };
  return { say: '4·5위 단판전을 해야 합니다: ' + v.pair[0].name + ' vs ' + v.pair[1].name, why };
}
// 1위가 고를 두 팀
const choices = v => '1위 ' + josa(v.list[0].name, '이', '가') + ' 3위 ' + josa(v.list[2].name, '과', '와') + ' 4위 ' + v.list[3].name + ' 중 상대를 고릅니다.';
