// =============================================================
// 딕스Dix — 서버(API) v17  (B 번호 · C 제목 · D 요약 · E 내용 · F AI 댓글 · G 사진 · H 상자 색 · I 시작 · J 사라지는 시간 · K 버튼 글자 · L 버튼 링크)
//  · 화면은 GitHub 의 index.html. 여기는 '딕스의 소식' 목록만 보내 줌 (doPost)
//  · 이 파일 하나만 Apps Script 에 붙여 넣으면 됨 (다른 파일 필요 없음)
//  · 처음 배포할 때 '외부 서비스에 연결' 권한을 허용해 주세요 (사진을 서버가 받아 오는 데 필요)
//
//  · NOTICE 시트 (4행 머리글, 5행부터 한 줄에 소식 하나)
//      B 번호 | C 제목 | D 요약 | E 내용 | F AI 댓글 | G 사진 | H 상자 색 | I 시작 | J 사라지는 시간 | K 버튼 글자 | L 버튼 링크
//      ★ v15: E 와 예전 F(사진) 사이에 F 'AI 댓글' 칸이 새로 생김 (시트에서 F열 왼쪽에 열 하나 삽입 → 뒤 칸들이 한 칸씩 밀림)
//      → 꼭 쓸 것: C 제목 · I 시작 (둘 중 하나라도 비면 앱에 안 나옴)
//      → D 요약: 메인 화면 티켓에 보이는 짧은 글 (두 줄까지) · 비우면 티켓엔 제목만
//      → E 내용: 티켓을 눌렀을 때 보이는 전체 글 · 비우면 요약을 대신 보여 줌
//      → F AI 댓글: 소식 창의 [AI 댓글] 말풍선에 나옴 · 이렇게 적음 (줄바꿈 = Ctrl+Enter)
//               딕: 딕스가 직접 남길 말   (딕스: 라고 써도 됨)
//               젬: 젬미니(싸구려 보석)가 남길 말   (젬미니: 라고 써도 됨)
//               클: 클로둥(오리 구름)이 남길 말   (클로둥: 이라고 써도 됨)
//               라: 라마형(키 큰 라마 형)이 남길 말   (라마형: 이라고 써도 됨)
//               ('이름:' 이 나올 때마다 댓글 하나 · 같은 사람이 두 번 써도 따로 · 이름 없는 줄은 바로 위 댓글에 이어짐 · 비우면 '아직 남긴 댓글이 없어요')
//      → G 사진: 셀을 고르고 [삽입 → 이미지 → 셀에 이미지 삽입] (가장 간단)
//               ★ 사진은 1MB 이하 권장 (가로 1200px 정도면 충분) · 크면 처음 여는 사람이 오래 기다리고, 서버가 기억(900KB까지)을 못 해서 매번 새로 받아 옴
//               또는 =IMAGE("사진 주소") · =IMAGE(A1) · 사진 주소 · 구글 드라이브 링크
//      → H 상자 색: #ff6fa8 처럼 색 코드 (# 은 빼도 됨 · #f6a 처럼 3자리도 됨) · 비우면 지금처럼 사진 색을 따라감
//               적으면 그 칸 글자가 그 색으로 바뀜 (시트를 고칠 때마다 자동)
//      → I 시작: 이 시각부터 앱에 보임 (그 전엔 숨김) · 비우면 앱에 안 나옴 (꼭 적어야 함)
//      → J 사라지는 시간: 이 시각이 지나면 앱에서 사라짐 · 비우면 계속 보임(∞)
//      → I · J 쓰는 법: 26. 12. 03 / 23시   (= 2026년 12월 3일 23시)
//               26. 12. 03 / 23시 30분 · 2026. 12. 3 · 26.12.03 23:30 도 됨 · 시트 날짜 칸도 됨
//               시각을 빼면: 시작은 그날 0시, 사라지는 시간은 그날 밤 23:59:59
//      → K 버튼 글자 · L 버튼 링크: 소식을 열면 아래에 링크 버튼이 생김 (L 이 있어야 보임 · K 를 비우면 '바로 가기')
//      → B 번호: 비워 두면 서버가 채움 (지금까지 쓴 가장 큰 번호 + 1 · 지운 번호는 다시 안 씀). 앱 순서 = 번호가 큰 것이 위
//               같은 번호를 직접 다시 적어도 제목이 다르면 새 소식으로 봄 (읽음 · 즐겨찾기 · 표정 · T.T 가 새로 시작)
//               (번호는 '읽음' · '즐겨찾기'를 기억하는 기준이기도 해서, 바꾸면 그 소식은 처음 상태가 됨)
//      → 올라온 시각 = I 시작 · NEW 표시는 I 와 '서버가 이 소식을 처음 본 때' 중 늦은 쪽부터 14일
//      → 내용 안의 링크(https://…)는 앱에서 눌러짐 · 줄바꿈(Ctrl+Enter)도 그대로 보임
//      → 지우려면 그 줄을 통째로 삭제
//  · INSTALL 시트 (★ v16 · 4행 머리글, 5행부터): 앱 설치 안내 문구
//      B 이름(고치지 말 것) | C 어디에 | D 언제 보이나 | E 지금 문구(참고용) | F 바꿀 문구 | G 상태 | H 메모  → 앱은 B 이름 · F 바꿀 문구만 씀
//      → F 쓰는 법: 줄바꿈 = Ctrl+Enter · **글자** = 굵게 · {공유} {추가} {메뉴} = 아이콘 그림
//      → F 를 비우면 앱에 들어 있는 기본 문구(= E 지금 문구) · 탭이 없어도 기본 문구로 잘 돌아감
//  · 시트를 고치면 앱에 자동으로 반영: 앱이 50초마다 새로 불러옴 → 늦어도 1분 5초 안에 보임
//  · 배포: 실행 = 나 / 액세스 = 모든 사용자  (코드를 바꾸면 [배포 관리 → 수정 → 새 버전])
//  · ★ v14: [프로젝트 설정 → 시간대] 를 (GMT+09:00) 서울 로 맞춰 두면 가장 안전 (코드는 시트 시간대 기준으로 계산함)
//  · API: 요청 본문(text/plain JSON) { fn, args }
//      getAll                 → { notices: [...], texts: { 이름: "문구" }, now: 서버 시각(밀리초) }   ★ v17: now = 앱이 휴대폰 시계 오차를 맞추는 데 씀
//      getImages([번호])       → { data: { 번호: "data:image/…" }, err: { 번호: "까닭" } }
// =============================================================
const WEB_TITLE = "딕스Dix";

const NOTICE_SHEET = "NOTICE";
const INSTALL_SHEET = "INSTALL";   // 앱 설치 안내 문구 (B 이름 · F 바꿀 문구)
const HEAD_ROW = 4;           // 머리글 줄 (5행부터 내용)
const FIRST_COL = 2;          // 첫 칸 = B열
const N_COLS = 11;            // B ~ L
const PHOTO_COL = FIRST_COL + 5;   // G열: 사진 (v15: F 는 AI 댓글)
const MAXID_KEY = "maxid_v1";      // 지금까지 준 가장 큰 번호 (줄을 지워도 같은 번호를 다시 주지 않게)
const SEEN_KEY = "seen_v1";        // 서버가 기억하는 { 번호: [처음 본 시각, 글 지문, 고친 시각] }

// 주소를 그냥 열면: 서버가 돌고 있는지만 알려 줌
function doGet() {
  return ContentService.createTextOutput(WEB_TITLE + " 서버 작동 중");
}

// 앱이 부르는 곳 (보기만 · 열쇠 없음)
function doPost(e) {
  let out;
  try {
    let body = null;
    try { body = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (x) {}
    const API = {
      getAll: function () { const o = { notices: notices_(), texts: texts_() }; o.now = Date.now(); return o; },   // now 는 기억(캐시)하지 않고 매번 지금 시각
      getImages: function (ids) { return images_(Array.isArray(ids) ? ids : []); }
    };
    const name = body && typeof body.fn === "string" ? body.fn : "";
    const args = body && Array.isArray(body.args) ? body.args : [];
    if (!name || !Object.prototype.hasOwnProperty.call(API, name)) {   // 정해 둔 두 기능만 (toString 같은 이름은 막음)
      out = { ok: false, error: "없는 기능이에요" };
    } else {
      out = { ok: true, data: API[name].apply(null, args) };
    }
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);                 // 자세한 까닭은 [실행 기록]에만 · 밖으로는 짧은 안내만
    out = { ok: false, error: "서버에서 잠깐 문제가 생겼어요" };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// 소식 목록: 여러 사람이 자주 열어도 시트를 매번 읽지 않게 15초 동안 기억 (시트 글자를 고치면 바로 지움)
function notices_() {
  const cache = CacheService.getScriptCache();
  const c = cache.get("notices");
  if (c) return JSON.parse(c);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(NOTICE_SHEET);
  const list = [];
  if (sh) {
    const rows = readRows_(sh);
    let seen = loadSeen_();
    if (rows.some(function (r) { return needsFill_(r, seen); })) {   // 번호를 채우거나 새 소식 · 고친 소식을 기억할 때만 잠금
      const lock = LockService.getDocumentLock();
      if (lock.tryLock(4000)) {                                        // 다른 사람이 쓰는 중이면 오래 기다리지 않고 그냥 보여 줌 (다음 번에 기록)
        try {
          const fresh = readRows_(sh); seen = loadSeen_();
          fillIds_(sh, fresh); remember_(fresh, seen); saveMaxId_(fresh);
          rows.length = 0; Array.prototype.push.apply(rows, fresh);
        } finally { lock.releaseLock(); }
      } else {
        list.length = 0;
        rows.forEach(function (r) { const n = rowToNotice_(r, tz, seen); if (n) list.push(n); });
        return list;                                                   // 이번엔 기억해 두지 않음 (캐시에도 안 넣음)
      }
    }
    rows.forEach(function (r) { const n = rowToNotice_(r, tz, seen); if (n) list.push(n); });
  }
  try { cache.put("notices", JSON.stringify(list), 15); } catch (e) {}   // 너무 크면 못 담음 → 그냥 매번 읽음
  return list;
}
function needsFill_(r, seen) {
  if (String(r.vals[1]).trim() === "") return false;              // 제목 없는 줄은 상관없음
  const id = Number(r.vals[0]);
  if (!(id > 0)) return true;
  const m = seen[id];
  return !m || m[1] !== hashOf_(r);
}
// 소식마다 따로 저장 (s_번호) → 소식이 수백 개 쌓여도 속성 하나 크기 한도(9KB)에 안 걸림
//  · 예전 v13 이 한 덩어리(seen_v1)로 저장한 것도 그대로 읽어서 옮김
const SEEN_PRE = "s_";
function loadSeen_() {
  const all = PropertiesService.getScriptProperties().getProperties(), seen = {};
  try { const old = JSON.parse(all[SEEN_KEY] || "{}"); Object.keys(old).forEach(function (k) { seen[k] = old[k]; }); } catch (e) {}
  Object.keys(all).forEach(function (k) {
    if (k.indexOf(SEEN_PRE) !== 0) return;
    try { seen[k.slice(SEEN_PRE.length)] = JSON.parse(all[k]); } catch (e) {}
  });
  return seen;
}
// 새 소식은 '처음 본 시각', 글이 바뀐 소식은 '고친 시각'을 기억 · 시트에서 지운 번호는 잊음
function remember_(rows, seen) {
  const now = Date.now(), alive = {};
  rows.forEach(function (r) {
    const id = Number(r.vals[0]);
    if (!(id > 0) || String(r.vals[1]).trim() === "") return;
    alive[id] = 1;
    const h = hashOf_(r), tk = titleKey_(r), m = seen[id];
    if (!m || (m[3] != null && m[3] !== tk)) seen[id] = [now, h, now, tk];   // 새 소식 (같은 번호를 다시 썼어도 제목이 다르면 새 소식)
    else {
      if (m[3] == null) m[3] = tk;
      if (m[1] !== h) {
        if (m[1] === hashOf_(r, true)) m[1] = h;                        // v13 지문 → v14 지문으로만 바꿈 (고친 걸로 안 셈)
        else { m[1] = h; m[2] = now; }
      }
    }
  });
  Object.keys(seen).forEach(function (k) { if (!alive[k]) delete seen[k]; });
  const p = PropertiesService.getScriptProperties(), all = p.getProperties(), put = {};
  Object.keys(seen).forEach(function (k) { const j = JSON.stringify(seen[k]); if (all[SEEN_PRE + k] !== j) put[SEEN_PRE + k] = j; });
  if (Object.keys(put).length) p.setProperties(put);
  Object.keys(all).forEach(function (k) { if (k.indexOf(SEEN_PRE) === 0 && !alive[k.slice(SEEN_PRE.length)]) p.deleteProperty(k); });
  if (all[SEEN_KEY] != null) p.deleteProperty(SEEN_KEY);              // 예전 한 덩어리 저장은 옮겼으니 지움
}
// 글 지문: 제목 · 요약 · 내용 · 사진이 바뀌면 달라짐 (사라지는 시간만 바꾸면 '고침'으로 안 셈)
function hashOf_(r, legacy) {
  const v = r.vals, ph = r.photoF || (typeof v[5] === "string" ? v[5] : (v[5] && typeof v[5] === "object" ? (legacy ? "img" : "img:" + cellImgKey_(v[5])) : ""));
  const raw = [v[1], v[2], v[3], ph, v[9], v[10]].map(function (x) { return String(x); }).join("\u0001");
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8)).slice(0, 12);
}

// 셀에 넣은 이미지의 지문 재료: 원본 주소 → 대체 텍스트 (다른 사진으로 바꾸면 보통 달라짐)
//  · 구글이 주는 사진 주소(getContentUrl)는 열 때마다 바뀔 수 있어서 지문에는 안 씀
function cellImgKey_(img) {
  const parts = [];
  try { if (img.getUrl) parts.push(img.getUrl() || ""); } catch (e) {}
  try { if (img.getAltTextTitle) parts.push(img.getAltTextTitle() || ""); } catch (e) {}
  try { if (img.getAltTextDescription) parts.push(img.getAltTextDescription() || ""); } catch (e) {}
  return parts.join("|");
}

// INSTALL 시트: { 이름: 문구 } · 1분 동안 기억 (시트를 고치면 바로 지움) · 탭이 없거나 비면 {} → 앱이 기본 문구를 씀
function texts_() {
  const cache = CacheService.getScriptCache();
  const c = cache.get("texts");
  if (c) return JSON.parse(c);
  const out = {};
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(INSTALL_SHEET);
  if (sh && sh.getLastRow() > HEAD_ROW) {
    sh.getRange(HEAD_ROW + 1, FIRST_COL, sh.getLastRow() - HEAD_ROW, 5).getDisplayValues().forEach(function (r) {
      const k = String(r[0]).trim(), t = String(r[4]).replace(/\r\n?/g, "\n").trim();
      if (/^[a-z][a-z0-9_]*$/.test(k) && t) out[k] = t.slice(0, 500);   // 이름 모양이 맞는 줄만 (▼ 구역 제목 줄은 건너뜀)
    });
  }
  try { cache.put("texts", JSON.stringify(out), 60); } catch (e) {}
  return out;
}

// 시트를 직접 고치면 기억해 둔 목록을 바로 지움 → 고친 소식이 바로 보임
function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === INSTALL_SHEET) { CacheService.getScriptCache().remove("texts"); return; }
  if (!(e && e.range && e.range.getSheet().getName() === NOTICE_SHEET)) return;
  CacheService.getScriptCache().remove("notices");
  const gc = FIRST_COL + 6, c0 = e.range.getColumn(), c1 = c0 + e.range.getNumColumns() - 1;
  if (c0 <= gc && gc <= c1) { try { paintBoxColors_(e.range.getSheet()); } catch (x) {} }   // H열(상자 색)을 고쳤을 때만 칠함
}
// H열(상자 색): 적은 색 코드 글자를 그 색으로 칠해 줌 (배경은 그대로) · 비우거나 틀린 코드는 원래 글자색
//  · 시트를 고칠 때마다 H열 전체를 한 번에 칠함 · 처음 한 번은 아래 paintBoxColors 를 실행하거나 아무 칸이나 고치면 됨
function paintBoxColors() { paintBoxColors_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NOTICE_SHEET)); }
function paintBoxColors_(sh) {
  if (!sh) return;
  const first = HEAD_ROW + 1, last = sh.getLastRow(); if (last < first) return;
  const rng = sh.getRange(first, FIRST_COL + 6, last - first + 1, 1), vals = rng.getValues();
  const fg = [];
  vals.forEach(function (row) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(row[0]).trim());
    if (!m) { fg.push([null]); return; }
    let h = m[1]; if (h.length === 3) h = h.replace(/./g, "$&$&");
    fg.push(["#" + h]);
  });
  rng.setFontColors(fg);
}

// =============================================================
// 내부 헬퍼
// =============================================================
function readRows_(sh) {
  const first = HEAD_ROW + 1, last = sh.getLastRow();
  if (last < first) return [];
  const rng = sh.getRange(first, FIRST_COL, last - first + 1, N_COLS);
  const vals = rng.getValues(), out = [];
  const pf = sh.getRange(first, PHOTO_COL, last - first + 1, 1).getFormulas();   // 사진 칸의 =IMAGE("…") 읽기
  for (let i = 0; i < vals.length; i++) {
    if (vals[i].every(function (v) { return String(v).trim() === ""; })) continue;
    out.push({ row: first + i, vals: vals[i], photoF: pf[i][0], sh: sh });
  }
  return out;
}

// 번호가 빈 줄에 번호를 채움 (제목이 있는 줄만)
function fillIds_(sh, rows) {
  let next = nextId_(rows), changed = false;
  rows.forEach(function (r) {
    if (String(r.vals[1]).trim() === "") return;
    if (!(Number(r.vals[0]) > 0)) { r.vals[0] = next++; changed = true; }
  });
  if (!changed || !rows.length) return;
  const first = rows[0].row, last = rows[rows.length - 1].row;     // B열을 한 번에 씀 (줄마다 따로 쓰면 느림)
  const rng = sh.getRange(first, FIRST_COL, last - first + 1, 1), col = rng.getValues();
  rows.forEach(function (r) { col[r.row - first][0] = r.vals[0]; });
  rng.setValues(col);
}

function nextId_(rows) {
  let max = Number(PropertiesService.getScriptProperties().getProperty(MAXID_KEY)) || 0;   // 예전에 썼던 번호까지 포함
  rows.forEach(function (r) { const n = Number(r.vals[0]); if (n > max) max = n; });
  return max + 1;
}
function saveMaxId_(rows) {
  const p = PropertiesService.getScriptProperties();
  let max = Number(p.getProperty(MAXID_KEY)) || 0;
  rows.forEach(function (r) { const n = Number(r.vals[0]); if (n > max) max = n; });
  p.setProperty(MAXID_KEY, String(max));
}
// 제목 지문 (짧게): 같은 번호인데 제목이 바뀌면 '다른 소식'으로 봄
function titleKey_(r) {
  let h = 5381; const t = String(r.vals[1]).trim();
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// 한 줄 → 소식 (제목이 없거나 · 번호가 아직 없거나 · 시작 전이거나 · 사라질 시간이 지났으면 null)
function rowToNotice_(r, tz, seen) {
  const v = r.vals, title = String(v[1]).trim(), id = Number(v[0]);
  if (!title || !(id > 0)) return null;
  const now = Date.now();
  const start = when_(v[7], false, tz), end = when_(v[8], true, tz);
  if (!start || start.getTime() > now) return null;                   // 시작(I) 이 비었거나 아직 시작 전: 보내지 않음 (내용도 미리 안 새게)
  if (end && end.getTime() <= now) return null;                        // 사라지는 시간이 지남
  const d = start;                                                     // 올라온 시각 = I 시작
  const url = String(v[10]).trim();
  const cm = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v[6]).trim());   // H 상자 색 (#코드)
  return {
    id: id, at: Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm"),
    start: d.getTime(), end: end ? end.getTime() : 0,                  // 남은 시간 계산용 (밀리초)
    title: title, sum: String(v[2]).trim(), body: String(v[3]),
    photo: photoUrl_(r.sh, v[5], r.photoF),
    ai: aiOf_(v[4]),                                                   // F AI 댓글 → 적은 순서대로 댓글 목록
    url: /^https?:\/\//i.test(url) ? url : "",
    btn: String(v[9]).trim(),
    color: cm ? "#" + cm[1].toLowerCase() : "",
    born: seen[id] ? seen[id][0] : 0                                   // 이 소식이 처음 생긴 때 → 앱이 '같은 번호 · 다른 소식'을 알아봄
  };
}

// F AI 댓글 칸 → [{ w: "d"|"g"|"c"|"l", t: 말 }, …] 적은 순서대로 (d 딕스 · g 젬미니 · c 클로둥 · l 라마형) (줄 맨 앞 '젬:' '클:' 로 나눔 · 다음 이름이 나올 때까지 여러 줄 이어짐 · 이름 없이 시작한 줄은 버림)
function aiOf_(x) {
  const out = []; let cur = null;
  String(x == null ? "" : x).replace(/\r/g, "").split("\n").forEach(function (line) {
    const m = /^\s*(딕스|딕|젬미니|젬|클로둥|클|라마형|라)\s*[:：]\s?(.*)$/.exec(line);   // 딕: · 딕스: / 젬: · 젬미니: / 클: · 클로둥: / 라: · 라마형:
    if (m) { cur = { w: { "딕": "d", "젬": "g", "클": "c", "라": "l" }[m[1].charAt(0)], t: m[2] }; out.push(cur); }   // 이름: 이 나올 때마다 댓글 하나 (같은 사람이 두 번 써도 따로)
    else if (cur) cur.t += "\n" + line;                                // 이름 없는 줄 = 바로 위 댓글에 이어짐
  });
  return out.map(function (c) { return { w: c.w, t: c.t.trim() }; }).filter(function (c) { return c.t; });
}

// I · J 칸 → 시각 (없으면 null)
//  · 시트 날짜 칸 그대로 · 또는 글자: "26. 12. 03 / 23시" · "26. 12. 03 / 23시 30분" · "26. 12. 03 / 9시 반" · "2026. 12. 3" · "26.12.03 23:30" · "2026-12-03 23:30"
//  · 날짜 없이 시각만 ("21시 30분" · "오후 3시" · "21:30") → 오늘 그 시각
//  · 시각이 없으면: 시작 = 그날 0시 / 끝 = 그날 23:59:59 (날짜 칸이 0시 정각일 때도 같음)
//  · 날짜 · 시각은 모두 '시트 시간대' 기준 (스크립트 프로젝트 시간대가 달라도 어긋나지 않게)
function at_(tz, y, mo, day, h, mi, s) {                               // 시트 시간대의 y년 mo월(0부터) day일 h:mi:s → Date
  const base = Utilities.parseDate(Utilities.formatString("%04d-%02d-%02d", y, mo + 1, 1), tz, "yyyy-MM-dd").getTime();
  return new Date(base + ((day - 1) * 24 + h) * 3600000 + mi * 60000 + s * 1000);   // 31일 · 24시처럼 넘쳐도 다음 날로 이어짐
}
function when_(v, isEnd, tz) {
  tz = tz || Session.getScriptTimeZone();
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const d = new Date(v.getTime());
    if (isEnd && Utilities.formatDate(d, tz, "HHmmss") === "000000") return new Date(d.getTime() + 86399000);
    return d;
  }
  const t = String(v == null ? "" : v).trim();
  if (!t) return null;
  const m = /(\d{2,4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*(?:일)?\.?(?:\s*(?:\/|,)?\s*(?:(오전|오후)\s*)?(\d{1,2})\s*(?:시|:)\s*(?:(\d{1,2})\s*분?|(반))?)?/.exec(t);
  if (!m) {
    // 날짜 없이 시각만: "21시 30분" · "21:30" · "오후 3시" · "9시 반" → 오늘 그 시각
    const o = /^(?:(오전|오후)\s*)?(\d{1,2})\s*(?:시|:)\s*(?:(\d{1,2})\s*분?|(반))?\s*$/.exec(t);
    if (!o) return null;
    let oh = Number(o[2]); const om = o[3] ? Number(o[3]) : o[4] ? 30 : 0;
    if (o[1] === "오후" && oh < 12) oh += 12;
    if (o[1] === "오전" && oh === 12) oh = 0;
    const td = Utilities.formatDate(new Date(), tz, "yyyy-M-d").split("-").map(Number);   // 시트 시간대의 '오늘'
    return at_(tz, td[0], td[1] - 1, td[2], oh, om, 0);
  }
  let y = Number(m[1]); if (y < 100) y += 2000;
  const mo = Number(m[2]) - 1, day = Number(m[3]);
  if (m[5] == null) return isEnd ? at_(tz, y, mo, day, 23, 59, 59) : at_(tz, y, mo, day, 0, 0, 0);
  let h = Number(m[5]); const mi = m[6] ? Number(m[6]) : m[7] ? 30 : 0;   // "9시 반" = 9시 30분
  if (m[4] === "오후" && h < 12) h += 12;
  if (m[4] === "오전" && h === 12) h = 0;
  return at_(tz, y, mo, day, h, mi, 0);                                 // 24시 = 다음 날 0시
}

// 사진 칸 → 사진 주소 ("" = 사진 없음) — TIMELINE 앱의 webImageUrl_ 와 같은 순서
//  · =IMAGE("주소") · =IMAGE(A1)(주소가 적힌 칸) → 셀에 넣은 이미지(원본 주소 먼저, 없으면 구글 주소) → 칸에 적은 주소
//  · 구글 드라이브 링크는 사진 파일 주소로 바꿈
function photoUrl_(sh, v, formula) {
  let url = "";
  if (formula) {
    const m = /IMAGE\(\s*"([^"]+)"/i.exec(formula);
    if (m) url = m[1];
    else {
      const r = /IMAGE\(\s*(?:('[^']+'|[^'!(),\s]+)!)?\$?([A-Z]{1,3})\$?(\d+)/i.exec(formula);   // =IMAGE(A1) · =IMAGE(다른시트!A1) · =IMAGE('시트 이름'!A1)
      if (r) {
        try {
          const shName = r[1] ? r[1].replace(/^'|'$/g, "").replace(/''/g, "'") : "";
          const src = shName ? sh.getParent().getSheetByName(shName) : sh;
          const t = src ? String(src.getRange(r[2] + r[3]).getDisplayValue()).trim() : "";
          if (/^https?:\/\//i.test(t)) url = t;
        } catch (e) {}
      }
    }
  }
  if (!url && v && typeof v === "object" && typeof v.getContentUrl === "function") {
    try { const u = v.getUrl && v.getUrl(); if (u && /^https?:\/\//i.test(u)) url = u; } catch (e) {}
    if (!url) { try { url = v.getContentUrl() || ""; } catch (e) {} }
  }
  if (!url && typeof v === "string" && /^https?:\/\//i.test(v.trim())) url = v.trim();
  const d = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/.exec(url);
  if (d) url = "https://drive.google.com/thumbnail?id=" + d[1] + "&sz=w1000";
  return /^https?:\/\//i.test(url) ? url : "";
}

// -------------------------------------------------------------
// 사진을 서버에서 받아서 data URL 로 전달 (TIMELINE 앱 getImages 와 같은 방식)
//  · 누구나 부를 수 있는 서버라서: 주소가 아니라 '소식 번호'를 받아 그 소식의 G열 사진만 받아 줌
//    (아무 주소나 대신 받아 주면 내 로그인 정보로 남의 것까지 받아 올 수 있어서)
//  · 1차: 로그인 정보 없이 → 실패한 '구글 사진 주소'만 2차: 내 로그인 정보를 붙여 다시
//    v14: 2차는 자동으로 다른 주소로 넘어가지 않음 (넘어가라고 하면 그 주소도 구글 사진 주소일 때만 직접 따라감)
//         → google.com/url?q=… 같은 '넘겨주는 주소'를 사진 칸에 넣어도 내 로그인 정보가 밖으로 안 새게
//  · 사진 종류는 jpg · png · webp · gif · avif 만 (svg 처럼 안에 코드가 들 수 있는 건 안 받음)
//  · 한 장 3MB 까지 · 한 번에 받는 양은 합쳐서 12MB 까지 (넘치면 다음 부탁 때 받음)
//  · 받은 사진은 6시간 기억 (큰 사진은 여러 조각으로 나눠서 · 900KB 까지)
// -------------------------------------------------------------
const IMG_MAX = 3 * 1024 * 1024, IMG_BUDGET = 12 * 1024 * 1024, IMG_PART = 95000, IMG_CACHE_MAX = 900000;
const IMG_TYPES = { "image/jpeg": "image/jpeg", "image/jpg": "image/jpeg", "image/pjpeg": "image/jpeg", "image/png": "image/png", "image/webp": "image/webp", "image/gif": "image/gif", "image/avif": "image/avif" };
// 로그인 정보를 붙여도 되는 곳: 구글 드라이브 · 구글 사진 저장소만
const TOKEN_HOST_RE = /^https:\/\/(drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com|[a-z0-9-]+\.googleusercontent\.com)(:443)?\//i;

function images_(ids) {
  const cache = CacheService.getScriptCache();
  const out = { data: {}, err: {} }, data = {}, err = {};
  const urlOf = {};
  notices_().forEach(function (n) { if (n.photo) urlOf[n.id] = n.photo; });
  const want = ids.map(Number).filter(function (id) { return urlOf[id]; }).slice(0, 30);
  ids.forEach(function (id) { if (!urlOf[Number(id)]) out.err[String(id).slice(0, 12)] = "사진 없음"; });
  const list = want.map(function (id) { return urlOf[id]; }).filter(function (u, i, a) { return a.indexOf(u) === i; });
  function finish() { want.forEach(function (id) { const u = urlOf[id]; if (data[u]) out.data[id] = data[u]; else out.err[id] = err[u] || "사진 없음"; }); return out; }
  if (!list.length) return finish();

  const need = [];
  list.forEach(function (u) { const h = cacheGet_(cache, u); if (h) data[u] = h; else need.push(u); });
  if (!need.length) return finish();

  const resps = fetchAll_(need.map(function (u) { return { url: u, muteHttpExceptions: true, followRedirects: true }; }));
  need.forEach(function (u, i) {
    if (isImage_(resps[i]) || !TOKEN_HOST_RE.test(u)) return;
    const r2 = fetchWithToken_(u);
    if (isImage_(r2) || !resps[i] || resps[i].__err) resps[i] = r2;
  });

  let used = 0;
  need.forEach(function (u, i) {
    const res = resps[i];
    try {
      if (!res || res.__err) { err[u] = "접속 실패"; return; }
      if (res.getResponseCode() !== 200) { err[u] = "HTTP " + res.getResponseCode(); return; }
      const blob = res.getBlob(), type = IMG_TYPES[String(blob.getContentType() || "").split(";")[0].trim().toLowerCase()];
      if (!type) { err[u] = "이미지 아님"; return; }                       // 정해 둔 사진 종류만 · 이름도 고정된 글자로
      const bytes = blob.getBytes();
      if (bytes.length > IMG_MAX) { err[u] = "3MB 초과"; return; }
      if (used + bytes.length > IMG_BUDGET) { err[u] = "잠시 후"; return; }
      used += bytes.length;
      const d = "data:" + type + ";base64," + Utilities.base64Encode(bytes);
      data[u] = d;
      cachePut_(cache, u, d);
    } catch (e) {
      err[u] = "오류";
    }
  });
  return finish();
}

// 로그인 정보를 붙여서 받기: 넘겨주기(리다이렉트)는 자동으로 안 따라가고, 넘겨받을 곳이 허용된 구글 주소일 때만 직접 (최대 3번)
function fetchWithToken_(url) {
  const token = ScriptApp.getOAuthToken();
  for (let hop = 0; hop < 4; hop++) {
    if (!TOKEN_HOST_RE.test(url)) return null;
    let res;
    try { res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: false, headers: { Authorization: "Bearer " + token } }); }
    catch (e) { return { __err: e.message }; }
    const code = res.getResponseCode();
    if (code < 300 || code >= 400) return res;
    const h = res.getHeaders() || {}, loc = h.Location || h.location;
    if (!loc) return res;
    url = /^https?:\/\//i.test(loc) ? loc : (/^\//.test(loc) ? url.replace(/^(https:\/\/[^\/]+).*$/i, "$1") + loc : "");
    if (!url) return res;
  }
  return null;
}

// 서버 기억: CacheService 는 한 칸에 100KB 까지라서 큰 사진은 조각으로 나눠 담음
function cacheGet_(cache, u) {
  const k = imgKey_(u), head = cache.get(k);
  if (!head) return null;
  if (head.indexOf("parts:") !== 0) return head;
  const n = Number(head.slice(6)), keys = [];
  for (let i = 0; i < n; i++) keys.push(k + "_" + i);
  const got = cache.getAll(keys), parts = [];
  for (let i = 0; i < n; i++) { if (got[keys[i]] == null) return null; parts.push(got[keys[i]]); }
  return parts.join("");
}
function cachePut_(cache, u, d) {
  try {
    const k = imgKey_(u);
    if (d.length < IMG_PART) { cache.put(k, d, 21600); return; }
    if (d.length > IMG_CACHE_MAX) return;
    const obj = {}; let n = 0;
    for (let i = 0; i < d.length; i += IMG_PART) obj[k + "_" + (n++)] = d.slice(i, i + IMG_PART);
    cache.putAll(obj, 21600);
    cache.put(k, "parts:" + n, 21600);
  } catch (e) {}
}

function fetchAll_(reqs) {
  try { return UrlFetchApp.fetchAll(reqs); }
  catch (e) { return reqs.map(function (r) { try { return UrlFetchApp.fetch(r.url, r); } catch (e2) { return { __err: e2.message }; } }); }
}
function isImage_(res) {
  try { return !!res && !res.__err && res.getResponseCode() === 200 && !!IMG_TYPES[String(res.getBlob().getContentType() || "").split(";")[0].trim().toLowerCase()]; }
  catch (e) { return false; }
}
function imgKey_(u) {
  return "img_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, u));
}
