// =============================================================
// 공지사항 — 서버(API) v1
//  · 화면은 GitHub 의 index.html. 여기는 데이터만 주고받음 (doPost)
//  · 이 파일 하나만 Apps Script 에 붙여 넣으면 됨 (다른 파일 필요 없음)
//  · 처음 한 번: 시트 메뉴 "공지사항 → 처음 설정" → NOTICE · KEYS · LOG 시트가 만들어짐
//
//  · NOTICE 시트 (4행 머리글, 5행부터)
//      B 번호 | C 쓴 날 | D 분류 | E 고정(체크) | F 제목 | G 내용 | H 쓴 사람 | I 고친 시각
//      → 시트에서 직접 써도 됨 (번호 · 고친 시각은 비워 두면 앱이 처음 저장할 때 채움)
//  · KEYS 시트 (4행 머리글, 5행부터)
//      B 이름 | C 열쇠 | D 사용(체크) | E 마지막 사용 | F 초대 링크 | G 관리자(체크)
//      → 초대 링크(열쇠)가 있는 사람만 열림. "관리자" 체크된 사람만 공지를 쓰고 · 고치고 · 지움
//      → 체크를 빼면 바로 적용 (끊기 · 관리자 빼기)
//  · LOG 시트: 누가 언제 무엇을 했는지 자동으로 쌓임
//  · 배포: 실행 = 나 / 액세스 = 모든 사용자 (열쇠 검사는 doPost 맨 앞에서)
//  · API: 요청 본문(text/plain JSON) { k: 열쇠, fn: 함수명, args: [인자] }
//         응답 { ok: true, data } / { ok: false, error, auth: 열쇠 문제면 true }
//         부를 수 있는 함수: getAll, saveNotice
// =============================================================
const WEB_TITLE = "공지사항";

// ▼ 앱 껍데기 주소 (GitHub Pages) — 초대 링크를 만들 때 씀. 저장소 주소가 다르면 여기만 바꾸세요
const SHELL_URL = "https://dix0314.github.io/dix/";

const NOTICE_SHEET = "NOTICE";
const KEYS_SHEET = "KEYS";
const LOG_SHEET = "LOG";
const HEAD_ROW = 4;           // 머리글 줄 (5행부터 내용)
const FIRST_COL = 2;          // 첫 칸 = B열
const N_COLS = 8;             // B ~ I
const CATS = ["일반", "중요", "행사", "안내"];   // 분류 (앱 index.html 의 CATS 와 같은 순서)

// 주소를 그냥 열면: 서버가 돌고 있는지만 알려 줌
function doGet() {
  return ContentService.createTextOutput(WEB_TITLE + " 서버 작동 중");
}

// 앱이 부르는 곳
function doPost(e) {
  let out;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const who = keyUser_(String(body.k || ""));
    if (!who) {
      Utilities.sleep(1000);                                   // 틀린 열쇠를 마구 넣어 보는 것을 느리게
      out = { ok: false, error: "초대 링크로 열어 주세요.", auth: true };
    } else {
      const API = {
        getAll: function () { return all_(who); },
        saveNotice: function (req) { return save_(req || {}, who); }
      };
      const fn = API[body.fn];
      if (!fn) throw new Error("없는 기능이에요: " + body.fn);
      out = { ok: true, data: fn.apply(null, body.args || []) };
    }
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// -------------------------------------------------------------
// 전체 공지 + 나(이름 · 관리자 여부)
// -------------------------------------------------------------
function all_(who) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(NOTICE_SHEET);
  const list = [];
  if (sh) {
    const rows = readRows_(sh);
    fillIds_(sh, rows);
    rows.forEach(function (r) { const n = rowToNotice_(r, tz); if (n) list.push(n); });
  }
  return { notices: list, me: { name: who.name, admin: who.admin } };
}

// -------------------------------------------------------------
// 공지 쓰기 / 고치기 / 지우기 (관리자만)
// req = { mode: "add"|"edit"|"delete", id, ver(고친 시각), title, body, cat(0~3), pin(true/false) }
//  · edit · delete: 그 사이 다른 사람이 고쳤으면(ver 가 다르면) 막음
// -------------------------------------------------------------
function save_(req, who) {
  if (!who.admin) throw new Error("관리자만 공지를 쓸 수 있어요.");
  const lock = LockService.getDocumentLock();
  lock.waitLock(15000);
  let title = "";
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = ss.getSpreadsheetTimeZone();
    const sh = ss.getSheetByName(NOTICE_SHEET);
    if (!sh) throw new Error("NOTICE 시트가 없어요. 시트 메뉴에서 '처음 설정'을 눌러 주세요.");
    const rows = readRows_(sh);
    fillIds_(sh, rows);

    let row = 0, cur = null;
    if (req.mode !== "add") {
      rows.forEach(function (r) { if (String(r.vals[0]) === String(req.id)) row = r.row; });
      if (!row) throw new Error("이미 지워진 공지예요. 새로고침해 주세요.");
      const r = rows.filter(function (x) { return x.row === row; })[0];
      cur = rowToNotice_(r, tz);
      if (cur && req.ver && cur.ver !== req.ver) throw new Error("그 사이 공지가 바뀌었어요. 새로고침 후 다시 해 주세요.");
    }

    if (req.mode === "delete") {
      sh.deleteRow(row);
      title = cur ? cur.title : "";
    } else if (req.mode === "add" || req.mode === "edit") {
      title = String(req.title || "").trim();
      const body = String(req.body || "").replace(/\r\n?/g, "\n").trim();
      if (!title) throw new Error("제목을 입력해 주세요.");
      if (title.length > 80) throw new Error("제목은 80자까지 쓸 수 있어요.");
      if (body.length > 5000) throw new Error("내용은 5000자까지 쓸 수 있어요.");
      const cat = CATS[Number(req.cat)] || CATS[0];
      const now = new Date();
      if (req.mode === "add") {
        const id = nextId_(rows);
        row = Math.max(sh.getLastRow() + 1, HEAD_ROW + 1);
        const rng = sh.getRange(row, FIRST_COL, 1, N_COLS);
        rng.setValues([[id, now, cat, !!req.pin, safe_(title), safe_(body), safe_(who.name), now]]);
        sh.getRange(row, FIRST_COL + 3).insertCheckboxes().setValue(!!req.pin);
      } else {
        sh.getRange(row, FIRST_COL + 2, 1, 4).setValues([[cat, !!req.pin, safe_(title), safe_(body)]]);
        sh.getRange(row, FIRST_COL + 7).setValue(now);
      }
      sh.getRange(HEAD_ROW + 1, FIRST_COL + 1, Math.max(1, sh.getLastRow() - HEAD_ROW), 1).setNumberFormat("yyyy-MM-dd HH:mm");
      sh.getRange(HEAD_ROW + 1, FIRST_COL + 7, Math.max(1, sh.getLastRow() - HEAD_ROW), 1).setNumberFormat("yyyy-MM-dd HH:mm:ss");
    } else {
      throw new Error("없는 기능이에요: " + req.mode);
    }
    log_(ss, who.name, req.mode, title);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return all_(who);
}

// =============================================================
// 초대 링크 (열쇠)
// =============================================================

// 열쇠 → { name, admin } (사용 중인 열쇠만). KEYS 시트는 10분 동안 기억해 둠
function keyUser_(k) {
  if (!/^[A-Za-z0-9_-]{16,}$/.test(k)) return null;
  const cache = CacheService.getScriptCache();
  let map = null;
  const c = cache.get("keys");
  if (c) map = JSON.parse(c);
  else {
    map = {};
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(KEYS_SHEET);
    const first = HEAD_ROW + 1;
    if (sh && sh.getLastRow() >= first) {
      sh.getRange(first, FIRST_COL, sh.getLastRow() - first + 1, 6).getValues().forEach(function (r, i) {   // 이름 · 열쇠 · 사용 · 마지막 · 링크 · 관리자
        const key = String(r[1]).trim();
        if (key && r[2] === true) map[key] = { name: String(r[0]).trim() || "이름 없음", admin: r[5] === true, row: first + i };
      });
    }
    try { cache.put("keys", JSON.stringify(map), 600); } catch (e) {}
  }
  const hit = map[k];
  if (!hit) return null;
  if (!cache.get("used_" + k)) {                                // 마지막 사용: 한 시간에 한 번만 적음
    try { cache.put("used_" + k, "1", 3600); } catch (e) {}
    try { SpreadsheetApp.getActiveSpreadsheet().getSheetByName(KEYS_SHEET).getRange(hit.row, FIRST_COL + 3).setValue(new Date()); } catch (e) {}
  }
  return hit;
}

// KEYS 시트를 고치면(체크 빼기 등) 기억해 둔 열쇠 목록을 바로 지움
function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === KEYS_SHEET) CacheService.getScriptCache().remove("keys");
}

// 시트 메뉴
function onOpen() {
  SpreadsheetApp.getUi().createMenu(WEB_TITLE)
    .addItem("처음 설정 (시트 만들기)", "setup")
    .addItem("새 초대 링크 만들기", "newInvite")
    .addItem("새 관리자 링크 만들기", "newAdminInvite")
    .addToUi();
}

// 처음 설정: NOTICE · KEYS 시트가 없으면 만들고 머리글을 넣음 + 예시 공지 하나
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(NOTICE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NOTICE_SHEET);
    sh.getRange(HEAD_ROW, FIRST_COL, 1, N_COLS).setValues([["번호", "쓴 날", "분류", "고정", "제목", "내용", "쓴 사람", "고친 시각"]]).setFontWeight("bold");
    sh.setFrozenRows(HEAD_ROW);
    sh.setColumnWidth(FIRST_COL + 4, 260); sh.setColumnWidth(FIRST_COL + 5, 420);
    const now = new Date();
    sh.getRange(HEAD_ROW + 1, FIRST_COL, 1, N_COLS).setValues([[1, now, "안내", true, "공지사항을 시작합니다", "앞으로 중요한 소식은 여기에 올릴게요.\n홈 화면에 앱으로 추가해 두면 편해요.", "관리자", now]]);
    sh.getRange(HEAD_ROW + 1, FIRST_COL + 3).insertCheckboxes().setValue(true);
    sh.getRange(HEAD_ROW + 1, FIRST_COL + 1).setNumberFormat("yyyy-MM-dd HH:mm");
    sh.getRange(HEAD_ROW + 1, FIRST_COL + 7).setNumberFormat("yyyy-MM-dd HH:mm:ss");
  }
  keysSheet_();
  SpreadsheetApp.getUi().alert("준비됐어요. 이제 '새 관리자 링크 만들기'로 내 링크부터 만들어 주세요.");
}

function newInvite() { invite_(false); }
function newAdminInvite() { invite_(true); }

// 새 초대 링크: 이름을 물어보고 → 긴 무작위 열쇠를 KEYS 시트에 추가 → 링크를 보여 줌
function invite_(admin) {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt(admin ? "새 관리자 링크" : "새 초대 링크", "누구에게 줄 링크인가요? (예: 큰누나네)", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const name = res.getResponseText().trim() || "이름 없음";
  const sh = keysSheet_();
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 40);
  const first = HEAD_ROW + 1, last = Math.max(sh.getLastRow(), first - 1);
  let row = last + 1;
  if (last >= first) {
    const ks = sh.getRange(first, FIRST_COL + 1, last - first + 1, 1).getValues();
    for (let i = 0; i < ks.length; i++) if (String(ks[i][0]).trim() === "") { row = first + i; break; }
  }
  const link = SHELL_URL + "#k=" + key;
  sh.getRange(row, FIRST_COL, 1, 6).setValues([[name, key, true, "", link, admin]]);
  sh.getRange(row, FIRST_COL + 2).insertCheckboxes().setValue(true);
  sh.getRange(row, FIRST_COL + 5).insertCheckboxes().setValue(admin);
  sh.getRange(row, FIRST_COL + 3).setNumberFormat("yyyy-MM-dd HH:mm");
  CacheService.getScriptCache().remove("keys");
  ui.alert((admin ? "관리자 링크 (" : "초대 링크 (") + name + ")", link + "\n\nKEYS 시트 F열에서도 복사할 수 있어요.\n끊으려면 D열 체크를 빼면 돼요 (바로 막힘).", ui.ButtonSet.OK);
}

function keysSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(KEYS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(KEYS_SHEET);
    sh.getRange(HEAD_ROW, FIRST_COL, 1, 6).setValues([["이름", "열쇠", "사용", "마지막 사용", "초대 링크", "관리자"]]).setFontWeight("bold");
    sh.setFrozenRows(HEAD_ROW);
    sh.setColumnWidth(FIRST_COL + 1, 280); sh.setColumnWidth(FIRST_COL + 4, 460);
  }
  return sh;
}

// =============================================================
// 내부 헬퍼
// =============================================================
function readRows_(sh) {
  const first = HEAD_ROW + 1, last = sh.getLastRow();
  if (last < first) return [];
  const rng = sh.getRange(first, FIRST_COL, last - first + 1, N_COLS);
  const vals = rng.getValues(), out = [];
  for (let i = 0; i < vals.length; i++) {
    if (vals[i].every(function (v) { return String(v).trim() === ""; })) continue;
    out.push({ row: first + i, vals: vals[i] });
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
  const cat = Math.max(0, CATS.indexOf(String(v[2]).trim()));
  return {
    id: Number(v[0]), at: Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm"), cat: cat, pin: v[3] === true,
    title: title, body: String(v[5]), by: String(v[6]).trim(),
    ver: Utilities.formatDate(u, tz, "yyyy-MM-dd'T'HH:mm:ss"),
    edited: u.getTime() - d.getTime() > 60000
  };
}

// 저장 기록: 시간 | 누구 | 무엇을 | 제목
function log_(ss, who, mode, title) {
  let sh = ss.getSheetByName(LOG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(LOG_SHEET);
    sh.appendRow(["시간", "누구", "무엇을", "제목"]);
    sh.setFrozenRows(1);
  }
  sh.appendRow([new Date(), safe_(who), { add: "쓰기", edit: "고치기", "delete": "지우기" }[mode] || mode, safe_(title)]);
}

// = + - @ 로 시작하면 시트가 수식으로 읽지 않게 앞에 ' 를 붙임
function safe_(v) {
  const s = v == null ? "" : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
