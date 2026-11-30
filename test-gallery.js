// 시험 페이지 전용 (test-all.html = index.html 끝에 이 파일을 붙인 것): 공유 카드 별명·문구 모든 조합을 한 화면에.
// 앱 코드(drawCard, myCardOf, matchCard, MY_HOOKS, MATCH_HOOKS)를 그대로 쓴다. 주소에 test가 있어 통계는 안 셈. 서버에 쓰는 일 없음
(async () => {
  document.body.classList.add('ready');
  const css = document.createElement('style');
  css.textContent = `body>*:not(#gal){display:none!important}
    #gal{max-width:1100px;margin:0 auto;padding:16px;line-height:1.5}
    #gal table{border-collapse:collapse;width:100%;font-size:14px;margin:8px 0 24px;background:#fff}
    #gal td,#gal th{border:1px solid #e5d7ef;padding:6px 8px;vertical-align:top;text-align:left}
    #gal th{background:#faf3ff}
    #gal .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
    #gal .kk{background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px #0002}
    #gal .kk img{width:100%;display:block}
    #gal .kk b{display:block;padding:8px 10px 0}
    #gal .kk small{display:block;padding:0 10px 10px;color:#777}
    #gal .tag{font-size:12px;color:#a08bb0;padding:6px 10px 0}`;
  document.head.append(css);
  const gal = document.createElement('div'); gal.id = 'gal'; document.body.append(gal);
  const E = s => esc(String(s));
  const table = (head, rows) => `<table><tr>${head.map(h => `<th>${E(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  const GAN = { hap: '천간합 (첫눈에 끌림)', saeng: '상생 (서로 살려 줌)', same: '같은 오행 (성향 비슷)', geuk: '상극 (주도권 다툼)' };
  const ZHI = { hap: '육합 (찰떡)', samHap: '삼합 (잘 통함)', chung: '충 (충돌)', wonjin: '원진 (오해)', same: '같은 글자', none: '관계 없음' };

  gal.innerHTML = `<h1>🧪 공유 카드 모든 조합</h1>
    <p class="hint">시험 페이지라 통계는 안 셉니다. 카톡 제목·설명은 조건이 맞는 것 중에서 공유할 때마다 랜덤, 별명은 사람(커플)마다 하나로 고정.</p>
    <h2>1. 내 별명 앞말 (기본: 올해 별점 × E/I, MBTI 모르면 양쪽 다)</h2>
    ${table(['올해 별점', 'E', 'I'], [5, 4, 3, 2, 1].map(st => [`★${st}`, ...Saju.NICK_MOOD[st].map(a => a.map(p => E(p || '(앞말 없음)')).join(' · '))]))}
    <h3>+ MBTI 나머지 글자 (그 사람 글자 것만 후보에 더함)</h3>
    ${table(['글자', '별 4~5', '별 3', '별 1~2'], Object.entries(Saju.NICK_MBTI).map(([k, a]) => [k, ...a.map(b => b.map(E).join(' · '))]))}
    <h3>+ 오행 (별 4~5면 3개 이상 많은 오행, 별 1~2면 없는 오행)</h3>
    ${table(['오행', '많을 때 (별 4~5)', '없을 때 (별 1~2)'], ['목(나무)', '화(불)', '토(흙)', '금(쇠)', '수(물)'].map((n, e) => [n, Saju.NICK_EL.high[e].map(E).join(' · '), Saju.NICK_EL.low[e].map(E).join(' · ')]))}
    <p class="hint">예: ENFP · 별 5 · 불 많음 → E 기본 + N·F·P 별 4~5 + 불 많을 때 문구를 다 모은 뒤, 사람마다 하나로 고정</p>
    <h2>2. 커플 별명 (일간 관계 × 배우자 자리 관계)</h2>
    ${table(['', ...Object.values(ZHI)], Object.entries(GAN).map(([g, gl]) => [`<b>${E(gl)}</b>`, ...Object.keys(ZHI).map(z => Saju.COUPLE[g][z].map(E).join('<br>'))]))}
    <h3>점수·MBTI 특별 조합 (맞으면 위 표보다 먼저)</h3>
    ${table(['조건', '커플 별명'], Saju.COUPLE_X.map(([l, , a]) => [E(l), a.map(E).join(' · ')]))}
    <h2>3. 내 사주 공유 카톡 제목 / 설명</h2>
    <p class="hint">{Y} 올해 별, {T} 오늘 별, {M} MBTI 자리</p>
    ${table(['조건', '제목', '설명'], MY_HOOKS.map(h => [E(h[0]), `<b>${E(h[2])}</b>`, E(h[3])]))}
    <h2>4. 궁합 공유 카톡 제목 / 설명</h2>
    <p class="hint">{N} 점수, {K} 커플 별명 자리. 70점 밑은 제목에 점수를 안 씀</p>
    ${table(['조건', '제목', '설명'], MATCH_HOOKS.map(h => [E(h[0]), `<b>${E(h[2])}</b>`, E(h[3])]))}
    <h2>5. 그림 카드 예시 (말풍선 흉내)</h2><p class="hint" id="galprog">그리는 중…</p><div class="cards" id="galcards"></div>`;

  // 예시 사주 찾기 (무작위)
  const rnd = n => Math.floor(Math.random() * n);
  const randSaju = () => Saju.unpack(Array.from({ length: 4 }, () => { const g = rnd(10); return [g, (rnd(6) * 2 + (g % 2)) % 12]; }));
  const MB = ['INFP', 'ENFP', 'INFJ', 'ENFJ', 'INTJ', 'ENTJ', 'INTP', 'ENTP', 'ISFP', 'ESFP', 'ISTP', 'ESTP', 'ISFJ', 'ESFJ', 'ISTJ', 'ESTJ', ''];
  const per = Saju.periods(), jobs = [];
  for (const y of [5, 4, 3, 2, 1]) for (let i = 0; i < 5000; i++) {
    const s = randSaju(), v = sajuView(s, '', false);
    if (v.fs[0].stars !== y) continue;
    const mbti = MB[rnd(MB.length)], vv = sajuView(s, mbti, false);
    jobs.push({ tag: `내 사주 · 올해 ★${y} · 오늘 ★${vv.fs[2].stars} · ${mbti || 'MBTI 모름'}`, card: myCardOf(vv, s, mbti, '도토리') });
    break;
  }
  const targets = [
    ...[['90점 이상', s => s >= 90], ['80~89점', s => s >= 80 && s < 90], ['70~79점', s => s >= 70 && s < 80], ['60~69점', s => s >= 60 && s < 70], ['60점 밑', s => s < 60]]
      .map(([l, f]) => [l, m => f(m.total)]),
    ...Object.entries(GAN).map(([g, l]) => [l, m => m.gan === g && !Saju.COUPLE_X.some(([, ok]) => ok(m.total, m.mbti?.score))]),
    ...Saju.COUPLE_X.map(x => [x[0], m => Saju.COUPLE_X.find(([, ok]) => ok(m.total, m.mbti?.score)) === x]),
  ];
  const found = new Map();
  for (let i = 0; i < 60000 && found.size < targets.length; i++) {
    const m = Saju.match({ saju: randSaju(), mbti: MB[rnd(MB.length)] }, { saju: randSaju(), mbti: MB[rnd(MB.length)] });
    for (const [l, ok] of targets) if (!found.has(l) && ok(m)) { found.set(l, m); break; }
  }
  for (const [l] of targets) {
    const m = found.get(l);
    if (m) jobs.push({ tag: `궁합 · ${l} · ${m.total}점`, card: matchCard({ nickname: '감자', m }, '도토리') });
  }
  const longM = found.values().next().value;
  if (longM) jobs.push({ tag: '궁합 · 닉네임 10자 둘', card: matchCard({ nickname: '하늘보다높은바다깊이', m: longM }, '가나다라마바사아자차') });

  const box = $('#galcards'), prog = $('#galprog');
  for (const [i, j] of jobs.entries()) {
    prog.textContent = `그림 그리는 중 ${i + 1} / ${jobs.length}`;
    const src = (await drawCard(j.card.img)).toDataURL('image/jpeg', .85);
    box.insertAdjacentHTML('beforeend', `<div class="kk"><div class="tag">${E(j.tag)}</div><img src="${src}" alt=""><b>${E(j.card.title)}</b><small>${E(j.card.description)}</small></div>`);
  }
  const miss = targets.filter(([l]) => !found.has(l)).map(([l]) => l);   // 무작위로 못 찾은 드문 조합은 숨기지 않고 알림
  prog.textContent = `그림 ${jobs.length}장 (새로고침하면 다른 조합으로 다시 뽑음)` + (miss.length ? ` · 이번에 예시를 못 찾은 조합: ${miss.join(', ')}` : '');
})();
