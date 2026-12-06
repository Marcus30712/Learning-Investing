// 고르기 계열 문제 채점(순수 함수). 화면은 학습자가 고른 것을 「원래 번호」로 넘긴다.
// - choice·best·blank: 고른 보기(칩)의 원래 번호
// - truefalse: true | false
// - order: 고른 줄의 원래 번호 배열(맨 위부터)
// - match: 왼쪽 i번에 붙인 오른쪽 짝의 원래 번호 배열
// speak는 자기 평가라 채점하지 않는다(늘 false).

const sameTexts = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function judge(item, resp) {
  if (!item || typeof item !== "object") return false;
  switch (item.type) {
    case "choice":
    case "best":
    case "blank":
      return Number.isInteger(resp) && resp === item.answer;
    case "truefalse":
      return typeof resp === "boolean" && resp === item.answer;
    case "order": {
      const lines = Array.isArray(item.lines) ? item.lines : [];
      if (!Array.isArray(resp) || resp.length !== lines.length) return false;
      return sameTexts(resp.map((i) => lines[i]), lines);
    }
    case "match": {
      const pairs = Array.isArray(item.pairs) ? item.pairs : [];
      if (!Array.isArray(resp) || resp.length !== pairs.length) return false;
      return pairs.every((p, i) => Number.isInteger(resp[i]) && pairs[resp[i]] && pairs[resp[i]][1] === p[1]);
    }
    default:
      return false;
  }
}
