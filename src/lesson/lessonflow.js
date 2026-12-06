// 레슨 진행 상태 기계: cards → items → retry → speak → done
// 순수 함수만. 화면은 current()로 지금 보여 줄 것을 묻고, nextCard()/answer()/rateSpeak()로 다음 상태를 받는다.
// - 고르기 계열 문제를 틀리면 본 문제 줄 끝에 다시 넣는다(retry). 같은 문제는 최대 MAX_ATTEMPTS번.
// - 말해 보기(speak) 카드는 본 문제와 재도전이 모두 끝난 뒤에 모아서 낸다.
//   맞고 틀림이 아니라 자기 평가("full"|"partial"|"none")라서 다시 넣지 않고 perfect에도 영향이 없다.
// - 문제 번호는 항상 lesson.items 안의 원래 번호다.

export const MAX_ATTEMPTS = 3;

const RATINGS = ["full", "partial", "none"];

export function startFlow(lesson) {
  const items = lesson && Array.isArray(lesson.items) ? lesson.items : [];
  const main = [];
  const speak = [];
  items.forEach((it, i) => {
    if (it && it.type === "speak") speak.push(i);
    else main.push({ i, retry: false });
  });
  const s = {
    cards: lesson && Array.isArray(lesson.cards) ? lesson.cards.length : 0,
    cardPos: 0,
    main, mainPos: 0,
    speak, speakPos: 0,
    attempts: {},      // 문제 번호 → 답한 횟수
    firstTry: {},      // 문제 번호 → 첫 답이 맞았는지
    solved: {},        // 문제 번호 → 결국 맞혔는지
    gaveUp: [],        // 최대 횟수까지 틀린 문제 번호
    speakRatings: {},  // 문제 번호 → "full" | "partial" | "none"
    perfect: true,
    phase: "cards",
    _lesson: lesson,
  };
  return withPhase(s);
}

function phaseOf(s) {
  if (s.cardPos < s.cards) return "cards";
  if (s.mainPos < s.main.length) return s.main[s.mainPos].retry ? "retry" : "items";
  if (s.speakPos < s.speak.length) return "speak";
  return "done";
}

function withPhase(s) {
  s.phase = phaseOf(s);
  return s;
}

function clone(s) {
  return {
    ...s,
    main: s.main.slice(), speak: s.speak.slice(),
    attempts: { ...s.attempts }, firstTry: { ...s.firstTry }, solved: { ...s.solved },
    gaveUp: s.gaveUp.slice(), speakRatings: { ...s.speakRatings },
  };
}

/** 지금 보여 줄 것: { phase, index, card } | { phase, index, item, retry, attempt } | { phase: "done" } */
export function current(s, lesson = s._lesson) {
  const ph = phaseOf(s);
  if (ph === "done") return { phase: "done" };
  if (ph === "cards") return { phase: ph, index: s.cardPos, card: lesson ? lesson.cards[s.cardPos] : undefined };
  if (ph === "speak") {
    const i = s.speak[s.speakPos];
    return { phase: ph, index: i, item: lesson ? lesson.items[i] : undefined, retry: false, attempt: 1 };
  }
  const e = s.main[s.mainPos];
  return {
    phase: ph, index: e.i, retry: e.retry, attempt: (s.attempts[e.i] || 0) + 1,
    item: lesson ? lesson.items[e.i] : undefined,
  };
}

export function nextCard(s) {
  const n = clone(s);
  if (n.cardPos < n.cards) n.cardPos++;
  return withPhase(n);
}

/** 고르기 계열 문제 채점 결과를 받는다. items·retry 단계가 아니면 상태 그대로. */
export function answer(s, correct) {
  const ph = phaseOf(s);
  const n = clone(s);
  if (ph !== "items" && ph !== "retry") return withPhase(n);
  const e = n.main[n.mainPos];
  const i = e.i;
  const tries = (n.attempts[i] || 0) + 1;
  n.attempts[i] = tries;
  if (tries === 1) n.firstTry[i] = !!correct;
  if (correct) {
    n.solved[i] = true;
  } else {
    n.perfect = false;
    if (tries < MAX_ATTEMPTS) n.main.push({ i, retry: true });
    else n.gaveUp.push(i);
  }
  n.mainPos++;
  return withPhase(n);
}

/** 말해 보기 자기 평가. speak 단계가 아니거나 모르는 평가면 상태 그대로. perfect에는 영향 없음. */
export function rateSpeak(s, rating) {
  const n = clone(s);
  if (phaseOf(s) !== "speak" || !RATINGS.includes(rating)) return withPhase(n);
  n.speakRatings[n.speak[n.speakPos]] = rating;
  n.speakPos++;
  return withPhase(n);
}

/** 레슨 결과 요약 */
export function summary(s) {
  const steps = s.cards + s.main.length + s.speak.length;
  const doneSteps = s.cardPos + s.mainPos + s.speakPos;
  return {
    done: phaseOf(s) === "done",
    perfect: s.perfect,
    firstTryCount: Object.values(s.firstTry).filter(Boolean).length,
    gaveUp: s.gaveUp.slice(),
    speakRatings: { ...s.speakRatings },
    progress: steps ? doneSteps / steps : 1,
  };
}
