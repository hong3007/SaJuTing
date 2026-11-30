/* SaJuTing 궁합 엔진: 생년월일시 → 사주 8글자 → 두 사람 궁합 점수 (사주 + MBTI)
 * 브라우저: lunar.js 다음에 <script src="saju.js"> → window.Saju
 * Node:    require('./saju.js')
 * 만세력(절기·음력 변환)은 lunar-javascript(MIT) 사용. 해석 규칙과 점수는 아래 W 표에서 조정한다. */
(function (root) {
  const { Solar, Lunar } = typeof module === 'object' ? require('lunar-javascript') : root;

  const GAN = '甲乙丙丁戊己庚辛壬癸', GAN_KO = '갑을병정무기경신임계';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥', ZHI_KO = '자축인묘진사오미신유술해';
  const ZHI_ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  const EL = ['목', '화', '토', '금', '수'];                         // 나무·불·흙·쇠·물
  const ZHI_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];               // 지지 → 오행
  const WONJIN = [7, 6, 9, 8, 11, 10, 1, 0, 3, 2, 5, 4];              // 원진(서로 꺼리는 띠) 짝

  // 궁합 점수표: 사용자가 정할 가중치. 기본 50점에서 더하고 뺀다.
  const W = {
    base: 50,
    ganHap: 15, ganSaeng: 8, ganSame: 3, ganGeuk: 0,                  // 일간(나 자신)끼리. 상극은 서로 연인 별이라 끌림·다툼 반반 (2026-11-29 -6 → 0)
    dayHap: 12, daySamHap: 8, dayChung: -12, dayWonjin: -8,           // 일지(배우자 자리)끼리
    yearHap: 6, yearSamHap: 6, yearChung: -6, yearWonjin: -4,         // 띠끼리
    fill: 4, fillMax: 12,                                             // 부족한 오행을 상대가 채워 줌
    sajuWeight: 0.6,                                                  // 총점 = 사주 60% + MBTI 40%
  };

  // 출생지(시·도청 경도). 실제 해 기준 시각 보정용
  const PLACES = {
    서울: 126.98, 부산: 129.08, 대구: 128.6, 인천: 126.71, 광주: 126.85, 대전: 127.38, 울산: 129.31,
    세종: 127.29, 경기: 127.01, 강원: 127.73, 충북: 127.49, 충남: 126.66, 전북: 127.15, 전남: 126.46,
    경북: 128.73, 경남: 128.68, 제주: 126.53,
  };

  const seoul = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  });
  // 한국 시계 시각 → UTC. 서머타임(1948~60, 1987~88)과 UTC+8:30 시기(1954~61)는 브라우저 시간대 정보로 처리
  function seoulToUtc(y, mo, d, h, mi) {
    const wall = Date.UTC(y, mo - 1, d, h, mi);
    const offset = t => {
      const p = Object.fromEntries(seoul.formatToParts(new Date(t)).map(x => [x.type, +x.value]));
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t;
    };
    const t = wall - offset(wall - 9 * 3600e3);
    return wall - offset(t);
  }
  const solarAt = ms => { const d = new Date(ms); return Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), 0); };
  const pillar = (gz, label) => { const g = GAN.indexOf(gz[0]), z = ZHI.indexOf(gz[1]); return { label, g, z, ko: GAN_KO[g] + ZHI_KO[z], hanja: gz }; };

  /** @param {{date:string, time?:string, calendar?:'solar'|'lunar'|'leap', place?:string}} input  date 'YYYY-MM-DD', time 'HH:MM' 또는 빈칸(모름) */
  function calc({ date, time = '', calendar = 'solar', place = '서울' }) {
    let [y, m, d] = String(date).split('-').map(Number);
    if (!y || !m || !d) throw new Error('생년월일을 입력하세요');
    if (calendar === 'solar' && new Date(Date.UTC(y, m - 1, d)).getUTCDate() !== d) throw new Error(`${y}년 ${m}월에는 ${d}일이 없습니다`);
    if (calendar !== 'solar') {
      const leap = calendar === 'leap' ? '윤' : '';
      try { ({ y, m, d } = (s => ({ y: s.getYear(), m: s.getMonth(), d: s.getDay() }))(Lunar.fromYmd(y, leap ? -m : m, d).getSolar())); }
      catch (e) {                                                      // 라이브러리 오류: 'wrong lunar year …'(그런 달 없음) / 'only N days …'(그런 날 없음)
        const days = /only (\d+) days/.exec(e.message);
        throw new Error(days ? `음력 ${y}년 ${leap}${m}월은 ${days[1]}일까지 있습니다` : leap ? `${y}년에는 윤${m}월이 없습니다` : '없는 음력 날짜입니다');
      }
    }
    const known = /^\d{1,2}:\d{2}$/.test(time);
    const [h, mi] = known ? time.split(':').map(Number) : [12, 0];
    const utc = seoulToUtc(y, m, d, h, mi);
    // 해·달 기둥은 절기 경계(중국 표준시 UTC+8 기준)로, 날·시 기둥은 출생지의 실제 해 기준 시각으로
    const ym = solarAt(utc + 8 * 3600e3).getLunar().getEightChar();
    const lng = PLACES[place] ?? 127.5;
    const dt = solarAt(utc + lng * 4 * 60e3).getLunar().getEightChar();
    dt.setSect(1);                                                     // 밤 11시부터 다음 날로 본다 (시각 모르면 정오로 계산)
    const pillars = [pillar(ym.getYear(), '년'), pillar(ym.getMonth(), '월'), pillar(dt.getDay(), '일')];
    if (known) pillars.push(pillar(dt.getTime(), '시'));
    return { solar: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, ...summary(pillars) };
  }
  function summary(pillars) {
    const count = [0, 0, 0, 0, 0];
    for (const p of pillars) { count[p.g >> 1]++; count[ZHI_EL[p.z]]++; }
    return { timeKnown: pillars.length === 4, pillars, count, dayEl: pillars[2].g >> 1 };
  }

  // 서버 저장용: [[천간 번호, 지지 번호], ...] (년·월·일·시)
  const pack = r => r.pillars.map(p => [p.g, p.z]);
  // 서버에서 받은 값 → calc 결과 모양. 다른 사용자가 보낸 값이라 번호를 검사하고 글자는 여기서 다시 만든다
  function unpack(arr) {
    if (!Array.isArray(arr) || arr.length < 3 || arr.length > 4) throw new Error('사주 데이터 오류');
    return summary(arr.map((gz, i) => {
      const [g, z] = Array.isArray(gz) ? gz : [];
      if (!Number.isInteger(g) || !Number.isInteger(z) || g < 0 || g > 9 || z < 0 || z > 11 || g % 2 !== z % 2) throw new Error('사주 데이터 오류');
      return pillar(GAN[g] + ZHI[z], '년월일시'[i]);
    }));
  }

  const zhiRel = (a, b) =>
    (a + b) % 12 === 1 ? 'hap' : a !== b && a % 4 === b % 4 ? 'samHap' : Math.abs(a - b) === 6 ? 'chung' : WONJIN[a] === b ? 'wonjin' : null;

  function sajuScore(A, B) {
    const out = []; let s = W.base;
    const add = (pts, text) => { s += pts; out.push({ pts, text }); };
    const ga = A.pillars[2].g, gb = B.pillars[2].g, ea = ga >> 1, eb = gb >> 1;
    const name = g => `${GAN_KO[g]}${EL[g >> 1]}`;
    if ((ga - gb + 10) % 10 === 5) add(W.ganHap, `천간합(${name(ga)}·${name(gb)}) → 첫눈에 끌리는 짝임`);
    else if ((ea + 1) % 5 === eb || (eb + 1) % 5 === ea) add(W.ganSaeng, `일간 ${EL[ea]}·${EL[eb]} 상생 → 서로 살려 주는 사이임`);
    else if (ea === eb) add(W.ganSame, `둘 다 ${EL[ea]} 일간 → 성향 비슷해서 편함`);
    // 상극 = 한쪽에게 상대가 재성, 다른 쪽에게 관성: 전통적으로 연인·배우자를 뜻하는 별이라 끌림이 강하지만 주도권 다툼도 생김
    else add(W.ganGeuk, `일간 ${EL[ea]}·${EL[eb]} → 서로에게 연인 별(재성·관성)이라 끌림 강함. 대신 주도권 다툼 주의`);

    const rel = { hap: '육합', samHap: '삼합', chung: '충', wonjin: '원진' };
    const feel = { hap: '찰떡 궁합임', samHap: '잘 통하는 사이임', chung: '충돌 주의', wonjin: '사소한 오해 주의' };
    const za = A.pillars[2].z, zb = B.pillars[2].z, dr = zhiRel(za, zb);
    const dayPts = { hap: W.dayHap, samHap: W.daySamHap, chung: W.dayChung, wonjin: W.dayWonjin };
    if (dr) add(dayPts[dr], `배우자 자리 ${rel[dr]}(${ZHI_KO[za]}·${ZHI_KO[zb]}) → ${feel[dr]}`);
    const ya = A.pillars[0].z, yb = B.pillars[0].z, yr = zhiRel(ya, yb);
    const yearPts = { hap: W.yearHap, samHap: W.yearSamHap, chung: W.yearChung, wonjin: W.yearWonjin };
    if (yr) add(yearPts[yr], `띠 ${rel[yr]}(${ZHI_ANIMAL[ya]}·${ZHI_ANIMAL[yb]}) → ${feel[yr]}`);

    let fill = 0;
    for (const [P, Q, who] of [[A, B, '상대가 나한테'], [B, A, '내가 상대한테']])
      for (let e = 0; e < 5; e++)
        if (P.count[e] === 0 && Q.count[e] >= 2 && fill < W.fillMax) { fill += W.fill; add(W.fill, `${who} 없는 ${EL[e]} 기운 채워 줌`); }
    return { score: Math.max(0, Math.min(100, s)), reasons: out };
  }

  // MBTI 궁합 (2026-11-29 교체): 한국에서 가장 널리 퍼진 MBTI 궁합표(천생연분·좋음·무난·별로·최악 5단계)를 규칙으로 옮김.
  // 과학적 근거는 약함(학계는 유형이 관계 만족도를 직접 예측하지 못한다고 봄) → 재미용. 사주 60% : MBTI 40%는 그대로
  const MBTI_BEST = {                                                  // 천생연분 (서로 대칭)
    INFP: ['ENFJ', 'ENTJ'], ENFP: ['INFJ', 'INTJ'], INFJ: ['ENFP', 'ENTP'], ENFJ: ['INFP', 'ISFP'],
    INTJ: ['ENFP', 'ENTP'], ENTP: ['INFJ', 'INTJ'], INTP: ['ENTJ', 'ESTJ'], ENTJ: ['INFP', 'INTP'],
    ISFP: ['ENFJ', 'ESFJ', 'ESTJ'], ESFP: ['ISFJ', 'ISTJ'], ISTP: ['ESFJ', 'ESTJ'], ESTP: ['ISFJ', 'ISTJ'],
    ISFJ: ['ESFP', 'ESTP'], ESFJ: ['ISFP', 'ISTP'], ISTJ: ['ESFP', 'ESTP'], ESTJ: ['INTP', 'ISFP', 'ISTP'],
  };
  function mbtiScore(a, b) {
    if (!/^[EI][NS][TF][JP]$/.test(a) || !/^[EI][NS][TF][JP]$/.test(b)) return null;
    const nf = t => t[1] === 'N' && t[2] === 'F', out = [];
    let s;
    if (MBTI_BEST[a].includes(b)) { s = 95; out.push({ pts: 45, text: `${a}·${b} → MBTI 궁합표 천생연분 조합💙` }); }
    else if (a[1] === 'N' && b[1] === 'N') { s = 80; out.push({ pts: 30, text: '둘 다 N(직관) → 대화 주파수 잘 맞음' }); }
    else if (a[1] === 'S' && b[1] === 'S') { s = 65; out.push({ pts: 15, text: '둘 다 S(현실파) → 생활 리듬 잘 맞음' }); }
    else if (nf(a) || nf(b)) { s = 30; out.push({ pts: -20, text: '감성 NF랑 현실 S → 쓰는 언어가 달라서 번역이 필요한 사이' }); }
    else { s = 50; out.push({ pts: 0, text: 'N·S 달라서 관심사가 엇갈릴 수 있음. 대신 서로 새로운 세계를 보여 줌' }); }
    return { score: s, reasons: out };
  }

  // ── 연애 사주 풀이: 미리 써 둔 문장을 규칙으로 고른다 (말투: 여초 커뮤 음슴체. 문장은 자유롭게 고쳐도 됨) ──
  const GAN_IMG = ['큰 나무', '풀꽃', '태양', '촛불', '큰 산', '기름진 땅', '바위', '보석', '바다', '이슬비'];
  const GAN_LOVE = [                                                   // 일간 10: 기본 성향
    '곧게 뻗은 큰 나무 st. 책임감 강하고 한번 마음 주면 오래 감. 리드하고 지켜 주려는 편인데 자존심 때문에 먼저 굽히는 건 ㄹㅇ 못함ㅋㅋ',
    '휘어도 안 꺾이는 풀꽃 st. 상대한테 잘 맞춰 주고 다정한데, 서운한 건 속에 차곡차곡 쌓아 두는 편ㅠ 기댈 수 있는 든든한 사람 옆에서 제일 빛남',
    '모두를 비추는 태양 st. 밝고 솔직해서 연애도 뜨겁고 적극적임. 근데 관심 덜 받으면 금방 시들해지는 거 본인도 앎',
    '어둠 밝히는 촛불 st. 섬세하고 배려 깊어서 작은 것까지 다 챙김. 겉은 차분한데 속정 개깊음. 마음 알아봐 주는 사람한테 약함',
    '묵직한 산 st. 듬직해서 옆에 있으면 안정감 미쳤음. 근데 표현이 적어서 무뚝뚝하다는 오해 자주 받음. 말로 좀 해 주면 연애운 떡상함',
    '곡식 키우는 밭 st. 품 넓고 현실적으로 잘 챙겨 줌. 상대 키워 주는 연애 하는데 내 몫 챙기는 것도 잊지 말기',
    '단단한 바위 st. 의리 있고 호불호 확실함. 연애도 직진인데 말이 좀 직설적이라 한 번만 돌려 말하면 오해 확 줄어듦',
    '반짝이는 보석 st. 감각 예민하고 기준 높아서 아무나 안 만남. 나 귀하게 대해 주는 사람한테만 마음 엶',
    '넓은 바다 st. 생각 깊고 자유로워서 대화 잘 통하는 연애 좋아함. 구속 싫어해서 서로 시간 존중해 주는 관계가 찰떡임',
    '촉촉한 이슬비 st. 감수성 풍부하고 눈치 빨라서 상대 마음 잘 읽음. 상처도 잘 받는 편이라 따뜻하고 한결같은 사람이 찰떡',
  ];
  // 일주 60 (일간 + 일지, 60갑자 순서): [별명, 이모지, 일주 TMI]
  const ILJU = [
    ['생각 많은 새벽 감성러', '🌙', '머리 좋고 생각 깊음. 연애할 때도 혼자 시뮬 백 번 돌리고 나서야 움직이는 타입ㅋㅋ'],               // 갑자
    ['알뜰살뜰 현실 연애 고수', '🐮', '겉은 순한데 속은 단단함. 한번 내 사람이면 끝까지 챙기는 찐 의리파'],                          // 을축
    ['햇살 가득 인간 비타민', '☀️', '어딜 가나 분위기 메이커. 좋아하면 티 다 나서 주변에서 먼저 눈치챔ㅋㅋ'],                         // 병인
    ['감성 충만 새벽 플리 장인', '🎧', '섬세하고 감수성 미쳤음. 노래 한 곡에 썸 서사 다 써 버리는 편'],                               // 정묘
    ['스케일 큰 야망 직진러', '🐉', '꿈도 크고 고집도 큼. 연애도 대충은 안 하고 할 거면 제대로 함'],                                 // 무진
    ['머리 좋은 속 깊은 학구파', '🐍', '배우는 거 좋아하고 생각 깊음. 상대가 진심인지 충분히 지켜본 다음에 마음 엶'],                                     // 기사
    ['반듯한 원칙주의 모범생', '🐴', '책임감 끝판왕. 약속 안 지키는 사람 제일 싫어하고 연애도 FM으로 함'],                            // 경오
    ['조용한 다정 헌신러', '🐑', '말없이 다 챙겨 주는 스타일. 근데 서운한 거 쌓아 두다가 한 번에 터짐ㅠ'],                            // 신미
    ['다재다능 만능 엔터테이너', '🐒', '재주 많고 머리 회전 빠름. 대화 티키타카 안 되면 바로 식는 편'],                               // 임신
    ['깔끔 지적 감성 요정', '🐓', '섬세하고 깔끔함. 센스 없는 사람은 티 안 나게 은근 거름'],                                          // 계유
    ['고집 있는 현실파 리더', '🐶', '한번 정하면 안 바꿈. 내 사람한테는 무한 신뢰 주는 스타일'],                                      // 갑술
    ['순수 다정 감성러', '🐷', '마음 여리고 다정함. 상대 기분 하나에 하루 텐션이 왔다 갔다 함ㅠㅠ'],                                   // 을해
    ['밝은데 속 깊은 반전캐', '🐭', '겉은 해맑은데 혼자 있을 땐 생각 많음. 그 갭에 반하는 사람 은근 많음'],                           // 병자
    ['조용히 버티는 끈기 장인', '🕯️', '티 안 내고 묵묵히 사랑하는 타입. 쉽게 안 변해서 오래 가는 연애 함'],                            // 정축
    ['카리스마 도전 대장', '⛰️', '새로운 거 도전하는 거 좋아함. 연애도 밀당보다 정면 돌파파'],                                        // 무인
    ['예민 섬세 자기관리러', '🐰', '감각 예민하고 자기관리 철저함. 상대 말투 0.1도 바뀐 것도 다 캐치함'],                            // 기묘
    ['존재감 미친 카리스마 보스', '🐲', '기 세고 존재감 큼. 근데 내 편한테는 세상 든든한 방패 됨'],                                   // 경진
    ['분위기 있는 인기 독점러', '💎', '분위기 있고 매력 있어서 은근 인기 많음. 본인만 모르는 경우 많음ㅋㅋ'],                          // 신사
    ['정 많은 다정 부자', '🌊', '마음 넓고 정 많음. 연인한테 아낌없이 쓰는 스타일'],                                                 // 임오
    ['따뜻한 희생 천사', '💧', '상대 먼저 챙기다 나를 잊는 타입. 나 챙겨 주는 사람 만나야 함 진짜로'],                                // 계미
    ['압박 속 성장캐', '🌳', '힘든 상황에서 더 강해짐. 연애도 고비 넘기면서 단단해지는 편'],                                         // 갑신
    ['날카로운 감각파 깔끔러', '🌿', '취향 확실하고 보는 눈 날카로움. 아닌 건 아니라고 칼같이 말함'],                                 // 을유
    ['의리파 노을 감성 로맨티스트', '🌅', '정 많고 의리 있음. 노을만 봐도 감성 터지는 로맨티스트 기질 있음'],                          // 병술
    ['반듯한 귀인 끌어당김캐', '🍀', '예의 바르고 반듯해서 어른들이 좋아하는 상. 은근 주변에 도와주는 사람 많음'],                     // 정해
    ['현실 감각 갑 다정 실속러', '🪙', '돈 감각 좋고 현실적인데 연인한테는 은근 다정함. 데이트 가성비 장인'],                          // 무자
    ['묵묵한 성실 끝판왕', '🐂', '말없이 꾸준함. 화려하진 않아도 제일 오래 곁에 남는 사람임'],                                        // 기축
    ['추진력 미친 승부사', '🐯', '하고 싶은 건 바로 실행함. 좋아하는 사람 생기면 작전 짜서 바로 들이댐ㅋㅋ'],                          // 경인
    ['예리한 감각 예민 보스', '🐇', '감각 날카롭고 예민함. 거슬리는 거 하나 있으면 신경 쓰여서 잠 못 잠'],                            // 신묘
    ['포부 큰 카리스마 용', '🐉', '꿈 크고 기 셈. 평범한 연애보다 서로 성장하는 연애 원함'],                                         // 임진
    ['계산 빠른 매력 요물', '🐍', '머리 회전 빠르고 매력 있음. 밀당 고수 소리 듣는 편ㅋㅋ'],                                         // 계사
    ['말발 좋은 열정 표현러', '🎤', '표현력 좋고 말 잘함. 좋아하면 플러팅 멘트 술술 나옴ㅋㅋ'],                                       // 갑오
    ['인내심 만렙 현실 다정러', '🌱', '참을성 좋고 현실 감각 있음. 오래 볼수록 진가 나오는 스타일'],                                   // 을미
    ['재주 많은 핵인싸 활동가', '🎉', '사교성 갑이고 재주 많음. 친구 많아서 애인이 은근 질투함'],                                     // 병신
    ['귀티 나는 인기캐', '✨', '깔끔하고 귀티 남. 은근 이성한테 인기 많은 편'],                                                       // 정유
    ['자유로운 영혼 신념러', '🗻', '고집이랑 신념 확실하고 혼자만의 시간 꼭 필요함. 간섭 싫어해서 서로 자유 존중해 주는 연애가 오래 감'],                                         // 무술
    ['인복 터진 온화 힐러', '🌾', '성격 둥글고 사람 복 많음. 같이 있으면 마음 편해진다는 말 자주 들음'],                              // 기해
    ['겉차속따 냉철 지성파', '🧊', '겉은 차갑고 냉철한데 속은 여림. 마음 열기까지 시간 좀 걸림'],                                     // 경자
    ['속 단단한 원석', '🪨', '조용한데 내면 강함. 쉽게 안 흔들리고 한결같은 연애 함'],                                               // 신축
    ['아이디어 뱅크 자유러', '🗺️', '생각 많고 활동적임. 데이트 코스 짜는 거 진심인 편'],                                             // 임인
    ['순수 감성 다정 요정', '🌸', '마음 맑고 다정함. 사소한 거에 감동받고 고마워할 줄 앎'],                                           // 계묘
    ['큰 그릇 복 많은 리더', '🏯', '그릇 크고 복 있는 편. 연인한테도 든든한 울타리 돼 줌'],                                           // 갑진
    ['화술 천재 매력 부자', '💬', '말 잘하고 재주 많음. 썸 탈 때 대화로 상대 홀리는 타입ㅋㅋ'],                                       // 을사
    ['불꽃 그 자체 열정캐', '🔥', '에너지 미쳤음. 좋고 싫음 확실하고 연애도 화끈하게 함'],                                             // 병오
    ['정 많은 따뜻 헌신러', '🕯️', '마음 따뜻하고 정 많음. 연인 생일은 무조건 이벤트 각'],                                             // 정미
    ['실속파 만능 재주꾼', '🛠️', '재주 많고 실속 있음. 말보다 행동으로 사랑 보여 줌'],                                               // 무신
    ['센스 만점 말 예쁜 사람', '🎀', '센스 있고 말 예쁘게 함. 소소한 선물로 감동 주는 거 잘함'],                                       // 기유
    ['의리 끝판왕 든든 보스', '⚔️', '기 세고 의리 있음. 내 사람 건드리면 가만 안 있음ㅋㅋ'],                                           // 경술
    ['총명한 예술 감성러', '🎨', '머리 좋고 예술 감각 있음. 말 한마디도 예쁘게 하는 편'],                                             // 신해
    ['속 깊은 바다 자존심', '🌊', '속이 깊어서 진짜 속마음은 잘 안 보여 줌. 알면 알수록 빠져드는 타입'],                              // 임자
    ['신중 끝판왕 장기 연애형', '🐢', '신중해서 시작은 느린데 한번 시작하면 오래 감. 찐 장기 연애형'],                                 // 계축
    ['독립심 강한 직진 대장', '🐅', '자기 주관 뚜렷하고 독립심 강함. 연애도 내가 리드해야 직성이 풀림'],                              // 갑인
    ['자기 세계 확실한 예술가', '🌷', '취향 확고하고 자기 세계 있음. 내 세계 존중해 주는 사람한테 마음 엶'],                           // 을묘
    ['여유만만 유머 장인', '😎', '베풀기 좋아하고 웃기는 거 진심임. 같이 있으면 시간 순삭'],                                         // 병진
    ['승부욕 활활 열정러', '🔥', '좋아하면 불타오름. 근데 자존심 건드리면 바로 식음 주의'],                                           // 정사
    ['자존심 센 뜨거운 직진러', '🐎', '열정 넘치고 한번 꽂히면 직진. 지는 거 진짜 싫어함ㅋㅋ'],                                       // 무오
    ['고집 있는 마이웨이', '🌵', '혼자서도 잘 사는 독립파. 연애해도 내 시간 꼭 지켜야 함'],                                           // 기미
    ['강철 멘탈 독고다이', '🗡️', '멘탈 갑에 독립심 강함. 쉽게 안 기대지만 한번 기대면 찐임'],                                         // 경신
    ['완벽주의 미적 감각 장인', '💍', '기준 높고 미적 감각 미쳤음. 대충 하는 연애는 1도 관심 없음'],                                   // 신유
    ['강단 있는 의리 고집쟁이', '🐕', '한번 마음먹으면 끝까지 감. 의리 하나는 진짜 레전드'],                                           // 임술
    ['촉 미친 감수성 끝판왕', '🌧️', '촉이 미쳤음. 연애 시작 전부터 이 사람 각인지 아닌지 이미 앎'],                                   // 계해
  ];
  const iljuIndex = (g, z) => ((6 * g - 5 * z) % 60 + 60) % 60;      // 60갑자 순번: 천간 g, 지지 z
  const EL_STRONG = [
    '나무 기운 많음 → 추진력이랑 성장 욕구 큼. 같이 성장하는 연애 원함',
    '불 기운 많음 → 열정 넘치고 표현 큼. 감정 롤러코스터 잡아 줄 차분한 사람 필요함',
    '흙 기운 많음 → 안정이랑 신뢰가 제일 중요함. 새로운 자극 주는 사람이랑 밸런스 맞음',
    '쇠 기운 많음 → 원칙 확실하고 고집 있음. 말랑하게 풀어 주는 사람이 옆에 있어야 함',
    '물 기운 많음 → 생각이랑 감정이 깊음. 걱정 덜어 주고 현실로 끌어 줄 사람이 찰떡',
  ];
  const EL_LACK = [
    '나무 기운 0 → 먼저 시작하는 힘이 약함. 먼저 다가와 주는 적극적인 사람이 연애 문 열어 줌',
    '불 기운 0 → 감정 표현 서툼. 밝고 표현 잘하는 사람이 마음 녹여 줌',
    '흙 기운 0 → 마음이 잘 흔들림. 듬직하고 한결같은 사람이 중심 잡아 줌',
    '쇠 기운 0 → 결정 장애 살짝 있음ㅋㅋ 맺고 끊음 확실한 사람이 관계 단단하게 해 줌',
    '물 기운 0 → 마음의 여유가 부족할 때 있음. 차분하고 생각 깊은 사람이 쉼표 돼 줌',
  ];
  const SPOUSE = [                                                     // 일지(배우자 자리) → 연인에게 바라는 모습
    '지혜롭고 대화 잘 통하는', '성실하고 묵묵히 곁 지키는', '꿈 크고 활동적인', '다정하고 감성 맞는',
    '능력 있고 큰 그림 같이 그릴', '센스 있고 열정적인', '밝고 솔직해서 같이 있으면 재밌는', '따뜻하고 가정적인',
    '재치 있고 일 처리 시원시원한', '깔끔하고 자기관리 확실한', '의리 있고 믿음직한', '마음 넓고 자유로운',
  ];
  // 결혼하면 (2026-11-29 사용자 요청): 배우자 자리(일지)가 나(일간)에게 어떤 기운인지 → 부부 모습. 순서 = 비겁·식상·재성·관성·인성
  // 성별을 모르는 미리보기에서도 쓰므로 남녀 구분 없는 말로 쓴다
  const MARRY = [
    '결혼하면 친구 같은 부부 됨. 취미랑 대화가 잘 맞아서 같이 놀 때 제일 행복함. 둘 다 고집 세지면 주도권 싸움 날 수 있으니 집안일·돈 관리 역할을 나눠 두면 평화로움',
    '결혼하면 배우자 챙기는 데 진심인 스타일. 표현 잘하고 집 분위기를 밝게 만듦. 챙김이 잔소리로 넘어가지 않게 한 번 참는 게 포인트. 아이 생기면 육아에도 진심일 확률 높음',
    '결혼하면 현실 감각 좋은 살림꾼 부부 됨. 돈 관리랑 생활 계획이 착착 맞음. 배우자한테 아낌없이 잘해 주는 편인데, 너무 다 챙기려다 통제처럼 느껴지지 않게만 조심',
    '결혼하면 책임감 있고 반듯한 가정 꾸림. 서로 지켜 주는 든든한 관계인데, 규칙이랑 기대가 많아지면 숨 막힐 수 있으니 가끔은 느슨하게 풀어 주기',
    '결혼하면 배우자한테 챙김 받는 복 있음. 마음 편하고 안정적인 집이 됨. 기대기만 하면 상대가 지칠 수 있으니 고맙다는 말 자주 하기',
  ];
  const MARRY_BRANCH = {
    hap: '배우자 자리에 합 있음 → 인연이 자연스럽게 이어지고 결혼 뒤에도 정이 잘 붙음',
    samHap: '배우자 자리가 내 사주 다른 자리(년·월·시)랑 손발 척척 맞음(삼합) → 양가 가족이나 주변 도움 받기 좋음',
    chung: '배우자 자리에 충 있음 → 이사·직장 같은 변화가 많은 결혼 생활. 서두르기보다 충분히 연애해 보고 결혼하는 게 안정적임',
    wonjin: '배우자 자리에 원진 있음 → 사소한 말이 쌓이기 쉬움. 서운한 건 그날 풀기가 부부 생활 핵심',
  };
  const EL_NAME = ['목(나무)', '화(불)', '토(흙)', '금(쇠)', '수(물)'];
  const ganName = g => `${GAN_KO[g]}${EL[g >> 1]}(${GAN_IMG[g]})`;

  // 별명 (MZ 말투): 타고난 일주 60가지로 정하고, 올해 연애운 별점에 따라 앞말이 바뀐다
  // 앞말 (2026-11-30 "조합이 다양했으면", "MBTI도 다 따져야"): 기본 = 별점 × E/I(모르면 양쪽).
  // 여기에 MBTI 나머지 글자(N/S·T/F·J/P)와 오행(별 4~5면 강한 오행, 1~2면 없는 오행) 문구를 후보로 더하고, 사람마다 사주 글자로 하나를 고정해서 고름
  const NICK_MOOD = {
    5: [['폼 미친', '노 젓는 중인', '물 들어온', '인싸력 터진', '플러팅 만렙인', '각성한'],
        ['폼 미친', '숨어도 들키는', '몰래 떡상한', '방에서도 빛나는', '조용히 대박 난', '숨겨 둔 매력 터진', '흐름 탄']],
    4: [['물 오른', '썸 냄새 맡은', '슬슬 시동 거는', '기세 좋은', '감 잡은'],
        ['물 오른', '은근 설레는', '혼자 기대 중인', '티 안 나게 신난', '살짝 두근대는', '몰래 웃는']],
    3: [['', '평타 치는', '간 보는 중인', '무난무난한', '밸런스 맞춘'],
        ['', '평타 치는', '눈치 보는 중인', '관망 중인', '잔잔한']],
    2: [['숨 고르는', '친구랑만 바쁜', '썸만 타는', '잠깐 쉬어 가는', '일단 놀고 보는'],
        ['숨 고르는', '버퍼링 걸린', '로딩 중인', '답장 3일 걸리는', '읽고 고민하는']],
    1: [['충전 중인', '연애 빼고 다 하는', '친구가 1순위인', '겨울잠 자는', '연애 휴업 중인'],
        ['충전 중인', '방구석 충전 중인', '전원 절약 모드인', '동면 중인', '잠수 탄', '이불 밖은 위험한']],
  };
  // MBTI 글자별: [별 4~5, 별 3, 별 1~2]
  const NICK_MBTI = {
    N: [['망상 연애 중인', '상상력 터진'], ['머릿속으로 썸 타는'], ['상상으로만 연애하는', '망상으로 버티는']],
    S: [['현실 직진하는', '데이트 코스 다 짠'], ['현실 감각 챙긴'], ['맛집만 찾는', '집 앞만 다니는']],
    T: [['팩트로 플러팅하는', '논리로 꼬시는'], ['장단점 따지는'], ['연애도 분석 중인', '감정 로딩 느린']],
    F: [['감성 폭발한', '설렘 과다인'], ['공감 장인인'], ['혼자 서사 쓰는', '노래 듣고 우는']],
    J: [['계획표에 연애 넣은', '고백 일정 잡은'], ['일정표 정리 중인'], ['연애도 조율 중인', '연애는 다음 분기인']],
    P: [['즉흥 썸 타는', '일단 지르는'], ['흘러가는 대로 사는'], ['내일부터 연애할', '연애 미루는']],
  };
  // 오행(목·화·토·금·수): 별 4~5면 많은(3개 이상) 오행, 별 1~2면 없는 오행
  const NICK_EL = {
    high: [['쑥쑥 크는', '봄 터진'], ['불타오르는', '점화 완료된'], ['풍년 든', '수확 앞둔'], ['광 나는', '번쩍번쩍한'], ['파도 탄', '물살 탄']],
    low: [['물 주기 기다리는', '새싹 기다리는'], ['라이터 빌리는', '불씨 찾는'], ['정착 못 한', '발 붙일 데 찾는'], ['날 무뎌진', '광 잃은'], ['촉촉함 구하는', '목마른']],
  };
  const seed = r => r.pillars.reduce((h, p) => (h * 31 + p.g * 12 + p.z) % 1000003, 7);
  /** 앞말 후보 전부 (시험 페이지·검사도 씀) */
  function moodPool(r, yearStars, mbti) {
    const m = NICK_MOOD[yearStars];
    if (!m) return [''];
    const ok = /^[EI][NS][TF][JP]$/.test(mbti || ''), band = yearStars >= 4 ? 0 : yearStars === 3 ? 1 : 2;
    const pool = ok ? [...m[mbti[0] === 'E' ? 0 : 1], ...[...mbti.slice(1)].flatMap(c => NICK_MBTI[c][band])] : m.flat();
    if (band === 0) r.count.forEach((n, e) => { if (n >= 3) pool.push(...NICK_EL.high[e]); });
    if (band === 2) r.count.forEach((n, e) => { if (!n) pool.push(...NICK_EL.low[e]); });
    return [...new Set(pool)];
  }
  /** 별명. yearStars = 올해 연애운 별점(없으면 앞말 없음), mbti = 앞말 후보에 반영 */
  function nickname(r, yearStars, mbti) {
    const [name, emoji] = ILJU[iljuIndex(r.pillars[2].g, r.pillars[2].z)], pool = moodPool(r, yearStars, mbti);
    const mood = pool[seed(r) % pool.length];
    return { text: (mood ? mood + ' ' : '') + name, emoji };
  }

  // 커플 별명: 일간 관계 × 배우자 자리(일지) 관계 25칸. 점수·MBTI 특별 조합(COUPLE_X)이 맞으면 그쪽이 먼저. 둘 중 누가 봐도 같은 별명
  const COUPLE = {
    hap: { hap: ['전생에 나라 구한 듀오', '운명 풀패키지 커플', '자석 두 개 붙어 버림', '하늘이 정한 짝꿍'],
      samHap: ['눈 맞고 말도 통함', '텐션 맞춤 완료 커플', '첫눈에 반했는데 대화도 됨', '설렘이랑 편함 다 잡음'],
      chung: ['첫눈에 반하고 첫판에 싸움', '끌리는데 자꾸 부딪힘', '밀당 장인 콤비', '좋아서 싸우는 사이'],
      wonjin: ['좋아하는데 왜 서운함?', '눈치게임 중인 커플', '첫눈엔 반했는데 답장은 오해', '설레다 삐지다 반복'],
      same: ['거울 보고 반한 커플', '취향 복붙 첫눈 커플', '닮아서 끌린 사이'],
      none: ['일단 끌리고 봄', '썸 시작 버튼 눌림', '첫눈에 꽂힌 사이', '심쿵 먼저 온 커플'] },
    saeng: { hap: ['인간 보조배터리 커플', '상부상조 끝판왕', '서로 살리는 찰떡 듀오', '서로 비타민 커플'],
      samHap: ['둘이 있으면 레벨업', '팀플 에이스 듀오', '쿵짝 잘 맞는 서포터즈', '같이 크는 성장 커플'],
      chung: ['티격태격 성장 듀오', '살려 주는데 잔소리 동반', '싸우면서 크는 사이', '잔소리도 사랑임'],
      wonjin: ['챙겨 주는데 말투가 문제', '츤데레 상부상조', '다정한데 서운한 사이', '고맙다는 말 아끼는 커플'],
      same: ['생활 패턴 복붙 커플', '서로 충전해 주는 쌍둥이', '같은 리듬 서포터즈'],
      none: ['서로 밥 챙겨 주는 사이', '은근 든든 콤비', '소소하게 서로 충전 중', '말없이 챙기는 사이'] },
    same: { hap: ['도플갱어 찰떡', '쌍둥이 텐션 커플', '나랑 똑같은 애 찾음', '복붙인데 설렘'],
      samHap: ['말 안 해도 아는 사이', '같은 밈에 같이 웃음', '취향 공유 무한루프', '눈빛 텔레파시 커플'],
      chung: ['고집 대 고집', '똑같아서 안 짐', '닮아서 부딪힘 듀오', '거울 보고 싸우는 커플'],
      wonjin: ['같은 편인데 눈치싸움', '비슷한데 왜 삐짐?', '속마음 아는 척 커플', '닮은꼴 서운함 배틀'],
      same: ['완전 복붙 커플', '데칼코마니 커플', '분신술 쓴 듯한 사이'],
      none: ['친구 같은 커플', '편안함 만렙', '무난하게 잘 맞음', '잠옷 데이트 가능 커플'] },
    geuk: { hap: ['앙숙인데 찰떡', '싸워도 결국 붙어 있음', '화해 장인 커플', '톰과 제리 아님 주의'],
      samHap: ['말싸움도 대화임', '핑퐁 랠리 커플', '투닥투닥 꿀케미', '티키타카 국가대표'],
      chung: ['매일이 결승전 커플', '실전 스파링 듀오', '불꽃 튀는 라이벌 커플', '오늘도 토론 배틀'],
      wonjin: ['누가 먼저 사과함?', '서운함 배틀 진행 중', '은근한 자존심 대결', '먼저 연락하면 지는 사이'],
      same: ['닮았는데 주도권 싸움', '같은 자리 노리는 커플', '왕좌는 하나뿐'],
      none: ['리모컨 쟁탈 듀오', '주도권 쟁탈전 커플', '밀고 당기기 장인', '메뉴 결정권 쟁탈전'] },
  };
  // [조건 설명, 조건(총점, MBTI 점수), 별명들] — 위에서부터 먼저 맞는 것. MBTI 점수: 95 궁합표 천생연분, 80 둘 다 N, 65 둘 다 S, 30 감성 NF와 현실 S
  // 총점 = 사주×0.6 + MBTI×0.4, 사주 최고 95점이라 둘 다 N은 89점·둘 다 S는 83점·NF와 S는 69점이 최고 → 기준을 그 안에서 잡음
  const COUPLE_X = [
    ['90점+ · MBTI 천생연분', (t, ms) => t >= 90 && ms === 95, ['우주가 밀어주는 커플', '사주도 MBTI도 합격', '빈틈 없는 공식 커플']],
    ['85점+ · 둘 다 N', (t, ms) => t >= 85 && ms === 80, ['새벽 3시 토론 커플', '망상 공유 찰떡 듀오', '상상 연애 만렙 커플']],
    ['80점+ · 둘 다 S', (t, ms) => t >= 80 && ms === 65, ['맛집 리스트 공유 커플', '계획표 싱크로 커플', '현실 찰떡 생활 콤비']],
    ['65점+ · 감성 NF와 현실 S', (t, ms) => t >= 65 && ms === 30, ['꿈꾸는 애 지키는 애', '감성 담당 현실 담당', '구름이랑 땅 찰떡 콤비']],
    ['60점 밑 · MBTI 천생연분', (t, ms) => t < 60 && ms === 95, ['MBTI 혼자 멱살 캐리', '하늘은 반대 MBTI는 찬성', '사주 몰래 연애 중']],
    ['60~79점 · MBTI 천생연분', (t, ms) => t < 80 && ms === 95, ['서류 합격 면접 대기', '사주는 고민 중 MBTI는 찬성', 'MBTI가 하드캐리 중']],
    ['60점 밑 · 감성 NF와 현실 S', (t, ms) => t < 60 && ms === 30, ['서로 외계인 커플 👽', '다른 행성 교환학생', '번역기 필수 커플']],
    ['60점 밑 · 둘 다 N', (t, ms) => t < 60 && ms === 80, ['평행세계에선 100점', '망상으로 극복 커플', '점수는 상상으로 채움']],
    ['60점 밑 · 둘 다 S', (t, ms) => t < 60 && ms === 65, ['점수 안 믿는 현실파', '직접 해 봐야 아는 커플', '숫자보다 실전파']],
  ];
  function couple(A, B, total, mbti) {
    const ga = A.pillars[2].g, gb = B.pillars[2].g, ea = ga >> 1, eb = gb >> 1, za = A.pillars[2].z, zb = B.pillars[2].z;
    const gan = (ga - gb + 10) % 10 === 5 ? 'hap' : (ea + 1) % 5 === eb || (eb + 1) % 5 === ea ? 'saeng' : ea === eb ? 'same' : 'geuk';
    const zhi = za === zb ? 'same' : zhiRel(za, zb) || 'none';
    const fill = [[A, B], [B, A]].some(([P, Q]) => P.count.some((n, e) => !n && Q.count[e] >= 2));     // 서로 없는 기운 채워 줌
    const pool = COUPLE_X.find(([, ok]) => ok(total, mbti?.score))?.[2] || COUPLE[gan][zhi];
    return { gan, zhi, fill, nick: pool[(seed(A) + seed(B)) % pool.length] };
  }

  /** 연애 사주 풀이. r = calc() 또는 unpack() 결과 */
  function reading(r) {
    const g = r.pillars[2].g, z = r.pillars[2].z, e = g >> 1;
    const max = Math.max(...r.count), lack = r.count.flatMap((n, i) => n ? [] : [i]);
    const strong = max >= 3 ? r.count.indexOf(max) : -1;
    return {
      type: `${GAN_KO[g]}${ZHI_KO[z]}일주 · ${GAN_IMG[g]}`,
      me: GAN_LOVE[g],
      tmi: ILJU[iljuIndex(g, z)][2],
      style: [
        ...(strong >= 0 ? [EL_STRONG[strong]] : []),
        ...lack.map(i => EL_LACK[i]),
        `배우자 자리는 ${ZHI_KO[z]}(${ZHI_ANIMAL[z]}) → ${SPOUSE[z]} 연인 원함`,
      ],
      meet: [
        `${ganName((g + 5) % 10)} 일간인 사람 → 첫눈에 서로 끌리는 천간합 짝임`,
        `${EL_NAME[(e + 4) % 5]} 기운 강한 사람 → 나 품어 주고 힘 채워 줌`,
        ...lack.filter(i => i !== (e + 3) % 5 && i !== (e + 4) % 5).map(i => `${EL_NAME[i]} 기운 많은 사람 → 나한테 없는 거 채워 줌`),
        `${SPOUSE[z]} 사람한테 마음 열림`,
      ],
      avoid: `${EL_NAME[(e + 3) % 5]} 기운 너무 센 사람이랑은 부딪히기 쉬움. 한 박자 쉬어 가기`,
      marry: [
        MARRY[(ZHI_EL[z] - e + 5) % 5],
        // 배우자 자리와 년·월·시 지지의 관계 (종류마다 한 번만, 충 → 원진 → 합 → 삼합 순으로 먼저 보여 줌)
        ...['chung', 'wonjin', 'hap', 'samHap'].filter(k => r.pillars.some((p, i) => i !== 2 && p.z !== z && zhiRel(z, p.z) === k)).map(k => MARRY_BRANCH[k]),
      ],
    };
  }

  // 둘이 결혼하면 (2026-11-30 사용자: "매칭된 상태에서는 상대와 결혼하면"): 배우자 자리(일지)끼리 + 일간끼리 관계. A = 나
  const TOGETHER_ZHI = {
    hap: '배우자 자리끼리 육합 → 살수록 정 깊어지는 부부. 결혼하고 더 좋아지는 타입임',
    samHap: '배우자 자리끼리 삼합 → 같은 목표 보고 달리는 팀플 부부. 집 마련·여행 계획 척척 맞음',
    chung: '배우자 자리끼리 충 → 이사·이직 같은 변화 많은 결혼 생활. 다투면 그날 바로 풀고, 연애 충분히 해 보고 결정하기',
    wonjin: '배우자 자리끼리 원진 → 사소한 말에 서운해지기 쉬움. 서운한 건 쌓아 두지 말고 그날 말하기',
    same: '둘 배우자 자리가 똑같음 → 생활 습관이 닮아서 같이 살기 편함. 대신 둘 다 양보 안 하면 고집 대결',
    none: '배우자 자리끼리 무난 → 큰 파도 없이 잔잔하게 굴러가는 결혼 생활',
  };
  function marryTogether(A, B) {
    const ga = A.pillars[2].g, gb = B.pillars[2].g, ea = ga >> 1, eb = gb >> 1, za = A.pillars[2].z, zb = B.pillars[2].z;
    const gan = (ga - gb + 10) % 10 === 5 ? '천간합 → 결혼해도 연애 때처럼 서로 설레는 사이 유지됨'
      : ea === eb ? '같은 오행 일간 → 친구 같은 부부. 집안일·돈 관리 역할만 정해 두면 평화로움'
      : (ea + 1) % 5 === eb ? '내가 상대를 챙겨 주는 쪽 → 상대가 고맙다는 말 자주 해 주면 오래 감'
      : (eb + 1) % 5 === ea ? '상대가 나를 챙겨 주는 쪽 → 받기만 하지 말고 고맙다는 말 자주 하기'
      : (ea + 2) % 5 === eb ? '내가 리드하는 결혼 생활 → 큰 결정은 꼭 상대 의견 먼저 묻기'
      : '상대가 리드하는 결혼 생활 → 내 의견 참지 말고 그때그때 말하기';
    return [TOGETHER_ZHI[za === zb ? 'same' : zhiRel(za, zb) || 'none'], gan];
  }

  // ── 시기별 연애운: 올해(세운)·이번 달(월운)·오늘(일진) 간지가 내 사주에 주는 영향 ──
  /** 지금 시점의 간지. 년·월은 절기 기준, 일은 한국 날짜 기준 */
  function periods(date = new Date()) {
    const ym = solarAt(date.getTime() + 8 * 3600e3).getLunar().getEightChar();
    const kst = new Date(date.getTime() + 9 * 3600e3);
    const d = Solar.fromYmd(kst.getUTCFullYear(), kst.getUTCMonth() + 1, kst.getUTCDate()).getLunar().getEightChar();
    return {
      year: (p => { const y = kst.getUTCFullYear(); return { ...p, name: `${((y - 4) % 10 + 10) % 10 === p.g ? y : y - 1}년` }; })(pillar(ym.getYear(), '년')),   // 입춘 전에는 지난해
      month: { ...pillar(ym.getMonth(), '월'), name: `${kst.getUTCMonth() + 1}월` },
      day: { ...pillar(d.getDay(), '일'), name: '오늘' },
    };
  }
  // 십신: 그 시기 천간이 내 일간에 주는 기운 10가지 [문장, 별점 가감]. 순서 = (오행 관계 × 2) + (음양이 다르면 1)
  const THEME = [
    ['나랑 닮은 사람한테 끌리는 시기임. 친구 같은 편한 인연 생기기 쉬움', 0],                          // 비견
    ['경쟁자 등장 주의보 뜸. 맘에 드는 사람 있으면 망설이지 말고 먼저 가기', -0.5],                     // 겁재
    ['여유 생기고 매력 자연스럽게 흘러넘치는 시기임. 편하게 웃는 모습에 상대가 넘어옴', 0.5],          // 식신
    ['표현력 폭발하는 시기임. 고백각인데 말 날카로워지지 않게만 조심', 0.5],                            // 상관
    ['새로운 만남 우르르 들어오는 시기임. 모임이나 소개팅 나가면 뜻밖의 인연 만날 각', 1],              // 편재
    ['안정적인 인연 들어오는 시기임. 차근차근 믿음 쌓는 만남이 잘 풀림', 0.5],                         // 정재
    ['강렬한 끌림 찾아오는 시기임. 설렘 큰 만큼 상대는 천천히 알아 가기', 0.5],                         // 편관
    ['진지한 인연 찾아오는 시기임. 가벼운 만남보다 오래 갈 관계 고민하게 됨', 1],                       // 정관
    ['혼자만의 시간 필요한 시기임. 서두르지 말고 내 마음부터 들여다보기', -0.5],                        // 편인
    ['사랑받는 시기임. 나 아껴 주는 사람 알아보는 눈 생김', 0],                                        // 정인
  ];
  const BRANCH = {
    hap: ['배우자 자리랑 합 들어옴 → 인연 맺어지기 딱 좋음', 1],
    samHap: ['지인 소개나 모임에서 인연 이어지기 쉬움', 0.5],
    chung: ['배우자 자리 흔들림 → 관계에 변화 생기기 쉬움. 큰 결정은 한 번 더 생각하기', -1],
    wonjin: ['사소한 말이 오해로 번지기 쉬움. 서운한 건 그때그때 말로 풀기', -0.5],
  };
  const PEACH = [9, 6, 3, 0];                                          // 도화: 申子辰→酉, 巳酉丑→午, 寅午戌→卯, 亥卯未→子 (지지 번호 % 4로 묶음)
  const PREFIX = { year: '올해는', month: '이번 달은', day: '오늘은' };

  /** 한 시기의 연애운. r = 내 사주, p = periods()의 year/month/day, scope = 'year'|'month'|'day' */
  function fortune(r, p, scope) {
    const e = r.pillars[2].g >> 1, dz = r.pillars[2].z, yz = r.pillars[0].z;
    const theme = (((p.g >> 1) - e + 5) % 5) * 2 + ((p.g + r.pillars[2].g) % 2);
    const lines = [`${PREFIX[scope]} ${THEME[theme][0]}`];
    let s = 3 + THEME[theme][1];
    const rel = p.z === dz ? null : zhiRel(dz, p.z);
    if (rel) { lines.push(BRANCH[rel][0]); s += BRANCH[rel][1]; }
    if (p.z === PEACH[dz % 4] || p.z === PEACH[yz % 4]) { lines.push('도화 들어옴 → 이성 눈에 확 띄고 인기 떡상함🌸'); s += 1; }
    const stars = Math.max(1, Math.min(5, Math.round(s)));
    return { title: `${p.name} ${p.ko}${p.label}`, stars, lines };
  }

  /** 두 사람 {saju: calc() 결과, mbti: 'ENFP'} → 궁합 */
  function match(a, b) {
    const saju = sajuScore(a.saju, b.saju), mbti = mbtiScore(a.mbti, b.mbti);
    const total = Math.round(mbti ? saju.score * W.sajuWeight + mbti.score * (1 - W.sajuWeight) : saju.score);
    return { total, saju, mbti, marry: marryTogether(a.saju, b.saju), ...couple(a.saju, b.saju, total, mbti) };
  }

  const api = { calc, match, reading, nickname, moodPool, NICK_MOOD, NICK_MBTI, NICK_EL, COUPLE, COUPLE_X, iljuIndex, periods, fortune, pack, unpack, PLACES, EL, ZHI_EL, W };
  if (typeof module === 'object') module.exports = api; else root.Saju = api;
})(this);
