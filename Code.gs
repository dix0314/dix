// =============================================================
// 딕스 Dix — 서버(API) v6  (보기 전용: 공지는 구글 시트 NOTICE 에서 직접 씀 · J열 사진은 서버가 받아서 전달)
//  · 화면은 GitHub 의 index.html. 여기는 공지 목록만 보내 줌 (doPost)
//  · 이 파일 하나만 Apps Script 에 붙여 넣으면 됨 (다른 파일 필요 없음)
//  · 처음 배포할 때 '외부 서비스에 연결' 권한을 허용해 주세요 (사진을 서버가 받아 오는 데 필요)
//
//  · NOTICE 시트 (4행 머리글, 5행부터) — 여기에 공지를 직접 씀
//      B 번호 | C 쓴 날 | D 분류 | E 고정(체크) | F 제목 | G 내용 | H 쓴 사람 | I 고친 시각 | J 사진
//      → 꼭 쓸 것: F 제목 (제목이 없는 줄은 앱에 안 나옴)
//      → D 분류: 이제 앱에서 안 씀 (비워 둬도 됨)
//      → E 고정: 체크하면 앱 맨 위 '고정 공지'에 늘 보임
//      → B 번호 · C 쓴 날 · I 고친 시각: 비워 두면 앱이 처음 불러올 때 자동으로 채움
//         (번호는 앱이 '읽음'을 기억하는 기준이라 한 번 채워지면 바꾸지 마세요)
//      → J 사진: 셀을 고르고 [삽입 → 이미지 → 셀에 이미지 삽입] (가장 간단)
//               또는 =IMAGE("사진 주소") · =IMAGE(A1) 처럼 주소가 적힌 칸 · 사진 주소 · 구글 드라이브 링크
//               → 사진은 서버가 직접 받아서 앱에 전달 (TIMELINE 앱과 같은 방식) → 공유 설정 없이도 보임
//               → 한 번 받은 사진은 서버 6시간 · 휴대폰에도 저장해 두고 씀
//      → 내용 안의 링크(https://…)는 앱에서 눌러짐 · 줄바꿈(Ctrl+Enter)도 그대로 보임
//      → 지우려면 그 줄을 통째로 삭제
//  · 시트를 고치면 앱에 자동으로 반영: 앱이 20초마다 (그리고 다시 열 때) 새로 불러옴
//      → 서버는 같은 목록을 15초만 기억 · 글자를 고치면(onEdit) 기억을 바로 지움 → 늦어도 30초 안에 보임
//  · 배포: 실행 = 나 / 액세스 = 모든 사용자
//  · API: 요청 본문(text/plain JSON) { fn, args }
//      getAll            → { notices: [...] }
//      getImages([공지 번호]) → { data: { 번호: "data:image/…" }, err: { 번호: "까닭" } }  (그 공지 J열 사진만)
// =============================================================
const WEB_TITLE = "딕스 Dix";

const NOTICE_SHEET = "NOTICE";
const HEAD_ROW = 4;           // 머리글 줄 (5행부터 내용)
const FIRST_COL = 2;          // 첫 칸 = B열
const N_COLS = 9;             // B ~ J
const PHOTO_COL = FIRST_COL + 8;   // J열: 사진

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

// 공지 목록: 여러 사람이 자주 열어도 시트를 매번 읽지 않게 15초 동안 기억 (시트 글자를 고치면 바로 지움)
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
    if (rows.some(needsFill_)) {                               // 번호 · 날짜를 채워야 할 때만 잠그고 채움 (여러 사람이 동시에 열어도 번호가 겹치지 않게)
      const lock = LockService.getDocumentLock();
      lock.waitLock(15000);
      try { const fresh = readRows_(sh); fillIds_(sh, fresh); rows.length = 0; Array.prototype.push.apply(rows, fresh); }
      finally { lock.releaseLock(); }
    }
    rows.forEach(function (r) { const n = rowToNotice_(r, tz); if (n) list.push(n); });
  }
  try { cache.put("notices", JSON.stringify(list), 15); } catch (e) {}   // 너무 크면 못 담음 → 그냥 매번 읽음
  return list;
}
function needsFill_(r) {
  return String(r.vals[4]).trim() !== "" && (!(Number(r.vals[0]) > 0) || !(r.vals[1] instanceof Date) || !(r.vals[7] instanceof Date));
}

// 시트를 직접 고치면 기억해 둔 목록을 바로 지움 → 고친 공지가 바로 보임
function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === NOTICE_SHEET) CacheService.getScriptCache().remove("notices");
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

// 시트에서 직접 쓴 공지(번호 · 고친 시각이 빈 줄)에 번호 · 시각을 채움
function fillIds_(sh, rows) {
  let next = nextId_(rows);
  rows.forEach(function (r) {
    if (String(r.vals[4]).trim() === "") return;               // 제목 없는 줄은 건너뜀
    if (!(Number(r.vals[0]) > 0)) { r.vals[0] = next++; sh.getRange(r.row, FIRST_COL).setValue(r.vals[0]); }
    if (!(r.vals[1] instanceof Date)) { r.vals[1] = new Date(); sh.getRange(r.row, FIRST_COL + 1).setValue(r.vals[1]).setNumberFormat("yyyy-MM-dd HH:mm"); }
    if (!(r.vals[7] instanceof Date)) { r.vals[7] = r.vals[1]; sh.getRange(r.row, FIRST_COL + 7).setValue(r.vals[7]).setNumberFormat("yyyy-MM-dd HH:mm:ss"); }
  });
}

function nextId_(rows) {
  let max = 0;
  rows.forEach(function (r) { const n = Number(r.vals[0]); if (n > max) max = n; });
  return max + 1;
}

// 한 줄 → 공지 (제목이 없으면 null)
function rowToNotice_(r, tz) {
  const v = r.vals, title = String(v[4]).trim();
  if (!title) return null;
  const d = v[1] instanceof Date ? v[1] : new Date();
  const u = v[7] instanceof Date ? v[7] : d;
  return {
    id: Number(v[0]), at: Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm"), pin: v[3] === true,
    title: title, body: String(v[5]), by: String(v[6]).trim(),
    ver: Utilities.formatDate(u, tz, "yyyy-MM-dd'T'HH:mm:ss"),
    edited: u.getTime() - d.getTime() > 60000,
    photo: photoUrl_(r.sh, v[8], r.photoF)
  };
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
//  · 누구나 부를 수 있는 서버라서: 주소가 아니라 '공지 번호'를 받아 그 공지의 J열 사진만 받아 줌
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

