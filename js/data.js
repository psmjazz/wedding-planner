// 데이터 로딩 모듈. 나중에 Notion 연동 시 이 파일만 교체하면 된다.
// 반환 형태: schedule = [{ t, when, who, note }], costs = [{ item, cat, payer, desc, ref, note }]

async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} 로딩 실패 (${res.status})`);
  return res.json();
}

export async function loadSchedule() {
  const rows = await fetchJson("data/schedule.json");
  return rows.map((r) => ({ t: r.t ?? "", when: r.when || "미정", who: r.who || "", note: r.note || "" }));
}

export async function loadCosts() {
  const rows = await fetchJson("data/costs.json");
  return rows.map((r) => ({
    item: r.item ?? "", cat: r.cat || "기타", payer: r.payer || "", desc: r.desc || "", ref: r.ref || "", note: r.note || "",
  }));
}

// 기기 로컬 상태 (결혼 날짜, 완료 체크). 서버에 저장하지 않음.
const KEY_DATE = "wp.weddingDate";
const KEY_DONE = "wp.done";

function safeGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function safeSet(key, val) { try { val == null ? localStorage.removeItem(key) : localStorage.setItem(key, val); } catch {} }

export const localState = {
  getWeddingDate: () => safeGet(KEY_DATE) || "",
  setWeddingDate: (v) => safeSet(KEY_DATE, v || null),
  getDone() { try { return new Set(JSON.parse(safeGet(KEY_DONE) || "[]")); } catch { return new Set(); } },
  setDone: (set) => safeSet(KEY_DONE, JSON.stringify([...set])),
};
