// 레슨 한 번의 누적 결과: 화면과 이어 하기가 같이 쓰는 순수 함수.
// S = { flow, combo, marks, marked, itemsSolved } (+ 화면 전용 칸은 여기서 안 봄)
// 결과는 finishInfo(S, lesson)만 보고 정하므로, S를 그대로 저장했다 되살리면 결과도 같다.
import { startFlow, summary } from "./lessonflow.js";

export function newSession(lesson) {
  return { flow: startFlow(lesson), combo: 0, marks: [], marked: {}, reviewCorrect: 0, itemsSolved: 0 };
}

/** 개념 점수 표시("right" | "wrong"): 같은 문제·같은 결과는 한 번만. 말해 보기는 여기에 쓰지 않는다. */
export function mark(S, index, concept, outcome) {
  if (!concept) return;
  const key = index + ":" + outcome;
  if (S.marked[key]) return;
  S.marked[key] = true;
  S.marks.push([concept, outcome]);
}

/** 고르기 계열 채점 표시. 돌려줌: { combo } (3연속마다 true) */
export function touchResult(S, cur, ok, review) {
  const it = cur.item || {};
  if (ok) {
    S.combo++;
    S.itemsSolved++;
    if (review) S.reviewCorrect++;
    if (cur.attempt === 1) mark(S, cur.index, it.concept, "right");
  } else {
    S.combo = 0;
    mark(S, cur.index, it.concept, "wrong");
  }
  return { combo: ok && S.combo >= 3 && S.combo % 3 === 0 };
}

/** 레슨 끝 결과. speakRatings의 키는 lesson.items 안의 원래 번호. */
export function finishInfo(S, lesson) {
  const sum = summary(S.flow);
  const weak = [];
  for (const [concept, outcome] of S.marks) {
    if (outcome === "wrong" && !weak.includes(concept)) weak.push(concept);
  }
  return {
    lessonId: lesson && lesson.id,
    perfect: sum.perfect,
    weak,
    speakRatings: sum.speakRatings,
  };
}
