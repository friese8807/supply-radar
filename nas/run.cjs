#!/usr/bin/env node
/* 수급 레이더 — NAS 에서 계속 돌며 자료를 받아 GitHub 의 data·detail 브랜치에 올린다 (.github/workflows/data.yml 과 같은 일).
 *   한국 장중(평일 08:50~15:45) 1분마다 · 미국 장중(뉴욕 평일 09:25~16:10) 5분마다 · 마감 뒤 15:45, 16:00, 19:00, 22:00
 *   종목 상세는 켰을 때, 한국 장중 30분마다, 마감 뒤 같은 시각
 *   받을 것이 없는 시간에도 10분마다 같은 자료를 다시 올려 '살아 있음'을 알린다 → GitHub Actions 는 그동안 쉰다.
 *   네이버에서 받지 못하는 동안은 알리지 않는다 → GitHub Actions 가 이어받는다.
 * 수집 코드(fetch.cjs, detail.cjs, watchlist.json, Code.gs)는 저장소 main 에서 받아 쓰고 한 시간마다 새로 고친다.
 * 필요한 것: Node 20+, git, 환경 변수 GH_TOKEN (nas.env.example 참고) */
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const env = (k, d = '') => (process.env[k] || '').trim() || d;
const DATA = env('DATA_DIR', path.join(__dirname, 'data')), TOKEN = env('GH_TOKEN');
const URL_ = `https://github.com/${env('GH_REPO', 'friese8807/supply-radar')}.git`;
const REPO = path.join(DATA, 'repo'), STATE = path.join(DATA, 'state');
const FILES = { 'data.json': 'prev.json', 'map.json': 'prevmap.json', 'sectors.json': 'prevsec.json' };   // 올리는 이름: fetch.cjs 가 읽는 이름
const AUTHOR = 'supply-radar-nas';   // data.yml 이 이 이름을 보고 NAS 가 살아 있는지 판단한다
const MIN = 60e3;

const parts = (tz, t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(t).map(x => [x.type, x.value])); return { wd: !/Sat|Sun/.test(p.weekday), hm: p.hour + ':' + p.minute, day: `${p.year}-${p.month}-${p.day}`, s: p.second }; };
const log = (...a) => { const k = parts('Asia/Seoul', Date.now()); console.log(`${k.day} ${k.hm}:${k.s}`, ...a); };

/** 지금 무엇을 할 때인지. last = { fetch, detail, push } (마지막으로 한 시각, ms) */
const SLOTS = ['15:45', '16:00', '19:00', '22:00'];
function due(now, last) {
  const k = parts('Asia/Seoul', now), n = parts('America/New_York', now);
  const kr = k.wd && k.hm >= '08:50' && k.hm < '15:45', us = n.wd && n.hm >= '09:25' && n.hm <= '16:10';
  const slot = k.wd ? Math.max(0, ...SLOTS.filter(s => s <= k.hm).map(s => Date.parse(`${k.day}T${s}:00+09:00`))) : 0;
  const every = kr ? MIN : us ? 5 * MIN : Infinity;
  return {
    fetch: !last.fetch || now - last.fetch >= every || last.fetch < slot,
    detail: !last.detail || (kr && now - last.detail >= 30 * MIN) || last.detail < slot,
    beat: now - last.push >= 10 * MIN,
  };
}

// 토큰은 명령줄·주소에 적지 않고 git 에만 환경 변수로 넘긴다. 수집 스크립트에는 넘기지 않는다.
const { GH_TOKEN, ...plainEnv } = process.env;
const conf = [['safe.directory', '*'], ['user.name', AUTHOR], ['user.email', AUTHOR + '@users.noreply.github.com'], ['gc.auto', '0'],
  ...(TOKEN ? [['http.https://github.com/.extraheader', 'Authorization: Basic ' + Buffer.from('x-access-token:' + TOKEN).toString('base64')]] : [])];
const gitEnv = { ...plainEnv, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_COUNT: String(conf.length) };
conf.forEach(([k, v], i) => { gitEnv['GIT_CONFIG_KEY_' + i] = k; gitEnv['GIT_CONFIG_VALUE_' + i] = v; });
function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, env: gitEnv, encoding: 'utf8', timeout: 3 * MIN, maxBuffer: 64e6 });
  if (r.status !== 0) throw new Error(`git ${args[0]} 실패: ${(r.stderr || String(r.error || '')).trim().split('\n').slice(-2).join(' ')}`);
  return r.stdout;
}
const node = (minutes, ...args) => spawnSync(process.execPath, args, { cwd: REPO, env: plainEnv, stdio: ['ignore', 'ignore', 'inherit'], timeout: minutes * MIN }).status === 0;

function updateCode() {
  if (!fs.existsSync(path.join(REPO, '.git'))) { fs.rmSync(REPO, { recursive: true, force: true }); git(DATA, 'clone', '-q', '--depth', '1', '-b', 'main', URL_, REPO); }
  else { git(REPO, 'fetch', '-q', '--depth', '1', 'origin', 'main'); git(REPO, 'reset', '-q', '--hard', 'FETCH_HEAD'); }
}

/** 폴더 내용을 커밋 하나짜리 브랜치로 올린다 (기록이 쌓이지 않게 늘 새로 만든다). */
function push(dir, branch) {
  fs.rmSync(path.join(dir, '.git'), { recursive: true, force: true });
  git(dir, 'init', '-q', '-b', branch); git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', `${branch} ${new Date().toISOString().slice(0, 19)}Z`);
  git(dir, 'push', '-q', '-f', URL_, branch);
}
function pushData() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'data-'));
  try { for (const [n, p] of Object.entries(FILES)) if (fs.existsSync(path.join(STATE, p))) fs.copyFileSync(path.join(STATE, p), path.join(d, n)); push(d, 'data'); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
}

function fetchOnce() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'out-'));
  try {
    if (!node(4, 'fetch.cjs', d, path.join(STATE, 'prev.json'))) return false;
    for (const [n, p] of Object.entries(FILES)) if (fs.existsSync(path.join(d, n))) fs.copyFileSync(path.join(d, n), path.join(STATE, p));
    return true;
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}

let detailCount = 0;
function detailOnce() {
  if (!fs.existsSync(path.join(STATE, 'prevmap.json'))) return;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'detail-'));
  try {
    if (!node(12, 'detail.cjs', d, path.join(STATE, 'prevmap.json'))) return log('✗ 종목 상세를 받지 못했어요');
    const { count } = JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8'));
    if (count < detailCount / 2) return log(`✗ 종목 상세가 ${detailCount} → ${count}개로 줄어 올리지 않았어요`);
    push(d, 'detail'); detailCount = count; log(`종목 상세 ${count}개 올림`);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}

function loadPrev() {   // 켤 때는 GitHub 에 올라간 자료에서 이어 간다 (NAS 가 꺼진 사이 GitHub 가 모은 장중 흐름도 이어지게)
  git(REPO, 'fetch', '-q', '--depth', '1', 'origin', 'data');
  for (const [n, p] of Object.entries(FILES)) try { fs.writeFileSync(path.join(STATE, p), git(REPO, 'show', 'FETCH_HEAD:' + n)); } catch { /* 없으면 넘어간다 */ }
}

const last = { fetch: 0, detail: 0, push: 0, code: 0 };
let ok = false, fails = 0, hour = '', ready = false;
const attempt = (what, f) => { try { f(); return true; } catch (e) { log('✗', what + ':', e.message); return false; } };
function step(now = Date.now()) {
  if (now - last.code >= 60 * MIN) { last.code = now; attempt('코드 새로 고침', updateCode); }
  if (!fs.existsSync(path.join(REPO, 'fetch.cjs'))) { last.code = now - 59 * MIN; return; }   // 1분 뒤 다시
  if (last.push && now - last.push > 25 * MIN) ready = false;   // 오래 못 올렸으면 그사이 GitHub 가 모은 자료부터 받는다
  if (!ready) ready = attempt('지난 자료 받기', loadPrev) || true;
  const todo = due(now, last);
  if (!ok && now - last.fetch >= 10 * MIN) todo.fetch = true;   // 못 받은 채로는 장이 없어도 10분마다 다시
  if (todo.fetch) {
    ok = attempt('자료 받기', () => { if (!fetchOnce()) throw new Error('네이버에서 받지 못했어요'); });
    fails = ok ? 0 : fails + 1;
    last.fetch = ok || fails >= 3 ? now : last.fetch;   // 마감 뒤 자료는 세 번까지 바로 다시
  }
  if (ok && (todo.fetch || todo.beat)) {
    const sent = attempt('올리기', pushData);
    last.push = sent ? now : now - 9 * MIN;   // 실패하면 1분 뒤 다시
    const h = parts('Asia/Seoul', now).hm.slice(0, 2);
    if (sent && h !== hour) { hour = h; log('자료 올림 (정상 동작 중 — 한 시간에 한 번만 적어요)'); }
  }
  if (todo.detail && ok) { last.detail = now; attempt('종목 상세', detailOnce); }
}

if (require.main === module) {
  if (!TOKEN) { log('✗ GH_TOKEN 이 없어요. nas.env 를 확인해 주세요'); process.exit(1); }
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(0));
  fs.mkdirSync(STATE, { recursive: true });
  log('수급 레이더 수집 시작');
  if (process.argv.includes('--once')) { step(); process.exit(ok && last.push ? 0 : 1); }
  const loop = () => { const t = Date.now(); step(t); setTimeout(loop, Math.max(1000, (ok || fails === 0 ? 5000 : 30e3) - (Date.now() - t))); };
  loop();
}
module.exports = { due };
