// 용어 사전 검색: 띄어쓰기·대소문자를 무시하고 낱말, 다른 이름, 뜻에서 찾는다. 낱말이 맞는 것이 먼저.
const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();

export function searchTerms(terms, query) {
  const q = norm(query);
  if (!q) return terms.slice();
  const score = (t) => {
    if (norm(t.term) === q) return 0;
    if (norm(t.term).includes(q)) return 1;
    if (t.aka.some((a) => norm(a).includes(q))) return 2;
    if (norm(t.def).includes(q)) return 3;
    return -1;
  };
  return terms.map((t) => [score(t), t]).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
}
