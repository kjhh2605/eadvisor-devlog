// 글자 폭 어림(이름표 폭, 겹침 판단, 줄임표에 쓴다). 실제 글꼴을 재지 않고 글자 종류로 어림한다.
// 서비스 FE/src/features/roadmap/model/text.ts를 그대로 옮겼다(같은 어림값이라 이름표가 서비스와 같은 길이에서 줄어든다).

export function est(s, size) {
  let w = 0;
  for (const ch of String(s)) {
    const c = ch.codePointAt(0) ?? 0;
    w += c > 0x2e80 ? 0.9 : ch === ' ' ? 0.28 : /[·–›×/]/.test(ch) ? 0.42 : 0.56;
  }
  return w * size;
}

/** 글자가 maxW보다 길면 뒤를 줄이고 …를 붙인다 */
export function fit(value, size, maxW) {
  let s = String(value);
  if (est(s, size) <= maxW) return s;
  while (s.length > 1 && est(s + '…', size) > maxW) s = s.slice(0, -1);
  return s.trim() + '…';
}

/** 두 부분으로 쓰는 이름(앞은 가늘게, 마지막 낱말은 굵게)을 maxW 안에 넣는다.
    넘치면 마지막 낱말은 남기고 앞쪽을 줄인다. 낱말이 하나뿐이거나 마지막 낱말만으로 넘치면 통째로 줄인다 */
export function fitTail(value, size, maxW) {
  const k = value.lastIndexOf(' '), head = value.slice(0, k + 1), tail = value.slice(k + 1);
  if (est(value, size) <= maxW) return [head, tail];
  const room = maxW - est(` ${tail}`, size);
  if (k < 0 || room < size * 2.5) return ['', fit(value, size, maxW)];
  return [`${fit(head.trim(), size, room)} `, tail];
}
