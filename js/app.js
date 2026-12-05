import { loadSchedule, loadCosts, localState } from "./data.js";

const WHEN_ORDER = ["D-360","D-330","D-300","D-240","D-220","D-200","D-180","D-160","D-150","D-120","D-90","D-80",
  "D-60","D-50","D-40","D-30","D-20","D-10","D-7","D-3","D-1","당일","결혼 후","미정"];
const WHO_ORDER = ["신랑","신부","신랑신부 함께","양가","신랑 부모님","신부 부모님"];
const PAYER_ORDER = ["신랑측","신부측","공동"];
const CAT_ORDER = ["상견례","예식장","스드메·촬영","예물","예단·함","한복·예복","폐백·이바지","청첩장·답례품",
  "본식 이벤트","웨딩카·교통","스킨케어","신혼집·혼수","신혼여행","기타"];

const $ = (s) => document.querySelector(s);
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const orderIdx = (order, v) => { const i = order.indexOf(v); return i < 0 ? order.length : i; };
function groupBy(rows, key, order) {
  const m = new Map();
  for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m.entries()].sort((a, b) => orderIdx(order, a[0]) - orderIdx(order, b[0]) || a[0].localeCompare(b[0], "ko"));
}
function whoClass(who) {
  if (who === "신랑" || who === "신랑측" || who === "신랑 부모님") return "b-groom";
  if (who === "신부" || who === "신부측" || who === "신부 부모님") return "b-bride";
  if (who === "신랑신부 함께" || who === "공동") return "b-both";
  if (who === "양가") return "b-family";
  return "";
}

// ---- 날짜 계산 ----
const DAY = 86400000;
function parseYmd(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; }
function today() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
const diffDays = (a, b) => Math.round((a - b) / DAY);
function whenDate(when, wedding) {
  if (!wedding) return null;
  if (when === "당일") return wedding;
  const m = /^D-(\d+)$/.exec(when);
  return m ? new Date(wedding.getTime() - +m[1] * DAY) : null;
}
const WD = ["일","월","화","수","목","금","토"];
const fmt = (d) => `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} (${WD[d.getDay()]})`;
function ddayLabel(n) { return n === 0 ? "D-Day" : n > 0 ? `D-${n}` : `D+${-n}`; }
const left = (n) => (n === 0 ? "오늘" : `${n}일 남음`);
function flagFor(n) {
  if (n < 0) return { icon: "⛔", text: "지난 시기", cls: "past" };
  if (n <= 7) return { icon: "🚨", text: left(n), cls: "urgent" };
  if (n <= 30) return { icon: "⚠️", text: left(n), cls: "soon" };
  return { icon: "", text: left(n), cls: "" };
}

// ---- 상태 ----
const state = { schedule: [], costs: [], who: "전체", payer: "전체", done: localState.getDone(), wedding: localState.getWeddingDate() };
const itemKey = (r) => `${r.when}|${r.t}`;

function renderChips(container, values, counts, current, onPick) {
  container.replaceChildren();
  for (const v of ["전체", ...values]) {
    const b = el("button", "chip", v);
    b.type = "button";
    b.setAttribute("aria-pressed", String(v === current));
    b.append(el("span", "n", String(counts(v))));
    b.addEventListener("click", () => onPick(v));
    container.append(b);
  }
}

function renderProgress() {
  const total = state.schedule.length;
  const done = state.schedule.filter((r) => state.done.has(itemKey(r))).length;
  $("#progress-fill").style.width = total ? `${(done / total) * 100}%` : "0";
  $("#progress-text").textContent = `완료 ${done} / ${total}`;
}

function renderSchedule() {
  const wedding = parseYmd(state.wedding);
  const now = today();
  $("#dday").textContent = wedding ? `${fmt(wedding)} · ${ddayLabel(diffDays(wedding, now))}` : "";

  const whos = WHO_ORDER.filter((w) => state.schedule.some((r) => r.who === w))
    .concat([...new Set(state.schedule.map((r) => r.who))].filter((w) => w && !WHO_ORDER.includes(w)));
  renderChips($("#who-filter"), whos,
    (v) => (v === "전체" ? state.schedule.length : state.schedule.filter((r) => r.who === v).length),
    state.who, (v) => { state.who = v; renderSchedule(); });

  const rows = state.who === "전체" ? state.schedule : state.schedule.filter((r) => r.who === state.who);
  const root = $("#schedule-list");
  root.replaceChildren();
  if (!rows.length) root.append(el("p", "empty", "해당 담당의 할 일이 없습니다."));

  for (const [when, items] of groupBy(rows, "when", WHEN_ORDER)) {
    const sec = el("section", "section");
    const head = el("div", "section-head");
    head.append(el("h2", null, when));
    const d = whenDate(when, wedding);
    if (d) {
      const f = flagFor(diffDays(d, now));
      head.append(el("span", "date", fmt(d)));
      head.append(el("span", `flag ${f.cls}`, `${f.icon} ${f.text}`.trim()));
      if (f.cls === "past") sec.classList.add("past");
    }
    const doneN = items.filter((r) => state.done.has(itemKey(r))).length;
    head.append(el("span", "count", `${doneN}/${items.length}`));
    sec.append(head);

    const ul = el("ul", "list");
    for (const r of items) {
      const key = itemKey(r);
      const li = el("li");
      const lab = el("label", "item");
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = state.done.has(key);
      lab.classList.toggle("done", cb.checked);
      cb.addEventListener("change", () => {
        cb.checked ? state.done.add(key) : state.done.delete(key);
        localState.setDone(state.done);
        lab.classList.toggle("done", cb.checked);
        head.querySelector(".count").textContent = `${items.filter((x) => state.done.has(itemKey(x))).length}/${items.length}`;
        renderProgress();
      });
      const body = el("div", "body");
      body.append(el("div", "title", r.t));
      const meta = el("div", "meta");
      if (r.who) meta.append(el("span", `badge ${whoClass(r.who)}`, r.who));
      body.append(meta);
      if (r.note) body.append(el("div", "note", r.note));
      lab.append(cb, body);
      li.append(lab);
      ul.append(li);
    }
    sec.append(ul);
    root.append(sec);
  }
  renderProgress();
}

function renderCosts() {
  renderChips($("#payer-filter"), PAYER_ORDER.filter((p) => state.costs.some((r) => r.payer === p)),
    (v) => (v === "전체" ? state.costs.length : state.costs.filter((r) => r.payer === v).length),
    state.payer, (v) => { state.payer = v; renderCosts(); });

  const rows = state.payer === "전체" ? state.costs : state.costs.filter((r) => r.payer === state.payer);
  const root = $("#cost-list");
  root.replaceChildren();
  if (!rows.length) root.append(el("p", "empty", "해당 항목이 없습니다."));
  for (const [cat, items] of groupBy(rows, "cat", CAT_ORDER)) {
    const sec = el("section", "section");
    const head = el("div", "section-head");
    head.append(el("h2", null, cat), el("span", "count", `${items.length}개`));
    sec.append(head);
    const ul = el("ul", "list");
    for (const r of items) {
      const li = el("li", "item");
      const body = el("div", "body");
      body.append(el("div", "title", r.item));
      const meta = el("div", "meta");
      if (r.payer) meta.append(el("span", `badge ${whoClass(r.payer)}`, r.payer));
      if (r.ref) meta.append(el("span", "ref", r.ref));
      body.append(meta);
      if (r.desc) body.append(el("div", "note", r.desc));
      if (r.note) body.append(el("div", "note", `메모: ${r.note}`));
      li.append(body);
      ul.append(li);
    }
    sec.append(ul);
    root.append(sec);
  }
}

// ---- 탭 ----
function selectTab(name) {
  for (const t of ["schedule", "costs"]) {
    const on = t === name;
    $(`#tab-${t}`).setAttribute("aria-selected", String(on));
    $(`#panel-${t}`).hidden = !on;
  }
  try { sessionStorage.setItem("wp.tab", name); } catch {}
}
$("#tab-schedule").addEventListener("click", () => selectTab("schedule"));
$("#tab-costs").addEventListener("click", () => selectTab("costs"));

// ---- 날짜 입력 ----
const dateInput = $("#wedding-date");
dateInput.value = state.wedding;
dateInput.addEventListener("change", () => { state.wedding = dateInput.value; localState.setWeddingDate(state.wedding); renderSchedule(); });
$("#clear-date").addEventListener("click", () => { dateInput.value = ""; state.wedding = ""; localState.setWeddingDate(""); renderSchedule(); });

async function init() {
  const initialTab = location.hash === "#costs" ? "costs" : (() => { try { return sessionStorage.getItem("wp.tab"); } catch { return null; } })();
  selectTab(initialTab === "costs" ? "costs" : "schedule");
  try {
    [state.schedule, state.costs] = await Promise.all([loadSchedule(), loadCosts()]);
    renderSchedule();
    renderCosts();
  } catch (e) {
    $("#status").textContent = `데이터를 불러오지 못했습니다: ${e.message}`;
  }
}
init();
