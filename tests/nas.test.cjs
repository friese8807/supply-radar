// node tests/nas.test.cjs — NAS 수집 시각표
const assert = require('assert'); const { due } = require('../nas/run.cjs');
const T = s => Date.parse(s), M = 60e3;
const at = (s, f, d = f, p = f) => { const n = T(s); return due(n, { fetch: n - f * M, detail: n - d * M, push: n - p * M }); };
assert.deepStrictEqual(due(T('2026-12-27T12:00+09:00'), { fetch: 0, detail: 0, push: 0 }), { fetch: true, detail: true, beat: true });   // 켰을 때
assert(at('2026-12-28T10:00+09:00', 1).fetch); assert(!at('2026-12-28T10:00+09:00', 0.5).fetch);   // 한국 장중 1분
assert(!at('2026-12-28T10:00+09:00', 1, 29).detail); assert(at('2026-12-28T10:00+09:00', 1, 30).detail);   // 상세 30분
assert(!at('2026-12-28T08:49+09:00', 30).fetch); assert(at('2026-12-28T08:50+09:00', 30).fetch);
assert(at('2026-12-28T15:45+09:00', 0.2, 5).fetch && at('2026-12-28T15:45+09:00', 0.2, 5).detail);   // 마감 한 번 더
assert(!at('2026-12-28T15:50+09:00', 4).fetch); assert(at('2026-12-28T16:00+09:00', 4).fetch); assert(!at('2026-12-28T18:59+09:00', 120).fetch); assert(at('2026-12-28T19:01+09:00', 120).fetch);
assert(at('2026-12-29T00:00+09:00', 5).fetch); assert(!at('2026-12-29T00:00+09:00', 4).fetch); assert(!at('2026-12-29T00:00+09:00', 5, 300).detail);   // 뉴욕 월 10:00
assert(at('2026-12-26T03:00+09:00', 5).fetch);   // 한국 토요일 새벽 = 뉴욕 금요일 장중
assert(!at('2026-12-26T10:00+09:00', 999).fetch); assert(!at('2026-12-27T16:30+09:00', 999).fetch); assert(!at('2026-12-28T01:00+09:00', 999).fetch);   // 주말
assert(at('2026-07-01T22:30+09:00', 5).fetch && !at('2026-12-28T22:50+09:00', 5).fetch);   // 서머타임
assert(at('2026-12-26T10:00+09:00', 11).beat && !at('2026-12-26T10:00+09:00', 9).beat);
console.log('ok');
