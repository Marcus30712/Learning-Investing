// 기준일 표시: "2026-12" → "2026년 12월 기준". 모양이 맞지 않으면 null.
export const ASOF_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function asOfLine(v) {
  const m = typeof v === "string" ? ASOF_RE.exec(v) : null;
  return m ? `${m[1]}년 ${Number(m[2])}월 기준` : null;
}
