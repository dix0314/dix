// =============================================================
// 딕스Dix — 서버(API) v13  (B 번호 · C 제목 · D 요약 · E 내용 · F 사진 · G 상자 색 · H 시작 · I 사라지는 시간 · J 버튼 글자 · K 버튼 링크)
//  · 화면은 GitHub 의 index.html. 여기는 '딕스의 소식' 목록만 보내 줌 (doPost)
//  · 이 파일 하나만 Apps Script 에 붙여 넣으면 됨 (다른 파일 필요 없음)
//  · 처음 배포할 때 '외부 서비스에 연결' 권한을 허용해 주세요 (사진을 서버가 받아 오는 데 필요)
//
//  · NOTICE 시트 (4행 머리글, 5행부터 한 줄에 소식 하나)
//      B 번호 | C 제목 | D 요약 | E 내용 | F 사진 | G 상자 색 | H 시작 | I 사라지는 시간 | J 버튼 글자 | K 버튼 링크
//      → 꼭 쓸 것: C 제목 (제목이 없는 줄은 앱에 안 나옴)
//      → D 요약: 메인 화면 티켓에 보이는 짧은 글 (두 줄까지) · 비우면 티켓엔 제목만
//      → E 내용: 티켓을 눌렀을 때 보이는 전체 글 · 비우면 요약을 대신 보여 줌
//      → F 사진: 셀을 고르고 [삽입 → 이미지 → 셀에 이미지 삽입] (가장 간단)
//               또는 =IMAGE("사진 주소") · =IMAGE(A1) · 사진 주소 · 구글 드라이브 링크
//      → G 상자 색: #ff6fa8 처럼 색 코드 (# 은 빼도 됨 · #f6a 처럼 3자리도 됨) · 비우면 지금처럼 사진 색을 따라감
//               적으면 그 칸 배경이 그 색으로 칠해짐 (시트를 고칠 때마다 자동)
//      → H 시작: 이 시각부터 앱에 보임 (그 전엔 숨김) · 비우면 바로 보임
//      → I 사라지는 시간: 이 시각이 지나면 앱에서 사라짐 · 비우면 계속 보임(∞)
//      → H · I 쓰는 법: 26. 12. 03 / 23시   (= 2026년 12월 3일 23시)
//               26. 12. 03 / 23시 30분 · 2026. 12. 3 · 26.12.03 23:30 도 됨 · 시트 날짜 칸도 됨
//               시각을 빼면: 시작은 그날 0시, 사라지는 시간은 그날 밤 23:59:59
//      → J 버튼 글자 · K 버튼 링크: 소식을 열면 아래에 링크 버튼이 생김 (K 가 있어야 보임 · J 를 비우면 '바로 가기')
//      → B 번호: 비워 두면 서버가 채움 (지금까지 쓴 가장 큰 번호 + 1 · 지운 번호는 다시 안 씀). 앱 순서 = 번호가 큰 것이 위
//               같은 번호를 직접 다시 적어도 제목이 다르면 새 소식으로 봄 (읽음 · 즐겨찾기 · 표정 · T.T 가 새로 시작)
//               (번호는 '읽음' · '즐겨찾기'를 기억하는 기준이기도 해서, 바꾸면 그 소식은 처음 상태가 됨)
//      → 올라온 시각 = H 시작 (비우면 서버가 이 소식을 처음 본 때)
//      → 내용 안의 링크(https://…)는 앱에서 눌러짐 · 줄바꿈(Ctrl+Enter)도 그대로 보임
//      → 지우려면 그 줄을 통째로 삭제
//  · 시트를 고치면 앱에 자동으로 반영: 앱이 20초마다 새로 불러옴 → 늦어도 30초 안에 보임
//  · 배포: 실행 = 나 / 액세스 = 모든 사용자  (코드를 바꾸면 [배포 관리 → 수정 → 새 버전])
//  · API: 요청 본문(text/plain JSON) { fn, args }
//      getAll                 → { notices: [...] }
//      getImages([번호])       → { data: { 번호: "data:image/…" }, err: { 번호: "까닭" } }
// =============================================================
const WEB_TITLE = "딕스Dix";

const NOTICE_SHEET = "NOTICE";
const HEAD_ROW = 4;           // 머리글 줄 (5행부터 내용)
const FIRST_COL = 2;          // 첫 칸 = B열
const N_COLS = 10;            // B ~ K
const PHOTO_COL = FIRST_COL + 4;   // F열: 사진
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
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const API = {
      getAll: function () { return { notices: notices_() }; },
      getImages: function (ids) { return images_(ids); }
    };
    const fn = API[body.fn];
    if (!fn) throw new Error("없는 기능이에요: " + body.fn);
    out = { ok: true, data: fn.apply(null, body.args || []) };
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err) };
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
      lock.waitLock(15000);
      try {
        const fresh = readRows_(sh); seen = loadSeen_();
        fillIds_(sh, fresh); remember_(fresh, seen); saveMaxId_(fresh);
        rows.length = 0; Array.prototype.push.apply(rows, fresh);
      } finally { lock.releaseLock(); }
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
function loadSeen_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(SEEN_KEY) || "{}"); } catch (e) { return {}; }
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
    else { if (m[3] == null) m[3] = tk; if (m[1] !== h) { m[1] = h; m[2] = now; } }
  });
  Object.keys(seen).forEach(function (k) { if (!alive[k]) delete seen[k]; });
  PropertiesService.getScriptProperties().setProperty(SEEN_KEY, JSON.stringify(seen));
}
// 글 지문: 제목 · 요약 · 내용 · 사진이 바뀌면 달라짐 (사라지는 시간만 바꾸면 '고침'으로 안 셈)
function hashOf_(r) {
  const v = r.vals, ph = r.photoF || (typeof v[4] === "string" ? v[4] : (v[4] && typeof v[4] === "object" ? "img" : ""));
  const raw = [v[1], v[2], v[3], ph, v[8], v[9]].map(function (x) { return String(x); }).join("\u0001");
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8)).slice(0, 12);
}

// 시트를 직접 고치면 기억해 둔 목록을 바로 지움 → 고친 소식이 바로 보임
function onEdit(e) {
  if (!(e && e.range && e.range.getSheet().getName() === NOTICE_SHEET)) return;
  CacheService.getScriptCache().remove("notices");
  try { paintBoxColors_(e.range.getSheet()); } catch (x) {}
}
// G열(상자 색): 적은 색 코드로 칸 배경을 칠해 줌 (글자는 잘 보이게 흰색/짙은색) · 비우거나 틀린 코드는 원래대로
//  · 시트를 고칠 때마다 G열 전체를 한 번에 칠함 · 처음 한 번은 아래 paintBoxColors 를 실행하거나 아무 칸이나 고치면 됨
function paintBoxColors() { paintBoxColors_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NOTICE_SHEET)); }
function paintBoxColors_(sh) {
  if (!sh) return;
  const first = HEAD_ROW + 1, last = sh.getLastRow(); if (last < first) return;
  const rng = sh.getRange(first, FIRST_COL + 5, last - first + 1, 1), vals = rng.getValues();
  const bg = [], fg = [];
  vals.forEach(function (row) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(row[0]).trim());
    if (!m) { bg.push([null]); fg.push([null]); return; }
    let h = m[1]; if (h.length === 3) h = h.replace(/./g, "$&$&");
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    bg.push(["#" + h]); fg.push([(r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#3a0f33" : "#ffffff"]);
  });
  rng.setBackgrounds(bg); rng.setFontColors(fg);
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
  let next = nextId_(rows);
  rows.forEach(function (r) {
    if (String(r.vals[1]).trim() === "") return;
    if (!(Number(r.vals[0]) > 0)) { r.vals[0] = next++; sh.getRange(r.row, FIRST_COL).setValue(r.vals[0]); }
  });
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
  const m = seen[id] || [now, "", now];
  const start = when_(v[6], false), end = when_(v[7], true);
  if (start && start.getTime() > now) return null;                     // 아직 시작 전: 보내지 않음 (내용도 미리 안 새게)
  if (end && end.getTime() <= now) return null;                        // 사라지는 시간이 지남
  const d = start || new Date(m[0]), u = new Date(Math.max(m[2], d.getTime()));
  const url = String(v[9]).trim();
  const cm = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v[5]).trim());   // G 상자 색 (#코드)
  return {
    id: id, at: Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm"),
    start: d.getTime(), end: end ? end.getTime() : 0,                  // 남은 시간 계산용 (밀리초)
    title: title, sum: String(v[2]).trim(), body: String(v[3]),
    ver: Utilities.formatDate(u, tz, "yyyy-MM-dd'T'HH:mm:ss"),
    edited: u.getTime() - d.getTime() > 60000,
    photo: photoUrl_(r.sh, v[4], r.photoF),
    url: /^https?:\/\//i.test(url) ? url : "",
    btn: String(v[8]).trim(),
    color: cm ? "#" + cm[1].toLowerCase() : "",
    born: seen[id] ? seen[id][0] : 0                                   // 이 소식이 처음 생긴 때 → 앱이 '같은 번호 · 다른 소식'을 알아봄
  };
}

// G · H 칸 → 시각 (없으면 null)
//  · 시트 날짜 칸 그대로 · 또는 글자: "26. 12. 03 / 23시" · "26. 12. 03 / 23시 30분" · "26. 12. 03 / 9시 반" · "2026. 12. 3" · "26.12.03 23:30" · "2026-12-03 23:30"
//  · 날짜 없이 시각만 ("21시 30분" · "오후 3시" · "21:30") → 오늘 그 시각
//  · 시각이 없으면: 시작 = 그날 0시 / 끝 = 그날 23:59:59 (날짜 칸이 0시 정각일 때도 같음)
function when_(v, isEnd) {
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const d = new Date(v.getTime());
    if (isEnd && d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) return new Date(d.getTime() + 86399000);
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
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate(), oh, om, 0);
  }
  let y = Number(m[1]); if (y < 100) y += 2000;
  const mo = Number(m[2]) - 1, day = Number(m[3]);
  if (m[5] == null) return isEnd ? new Date(y, mo, day, 23, 59, 59) : new Date(y, mo, day, 0, 0, 0);
  let h = Number(m[5]); const mi = m[6] ? Number(m[6]) : m[7] ? 30 : 0;   // "9시 반" = 9시 30분
  if (m[4] === "오후" && h < 12) h += 12;
  if (m[4] === "오전" && h === 12) h = 0;
  return new Date(y, mo, day, h, mi, 0);                                // 24시 = 다음 날 0시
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
      const r = /IMAGE\(\s*(?:'?[^'!]+'?!)?\$?([A-Z]{1,3})\$?(\d+)/i.exec(formula);
      if (r) { try { const t = String(sh.getRange(r[1] + r[2]).getDisplayValue()).trim(); if (/^https?:\/\//i.test(t)) url = t; } catch (e) {} }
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
//  · 누구나 부를 수 있는 서버라서: 주소가 아니라 '소식 번호'를 받아 그 소식의 F열 사진만 받아 줌
//    (아무 주소나 대신 받아 주면 내 로그인 정보로 남의 것까지 받아 올 수 있어서)
//  · 1차: 로그인 정보 없이 → 실패한 구글 주소만 2차: 내 로그인 정보를 붙여 다시 (다른 사이트에는 절대 안 보냄)
//  · 받은 사진은 6시간 기억 (100KB 미만만 · 서버 기억 공간 한도)
// -------------------------------------------------------------
function images_(ids) {
  const cache = CacheService.getScriptCache();
  const out = { data: {}, err: {} }, data = {}, err = {};
  const urlOf = {};
  notices_().forEach(function (n) { if (n.photo) urlOf[n.id] = n.photo; });
  const want = (ids || []).map(Number).filter(function (id) { return urlOf[id]; }).slice(0, 30);
  (ids || []).forEach(function (id) { if (!urlOf[Number(id)]) out.err[id] = "사진 없음"; });
  const list = want.map(function (id) { return urlOf[id]; }).filter(function (u, i, a) { return a.indexOf(u) === i; });
  function finish() { want.forEach(function (id) { const u = urlOf[id]; if (data[u]) out.data[id] = data[u]; else out.err[id] = err[u] || "사진 없음"; }); return out; }
  if (!list.length) return finish();

  const hits = cache.getAll(list.map(imgKey_));
  const need = [];
  list.forEach(function (u) { const h = hits[imgKey_(u)]; if (h) data[u] = h; else need.push(u); });
  if (!need.length) return finish();

  const resps = fetchAll_(need.map(function (u) { return { url: u, muteHttpExceptions: true, followRedirects: true }; }));
  const retry = [];
  need.forEach(function (u, i) { if (!isImage_(resps[i]) && GOOGLE_HOST_RE.test(u)) retry.push(i); });
  if (retry.length) {
    const token = ScriptApp.getOAuthToken();
    const r2 = fetchAll_(retry.map(function (i) {
      return { url: need[i], muteHttpExceptions: true, followRedirects: true, headers: { Authorization: "Bearer " + token } };
    }));
    retry.forEach(function (i, k) { if (isImage_(r2[k]) || !resps[i] || resps[i].__err) resps[i] = r2[k]; });
  }

  need.forEach(function (u, i) {
    const res = resps[i];
    try {
      if (!res || res.__err) { err[u] = "접속 실패"; return; }
      const blob = res.getBlob(), type = blob.getContentType() || "";
      if (res.getResponseCode() !== 200) { err[u] = "HTTP " + res.getResponseCode(); return; }
      if (!/^image\//i.test(type)) { err[u] = "이미지 아님"; return; }
      const bytes = blob.getBytes();
      if (bytes.length > 5 * 1024 * 1024) { err[u] = "5MB 초과"; return; }
      const d = "data:" + type + ";base64," + Utilities.base64Encode(bytes);
      data[u] = d;
      if (d.length < 100000) cache.put(imgKey_(u), d, 21600);
    } catch (e) {
      err[u] = "오류 " + e.message;
    }
  });
  return finish();
}

const GOOGLE_HOST_RE = /^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|google\.com|ggpht\.com)(:\d+)?\//i;

function fetchAll_(reqs) {
  try { return UrlFetchApp.fetchAll(reqs); }
  catch (e) { return reqs.map(function (r) { try { return UrlFetchApp.fetch(r.url, r); } catch (e2) { return { __err: e2.message }; } }); }
}
function isImage_(res) {
  try { return !!res && res.getResponseCode() === 200 && /^image\//i.test(res.getBlob().getContentType() || ""); }
  catch (e) { return false; }
}
function imgKey_(u) {
  return "img_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, u));
}

