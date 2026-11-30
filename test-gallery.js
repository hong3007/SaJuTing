// 시험 페이지 전용 (test-all.html = index.html 끝에 이 파일을 붙인 것): 공유 카드 별명·문구 모든 조합을 한 화면에.
// 앱 코드(drawCard, myCardOf, matchCard)와 엔진 표(Saju.NICK_*, COUPLE*, SHARE_*)를 그대로 쓴다. 주소에 test가 있어 통계는 안 셈. 서버에 쓰는 일 없음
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
  const list = a => a.map(p => E(p || '(앞말 없음)')).join(' · ');
  const rule = r => '<br><small class="muted">' + E(JSON.stringify(r)) + '</small>';
  const THEME_N = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];

  gal.innerHTML = `<h1>🧪 공유 카드 모든 조합</h1>
    <p class="hint">시험 페이지라 통계는 안 셉니다. 카톡 제목·설명은 조건이 맞는 것 중에서 공유할 때마다 랜덤, 별명은 사람(커플)마다 하나로 고정.</p>
    <h2>1. 내 별명 앞말 (기본: 올해 별점 × E/I, MBTI 모르면 양쪽 다)</h2>
    ${table(['올해 별점', 'E', 'I'], [5, 4, 3, 2, 1].map(st => [`★${st}`, ...Saju.NICK_MOOD[st].map(a => a.map(p => E(p || '(앞말 없음)')).join(' · '))]))}
    <h3>+ MBTI 나머지 글자 (그 사람 글자 것만 후보에 더함)</h3>
    ${table(['글자', '별 4~5', '별 3', '별 1~2'], Object.entries(Saju.NICK_MBTI).map(([k, a]) => [k, ...a.map(b => b.map(E).join(' · '))]))}
    <h3>+ 오행 (별 4~5면 3개 이상 많은 오행, 별 1~2면 없는 오행)</h3>
    ${table(['오행', '많을 때 (별 4~5)', '없을 때 (별 1~2)'], ['목(나무)', '화(불)', '토(흙)', '금(쇠)', '수(물)'].map((n, e) => [n, Saju.NICK_EL.high[e].map(E).join(' · '), Saju.NICK_EL.low[e].map(E).join(' · ')]))}
    <h3>+ 올해 운의 종류 (십신 10가지, 사람마다 해마다 바뀜)</h3>
    ${table(['올해 운', '별 4~5', '별 1~3'], Saju.NICK_THEME.map((a, i) => [E(THEME_N[i] + ' · ' + Saju.THEME_KO[i]), list(a[0]), list(a[1])]))}
    <h3>+ MBTI 16유형 전용</h3>
    ${table(['유형', '별 4~5', '별 3', '별 1~2'], Object.entries(Saju.NICK_TYPE).map(([k, a]) => [k, ...a.map(list)]))}
    <h3>+ 태어난 계절 · 태어난 시각 모름</h3>
    ${table(['', '별 4~5', '별 3', '별 1~2'], [...Object.entries(Saju.NICK_SEASON), ['시각 모름', Saju.NICK_NOTIME]].map(([k, a]) => [k + (k === '시각 모름' ? '' : '생'), ...a.map(list)]))}
    <p class="hint">예: ENFP · 별 5 · 불 많음 · 여름생 · 올해 편재 → E 기본 + N·F·P 글자 + ENFP 전용 + 불 많을 때 + 여름 + 편재 별 4~5 문구를 모은 뒤, 사람마다 하나로 고정. 사주가 메인이라 4명 중 3명은 사주 쪽(별점·오행·올해 운·계절·시각), 1명만 MBTI 쪽(글자·16유형). 일주 별명과 같은 말이 든 앞말은 자동으로 뺌</p>
    <h2>2. 커플 별명 (일간 관계 × 배우자 자리 관계)</h2>
    ${table(['', ...Object.values(ZHI)], Object.entries(GAN).map(([g, gl]) => [`<b>${E(gl)}</b>`, ...Object.keys(ZHI).map(z => Saju.COUPLE[g][z] ? Saju.COUPLE[g][z].map(E).join('<br>') : '<small class="muted">(불가능: 천간합은 음양이 다른 짝)</small>')]))}
    <p class="hint">사주가 메인: 커플 4쌍 중 2쌍은 위 칸, 1쌍은 아래 사주 그룹(띠·오행·기운 채움·점수), 1쌍만 MBTI 쪽(특별 조합 → MBTI 그룹)</p>
    <h3>+ 추가 그룹 · ${Saju.COUPLE_ADD.length}개</h3>
    ${table(['그룹', '커플 별명 ({A1}{A2} = 두 사람 띠)'], Saju.COUPLE_ADD.map(([l, r, a]) => [E(l) + rule(r), a.map(E).join(' · ')]))}
    <h3>점수·MBTI 특별 조합 (MBTI 쪽 차례일 때, 맞으면 MBTI 그룹 대신 이것)</h3>
    ${table(['조건', '커플 별명'], Saju.COUPLE_X.map(([l, , a]) => [E(l), a.map(E).join(' · ')]))}
    <h2>3. 내 사주 공유 카톡 제목 / 설명 · ${Saju.SHARE_MY.length}개</h2>
    <p class="hint">{Y} 올해 별 · {T} 오늘 별 · {M} MBTI · {NICK} 별명 · {IMG} 일간 이미지 · {ANI} 띠 · {SEASON} 태어난 계절 · {THEME} 올해 운</p>
    ${table(['조건', '제목', '설명'], Saju.SHARE_MY.map(h => [E(h[0]) + rule(h[1]), `<b>${E(h[2])}</b>`, E(h[3])]))}
    <h2>4. 궁합 공유 카톡 제목 / 설명 · ${Saju.SHARE_MATCH.length}개</h2>
    <p class="hint">{N} 점수(70점 밑은 안 씀) · {K} 커플 별명 · {A1}{A2} 두 사람 띠 · {IMG1}{IMG2} 두 사람 일간 이미지</p>
    ${table(['조건', '제목', '설명'], Saju.SHARE_MATCH.map(h => [E(h[0]) + rule(h[1]), `<b>${E(h[2])}</b>`, E(h[3])]))}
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
