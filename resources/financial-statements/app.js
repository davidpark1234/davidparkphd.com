/* Page logic for sample 3. Reads Engine (engine.js), AppData (data.js) and STATE_PARAMS (states.js). */
(function () {
"use strict";
const E = window.Engine, D = window.AppData, N = E.N, MON = E.MON, FORMS = E.FORMS;
const SP = window.STATE_PARAMS || { asOf: "", states: [] };
const STATES = {}; SP.states.forEach(s => STATES[s.state] = s);
const STATE_LIST = SP.states.map(s => [s.state, s.name]).sort((a, b) => a[1].localeCompare(b[1]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }), nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const usd = (v) => { const r = Math.round(v); if (r === 0) return "$0"; return r < 0 ? "($" + nf0.format(-r) + ")" : "$" + nf0.format(r); };
const usdCell = (v) => { if (!isFinite(v)) return "&ndash;"; const r = Math.round(v); if (r === 0) return "&ndash;"; return r < 0 ? '<span class="neg">(' + nf0.format(-r) + ")</span>" : nf0.format(r); };
const compact = (v) => { const a = Math.abs(v), s = v < 0 ? "−" : ""; if (a >= 1e6) return s + "$" + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M"; if (a >= 1e4) return s + "$" + Math.round(a / 1e3) + "K"; return s + "$" + nf0.format(Math.round(a)); };
const pct = (v, d = 1) => isFinite(v) ? (v * 100).toFixed(d) + "%" : "&ndash;";
const sum = E.sum;
const getP = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
const setP = (o, p, v) => { const ks = p.split("."); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null) a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };

/* ---------- State ---------- */
const KEY = "startup-financials-sample-v3";
const fresh = (k) => { const m = clone(D.TEMPLATES[k].model); m.template = k; m.sources = (m.sources || []).filter(s => s.type === "contribution" || s.opening); if (!Array.isArray(m.otherStates)) m.otherStates = []; if (m.ownerStateRate == null) m.ownerStateRate = ownerRateFor(m.state); return m; };
function ownerRateFor(st) { const p = STATES[st]; return p && p.owner && p.owner.rate != null ? p.owner.rate : 0.05; }
let S = fresh("consumer");
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.v === 3 && s.s && s.s.streams) S = s.s; } catch (e) { /* storage unavailable */ }
if (!Array.isArray(S.otherStates)) S.otherStates = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 3, s: S })); } catch (e) { /* ignore */ } };
let pendingTemplate = null;

/* ---------- Evidence labels ---------- */
function evKey(k) { return k; }
function evOf(k, def) { return S.ev[k] || def || "u"; }
function evToggle(k, def) {
  const v = evOf(k, def);
  return `<span class="ev" role="group" aria-label="Evidence for this input">` + [["o", "Obs", "Observed: measured from real customers, quotes or records"], ["e", "Est", "Estimated: a reasoned guess from research or similar businesses"], ["u", "Unk", "Unknown: a placeholder still to be tested"]].map(([c, s, l]) => `<button type="button" class="${c}" data-ev="${esc(k)}" data-v="${c}" aria-pressed="${v === c}" title="${l}">${s}</button>`).join("") + "</span>";
}
const guideFor = (k) => D.G[k] || D.G[k.split(".").pop()];
function guideHtml(id, k) {
  const g = guideFor(k); if (!g) return "";
  const p = []; if (g[1]) p.push("<div><b>How to find it.</b> " + esc(g[1]) + "</div>"); if (g[2]) p.push("<div><b>Common mistake.</b> " + esc(g[2]) + "</div>");
  return `<div class="hint">${esc(g[0])}</div>` + (p.length ? `<div class="guide" id="g-${id}" hidden>${p.join("")}</div>` : "");
}
const infoBtn = (id, k) => { const g = guideFor(k); return g && (g[1] || g[2]) ? `<button type="button" class="info" data-info="${id}" aria-expanded="false" aria-controls="g-${id}" title="How to find it, and the common mistake" aria-label="How to find it, and the common mistake">i</button>` : ""; };

/* ---------- Generic field ---------- */
let uid = 0;
function field(f, getv, bind, evk, evdef) {
  const id = "f" + (uid++), v = getv();
  const evs = evk ? evToggle(evk, evdef) : "";
  if (f.t === "check") return `<div class="check"><input type="checkbox" id="${id}" ${bind} data-t="check" ${v ? "checked" : ""}><label for="${id}">${esc(f.label)}</label>${infoBtn(id, f.k)}</div>${guideHtml(id, f.k)}`;
  if (f.t === "years") {
    const cells = (v || [0, 0, 0, 0, 0]).map((x, i) => `<label for="${id}-${i}">Year ${i + 1}<input type="number" id="${id}-${i}" ${bind} data-t="years" data-i="${i}" min="0" step="${f.step || (f.isCount ? 1 : 500)}" value="${x}"></label>`).join("");
    return `<div class="field"><span class="lab">${esc(f.label)}</span><div class="ctl">${evs}${infoBtn(id, f.k)}</div>${guideHtml(id, f.k)}<div class="yrs">${cells}</div></div>`;
  }
  let ctl;
  if (f.t === "select") ctl = `<select id="${id}" ${bind} data-t="select">${f.opts.map(([o, l]) => `<option value="${esc(o)}" ${String(v) === String(o) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  else if (f.t === "text") ctl = `<input type="text" id="${id}" ${bind} data-t="text" value="${esc(v)}">`;
  else {
    const step = f.step || (f.t === "pct" ? 0.5 : f.t === "usd2" ? 0.5 : f.t === "int" ? 1 : 100), unit = f.unit || (f.t === "pct" ? "%" : f.t.startsWith("usd") ? "$" : "");
    const shown = f.t === "pct" ? +((v || 0) * 100).toFixed(3) : (v == null ? 0 : v);
    ctl = `<input type="number" id="${id}" ${bind} data-t="${f.t}" step="${step}" min="${f.min != null ? f.min : 0}" ${f.max != null ? `max="${f.max}"` : ""} value="${shown}"><span class="unit">${unit}</span>`;
  }
  return `<div class="field"><label for="${id}">${esc(f.label)}</label><div class="ctl">${ctl}${evs}${infoBtn(id, f.k)}</div>${guideHtml(id, f.k)}</div>`;
}
function readVal(el) {
  const t = el.dataset.t;
  if (t === "check") return el.checked;
  if (t === "text" || t === "select") return el.value;
  let v = +el.value; if (!isFinite(v)) v = 0; if (t === "pct") v = v / 100; if (t === "int") v = Math.round(v);
  return Math.max(el.min !== "" ? +el.min : -Infinity, v);
}
const topBind = (k) => `data-top="${k}"`;
const topField = (f, evdef) => field(f, () => getP(S, f.k), topBind(f.k), (D.EV_KEYS_TOP.includes(f.k) ? f.k : null), evdef || "e");

/* ---------- Procedure ---------- */
function stepCompany() {
  const P = STATES[S.state];
  const locals = (P && P.locals) || [];
  const F = FORMS[S.form];
  const tpl = `<div class="field"><label for="tplSel">Start from a template</label><div class="ctl"><select id="tplSel">${Object.entries(D.TEMPLATES).map(([k, t]) => `<option value="${k}" ${S.template === k ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select><button type="button" class="btn small" id="tplLoad">Load</button>${infoBtn("tpl", "template")}</div>${guideHtml("tpl", "template")}
    ${pendingTemplate ? `<div class="confirm" style="grid-column:1/-1">Loading "${esc(D.TEMPLATES[pendingTemplate].label)}" replaces all your inputs. <button type="button" class="btn small primary" id="tplYes">Replace my inputs</button><button type="button" class="btn small" id="tplNo">Keep them</button></div>` : ""}</div>`;
  return tpl + [
    { k: "company", t: "text", label: "Company name" },
    { k: "form", t: "select", label: "Legal form", opts: Object.entries(FORMS).map(([k, f]) => [k, f.label]) },
    { k: "state", t: "select", label: "State", opts: STATE_LIST.length ? STATE_LIST : [["NY", "New York"]] },
    locals.length ? { k: "local", t: "select", label: "City or district with its own business tax", opts: [["", "None of these"]].concat(locals.map(l => [l.id, l.name])) } : null,
    S.state !== "DE" && S.form !== "sp" ? { k: "incDE", t: "check", label: "Formed in Delaware (adds Delaware's annual tax)" } : null,
    { k: "homeShare", t: "pct", label: "Share of sales to customers in this state" },
    { k: "startMonth", t: "select", label: "Plan starts in", opts: MON.map((m, i) => [i + 1, ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][i]]) },
    { k: "startYear", t: "int", label: "Year the plan starts", min: 2026, max: 2035 },
    { k: "existing", t: "check", label: "The business is already running" },
    !S.existing ? { k: "launchMonth", t: "int", label: "Month the first customer is served", unit: "month", min: 1, max: 36 } : null,
    F.pass ? { k: "ownerFedRate", t: "pct", label: "Owners' federal tax rate on business profit" } : null,
    F.pass ? { k: "ownerStateRate", t: "pct", label: "Owners' state and city tax rate" } : null,
    F.pass ? { k: "taxDistPct", t: "pct", label: "Share of owners' tax paid out to them" } : null
  ].filter(Boolean).map(f => topField(f, f.k === "homeShare" ? "u" : "e") + (f.k === "homeShare" ? tableField("otherStates", "Other states where you sell") : "")).join("");
}
function stepStreams() {
  const cards = S.streams.map((st, i) => {
    const type = D.STREAM_TYPES[st.type];
    const fields = D.STREAM_FIELDS[st.type].filter(f => !f.existing || S.existing).map(f => {
      if (f.k.includes(".") && !f.k.endsWith(".on") && getP(st, f.k.split(".")[0] + ".on") === false) return "";
      const sub = f.sub ? `<div class="sub">${esc(f.sub)}</div>` : "";
      const evk = D.EV_DEFAULT[f.k] ? "s" + i + "." + f.k : null;
      return sub + field(f, () => getP(st, f.k), `data-s="${i}" data-k="${f.k}"`, evk, D.EV_DEFAULT[f.k]);
    }).join("");
    const sea = (st.seasonality || D.SEASON_FLAT).map((x, j) => `<label for="sea-${i}-${j}">${MON[(j)]}<input type="number" id="sea-${i}-${j}" data-sea="${i}" data-i="${j}" min="0" step="0.05" value="${x}"></label>`).join("");
    return `<details class="card" ${S.streams.length <= 2 || i === 0 ? "open" : ""}><summary><b>${esc(st.name)}</b><span class="ty">${esc(type.label)}</span><span style="margin-left:auto"></span><button type="button" class="x" data-delstream="${i}" aria-label="Remove this revenue stream">×</button></summary>
      <div class="cbody"><div class="what">${esc(type.what)}</div>
      ${field({ k: "name", t: "text", label: "Name" }, () => st.name, `data-s="${i}" data-k="name"`)}
      ${activityFields(st, i)}
      ${fields}
      <details style="margin-top:8px"><summary class="unit" style="cursor:pointer">Seasonality by calendar month (1 is an average month)</summary><div class="hint" style="margin-top:4px">How busy each calendar month is compared with an average month. 1.5 means half again as many sales, and 0.5 means half. Leave every month at 1 if sales do not change with the season.</div><div class="yrs m12" style="margin-top:6px">${sea}</div></details>
      </div></details>`;
  }).join("");
  const add = `<div class="addrow"><label for="addStream" class="unit">Add</label><select id="addStream">${Object.entries(D.STREAM_TYPES).map(([k, t]) => `<option value="${k}">${esc(t.label)}</option>`).join("")}</select><button type="button" class="btn small" id="addStreamBtn">Add a revenue stream</button></div>`;
  return cards + add;
}
const ACT_OPTS = [["retailing", "Retailing"], ["wholesaling", "Wholesaling"], ["manufacturing", "Manufacturing"], ["service", "Service and other activities"]];
const ACT_DEFAULT = { subscription: "retailing", marketplace: "service", services: "service", contracts: "service", locations: "retailing", units: "service" };
function stateHasActivities() { const P = STATES[S.state]; return !!(P && (P.taxes || []).some(t => t.classRates)); }
function activityFields(st, i) {
  if (!stateHasActivities()) return "";
  const P = STATES[S.state], label = "Activity for " + P.name + "'s gross receipts tax";
  if (st.type === "product") return field({ k: "activity", t: "select", label: label + ", online sales", opts: ACT_OPTS.filter(o => o[0] !== "service") }, () => st.activity || "retailing", `data-s="${i}" data-k="activity"`)
    + (st.wholesale && st.wholesale.on ? field({ k: "storeActivity", t: "select", label: label + ", store sales", opts: ACT_OPTS.filter(o => o[0] !== "service") }, () => st.storeActivity || "wholesaling", `data-s="${i}" data-k="storeActivity"`) : "");
  return field({ k: "activity", t: "select", label, opts: ACT_OPTS }, () => st.activity || ACT_DEFAULT[st.type] || "service", `data-s="${i}" data-k="activity"`);
}
const TABLES = {
  roles: { cols: [["name", "Role", "t"], ["count", "People", "n"], ["salary", "Pay a month", "n"], ["start", "From month", "n"], ["owner", "Owner", "c"], ["contractor", "Contractor", "c"]], blank: { name: "New role", count: 1, salary: 4000, start: 13, owner: false, contractor: false } },
  fixed: { cols: [["name", "Cost", "t"], ["amount", "Per month", "n"], ["start", "From month", "n"], ["prepaid", "Paid yearly", "c"]], blank: { name: "New cost", amount: 100, start: 1, prepaid: false } },
  assets: { cols: [["name", "Item", "t"], ["amount", "Cost", "n"], ["month", "Month bought", "n"], ["life", "Life, months", "n"], ["kind", "Type", "s"]], blank: { name: "New item", amount: 2000, month: 1, life: 36, kind: "equipment" } },
  otherStates: { cols: [["state", "State", "st"], ["pct", "Share of all sales, %", "n"]], blank: { state: "CA", pct: 10 } }
};
function tableField(k, label) {
  const T = TABLES[k], id = "t" + (uid++);
  const head = "<tr>" + T.cols.map(c => `<th>${c[1]}</th>`).join("") + "<th></th></tr>";
  const rows = (S[k] || []).map((r, i) => "<tr>" + T.cols.map(([c, l, ty]) => {
    const b = `data-tbl="${k}" data-row="${i}" data-col="${c}"`;
    if (ty === "c") return `<td style="text-align:center"><input type="checkbox" aria-label="${l}, row ${i + 1}" ${b} data-t="check" ${r[c] ? "checked" : ""}></td>`;
    if (ty === "st") return `<td><select aria-label="${l}, row ${i + 1}" ${b} data-t="select">${STATE_LIST.filter(([c]) => c !== S.state).map(([c, n]) => `<option value="${c}" ${r.state === c ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></td>`;
    if (ty === "s") return `<td><select aria-label="${l}, row ${i + 1}" ${b} data-t="select"><option value="equipment" ${r[c] !== "intangible" ? "selected" : ""}>Equipment</option><option value="intangible" ${r[c] === "intangible" ? "selected" : ""}>Intangible</option></select></td>`;
    return `<td><input aria-label="${l}, row ${i + 1}" class="${ty}" type="${ty === "n" ? "number" : "text"}" min="0" ${b} data-t="${ty === "n" ? "num" : "text"}" value="${esc(r[c])}"></td>`;
  }).join("") + `<td><button type="button" class="x" data-deltbl="${k}" data-row="${i}" aria-label="Remove row ${i + 1}">×</button></td></tr>`).join("");
  const loc = k === "roles" && S.streams.some(s => s.type === "locations") ? `<div class="unit" style="grid-column:1/-1">Location staff are added from each location's inputs.</div>` : "";
  return `<div class="field"><span class="lab">${esc(label)}</span><div class="ctl">${D.EV_KEYS_TOP.includes(k) ? evToggle(k, "e") : ""}${infoBtn(id, k)}</div>${guideHtml(id, k)}${D.COL_HELP[k] ? `<div class="hint">${esc(D.COL_HELP[k])}</div>` : ""}<div style="grid-column:1/-1;overflow-x:auto"><table class="tbl-in">${head}${rows}</table></div>${loc}<button type="button" class="btn add" data-addtbl="${k}">Add a row</button></div>`;
}
function stepPeople() { return tableField("roles", "People") + [{ k: "benefits", t: "usd", label: "Benefits per employee per month" }, { k: "workersCompPct", t: "pct", label: "Workers' compensation, share of wages" }, { k: "raisePct", t: "pct", label: "Raise per year" }].map(f => topField(f)).join(""); }
function stepCosts() {
  return [!S.existing ? { k: "startupCosts", t: "usd", label: "One-time start-up costs in month 1" } : null, { k: "rdMonthly", t: "usd", label: "Product development per month" }, { k: "rdMonths", t: "int", label: "Months of development", unit: "months" }].filter(Boolean).map(f => topField(f)).join("")
    + tableField("fixed", "Fixed monthly costs") + topField({ k: "inflation", t: "pct", label: "Cost increase per year for fixed costs" })
    + topField({ k: "secDeposit", t: "usd", label: "Security deposit for your space" }) + topField({ k: "secDepositMonth", t: "int", label: "Month the deposit is paid", min: 1, max: 60 })
    + tableField("assets", "Equipment and intangible assets")
    + topField({ k: "salesTax.on", t: "check", label: "We collect sales tax" }) + (S.salesTax && S.salesTax.on ? topField({ k: "salesTax.rate", t: "pct", label: "Combined sales tax rate" }) : "");
}
function stepOpening() {
  if (!S.existing) return "";
  const F = FORMS[S.form];
  return `<div class="what" style="font-size:13px;color:var(--ink-2);padding:4px 0">${esc(D.G.opening[0])} Loans the business already has go under Money in, marked as already borrowed.</div>` + [
    { k: "opening.cash", t: "usd", label: "Cash in the bank" }, { k: "opening.ar", t: "usd", label: "Owed by customers (collected in month 1)" }, { k: "opening.ap", t: "usd", label: "Owed to suppliers (paid in month 1)" },
    { k: "opening.equipNet", t: "usd", label: "Equipment, at book value" }, { k: "opening.equipLife", t: "int", label: "Months of depreciation left" },
    { k: "opening.paidIn", t: "usd", label: F.paidIn + " to date" }, { k: "opening.priorRevenue", t: "usd", label: "Revenue in the last 12 months" },
    !F.pass ? { k: "opening.fedNol", t: "usd", label: "Federal losses carried forward" } : null, !F.pass ? { k: "opening.stateNol", t: "usd", label: "State losses carried forward" } : null,
    F.pass ? { k: "opening.ownerNol", t: "usd", label: "Owners' business losses carried forward" } : null
  ].filter(Boolean).map(f => topField(f)).join("");
}
function srcRow(id, lab, help, ctl) { return `<div class="sf"><div class="sl"><label for="${id}">${esc(lab)}</label>${help ? `<div class="hint">${esc(help)}</div>` : ""}</div><div class="sc">${ctl}</div></div>`; }
function stepMoney() {
  const cards = S.sources.map((s, i) => {
    const def = D.SRC[s.type], H = Object.assign({}, D.FIELD_HELP, D.SRC_FIELD_HELP[s.type] || {});
    const flds = def.fields.filter(fk => !(s.opening && fk === "month")).map(fk => {
      const [l, u, st] = D.FIELD[fk], v = D.PCT_FIELDS.includes(fk) ? +((s[fk] || 0) * 100).toFixed(2) : (s[fk] ?? 0);
      const lab = s.opening && fk === "amount" ? "Balance owed" : s.opening && fk === "term" ? "Months left" : l;
      const help = s.opening && fk === "amount" ? "What the business still owes on this loan when the plan starts." : s.opening && fk === "term" ? "Months of payments still to make." : H[fk];
      return srcRow(`src-${i}-${fk}`, lab, help, `<input type="number" id="src-${i}-${fk}" data-src="${i}" data-f="${fk}" min="0" step="${st}" value="${v}"><span class="unit">${u}</span>`);
    }).join("");
    const op = s.type === "loan" && S.existing ? srcRow(`src-${i}-op`, "Already borrowed before the plan starts", "Tick this for a loan the business already has. The boxes then ask for the balance owed and the months left.", `<input type="checkbox" id="src-${i}-op" data-src="${i}" data-f="opening" ${s.opening ? "checked" : ""}>`) : "";
    const who = srcRow(`src-${i}-who`, "Who", H.who, `<select id="src-${i}-who" data-src="${i}" data-f="who">${D.WHO.map(w => `<option ${w === s.who ? "selected" : ""}>${esc(w)}</option>`).join("")}</select>`);
    return `<details class="card" open><summary><b>${esc(def.label)}</b><span class="ty">${esc(s.who)}</span><span style="margin-left:auto"></span><button type="button" class="x" data-delsrc="${i}" aria-label="Remove this source">×</button></summary><div class="cbody">
      <div class="what">${esc(def.what)}</div>${op}${who}${flds}</div></details>`;
  }).join("");
  const add = `<div class="hint" style="margin-top:8px">To cover the gap shown in Outside money the plan needs, choose a source below, such as a loan, a SAFE or a grant, and press the button. Each new source opens with example terms to replace with yours.</div><div class="addrow"><label for="addSrc" class="unit">Add</label><select id="addSrc">${Object.entries(D.SRC).map(([k, d]) => `<option value="${k}">${esc(d.label)}</option>`).join("")}</select><button type="button" class="btn small" id="addSrcBtn">Add a source of money</button></div>`;
  return topField({ k: "cashBuffer", t: "usd", label: "Cash you always want in the bank" }) + `<div class="field"><span class="lab">Where the money comes from</span><div class="ctl">${evToggle("sources", "u")}${infoBtn("srcs", "sources")}</div>${guideHtml("srcs", "sources")}<div style="grid-column:1/-1">${cards}${add}</div></div>`
    + (FORMS[S.form].units ? topField({ k: "founderShares", t: "num", label: "Founders' shares or units before investors", step: 100000 }) : "") + topField({ k: "payoutPct", t: "pct", label: "Dividends or distributions, share of last year's profit" });
}
function stepRules() {
  const r = S.ruleSet;
  return `<div class="what" style="font-size:13px;color:var(--ink-2);padding:4px 0">A course, accelerator or competition can share a rule set. The page then checks the plan against each rule. It never changes your numbers.</div>
  ${r ? `<div class="check" style="border:0">Applied: <b>${esc(r.name || "Rule set")}</b> <button type="button" class="btn small" id="ruleRemove">Remove</button></div>` : ""}
  <label for="ruleText" class="unit">Paste a rule set</label><textarea id="ruleText" spellcheck="false">${esc(r ? JSON.stringify(r, null, 1) : "")}</textarea>
  <div class="addrow"><button type="button" class="btn small primary" id="ruleApply">Apply</button><button type="button" class="btn small" id="ruleExample">Load the example rule set</button><span class="unit" id="ruleMsg"></span></div>`;
}
const STEPS = [
  { title: "Your company", body: stepCompany, sum: () => FORMS[S.form].short + ", " + ((STATES[S.state] || {}).name || S.state) },
  { title: "What you sell", body: stepStreams, sum: () => S.streams.length + " revenue stream" + (S.streams.length === 1 ? "" : "s") },
  { title: "People", body: stepPeople, sum: () => S.roles.reduce((a, r) => a + r.count, 0) + " on the plan" },
  { title: "Other costs", body: stepCosts, sum: () => "" },
  { title: "Starting point", body: stepOpening, sum: () => "Existing business", show: () => S.existing },
  { title: "Money in", body: stepMoney, sum: () => S.sources.length + " sources" },
  { title: "Rule set", body: stepRules, sum: () => S.ruleSet ? "Applied" : "None" }
];
function renderProc() {
  uid = 0;
  const open = [...document.querySelectorAll(".step")].map(d => d.open), hw = document.querySelector(".howto"), howOpen = hw ? hw.open : true;
  let n = 0;
  document.getElementById("proc").innerHTML = `<details class="howto" ${howOpen ? "open" : ""}><summary>How to fill this in</summary><ul>${D.HOW_TO.map(x => `<li>${x}</li>`).join("")}</ul></details>` + STEPS.map((s, i) => { if (s.show && !s.show()) return ""; n++; return `<details class="step" data-step="${i}" ${open.length ? (open[i] ? "open" : "") : (i <= 1 ? "open" : "")}><summary><span class="n">${n}</span><h2>${esc(s.title)}</h2><span class="sum" data-sum="${i}">${esc(s.sum())}</span></summary><div class="body">${s.body()}</div></details>`; }).join("");
}
function updateSums() { document.querySelectorAll("[data-sum]").forEach(el => el.textContent = STEPS[+el.dataset.sum].sum()); }

const proc = document.getElementById("proc");
function onEdit(e, structural) {
  const el = e.target;
  if (el.id === "ruleText" || el.id === "tplSel" || el.id === "addStream" || el.id === "addSrc") return;
  let rerender = false;
  if (el.dataset.top) { const k = el.dataset.top; let v = readVal(el); if (el.dataset.t === "select" && /^\d+$/.test(v)) v = +v; setP(S, k, v); if (["form", "state", "existing", "salesTax.on"].includes(k)) rerender = true; if (k === "state") { S.local = ""; S.ownerStateRate = ownerRateFor(S.state); } }
  else if (el.dataset.s != null) {
    const st = S.streams[+el.dataset.s], k = el.dataset.k;
    if (el.dataset.t === "years") { const a = getP(st, k) || [0, 0, 0, 0, 0]; a[+el.dataset.i] = Math.max(0, +el.value || 0); setP(st, k, a); }
    else { setP(st, k, readVal(el)); if (k.endsWith(".on") || k === "billing") rerender = true; }
  }
  else if (el.dataset.sea != null) { S.streams[+el.dataset.sea].seasonality[+el.dataset.i] = Math.max(0, +el.value || 0); }
  else if (el.dataset.tbl) { const row = S[el.dataset.tbl][+el.dataset.row]; row[el.dataset.col] = readVal(el); }
  else if (el.dataset.src != null) {
    const s = S.sources[+el.dataset.src], fk = el.dataset.f;
    if (fk === "who") s.who = el.value; else if (fk === "opening") { s.opening = el.checked; rerender = true; }
    else { let v = Math.max(0, +el.value || 0); if (D.PCT_FIELDS.includes(fk)) v /= 100; if (["month", "term", "maturity", "io"].includes(fk)) v = Math.max(fk === "io" ? 0 : 1, Math.round(v)); s[fk] = v; }
  } else return;
  save(); updateSums();
  if (rerender && structural) renderProc();
  recalc();
}
proc.addEventListener("input", (e) => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT") return; onEdit(e, false); });
proc.addEventListener("change", (e) => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT") onEdit(e, true); });
proc.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ev) { S.ev[b.dataset.ev] = b.dataset.v; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); save(); renderEvidence(); return; }
  if (b.dataset.info) { e.preventDefault(); const g = document.getElementById("g-" + b.dataset.info); if (g) { const o = g.hidden; g.hidden = !o; b.setAttribute("aria-expanded", o); } return; }
  if (b.dataset.addtbl) { S[b.dataset.addtbl].push(clone(TABLES[b.dataset.addtbl].blank)); }
  else if (b.dataset.deltbl) S[b.dataset.deltbl].splice(+b.dataset.row, 1);
  else if (b.dataset.delstream) { e.preventDefault(); S.streams.splice(+b.dataset.delstream, 1); }
  else if (b.dataset.delsrc) { e.preventDefault(); S.sources.splice(+b.dataset.delsrc, 1); }
  else if (b.id === "addStreamBtn") { const ty = document.getElementById("addStream").value; S.streams.push(clone(D.STREAM_BLANK[ty])); }
  else if (b.id === "addSrcBtn") { const ty = document.getElementById("addSrc").value; S.sources.push(Object.assign({ type: ty }, clone(D.SRC_BLANK[ty]))); }
  else if (b.id === "tplLoad") { pendingTemplate = document.getElementById("tplSel").value; renderProc(); return; }
  else if (b.id === "tplYes") { const st = S.state, loc = S.local; S = fresh(pendingTemplate); S.state = st; S.local = loc; S.ownerStateRate = ownerRateFor(st); pendingTemplate = null; }
  else if (b.id === "tplNo") { pendingTemplate = null; renderProc(); return; }
  else if (b.id === "ruleExample") { S.ruleSet = clone(D.EXAMPLE_RULESET); }
  else if (b.id === "ruleRemove") { S.ruleSet = null; }
  else if (b.id === "ruleApply") {
    const txt = document.getElementById("ruleText").value.trim(), msg = document.getElementById("ruleMsg");
    try { const r = JSON.parse(txt); if (!r || !Array.isArray(r.checks)) throw new Error("A rule set needs a list called checks."); S.ruleSet = r; }
    catch (err) { msg.textContent = "That rule set could not be read. " + err.message; return; }
  } else return;
  save(); renderProc(); recalc();
});
document.getElementById("reset").addEventListener("click", () => { const st = S.state, loc = S.local; S = fresh(S.template || "consumer"); S.state = st; S.local = loc; S.ownerStateRate = ownerRateFor(st); save(); renderProc(); recalc(); });

/* ---------- Results ---------- */
let A = null, tab = "cash", view = "plan";
try { tab = localStorage.getItem(KEY + "-tab") || "cash"; view = localStorage.getItem(KEY + "-view") || "plan"; } catch (e) { /* ignore */ }
document.getElementById("tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (!b) return; tab = b.dataset.tab; try { localStorage.setItem(KEY + "-tab", tab); } catch (e2) { /* ignore */ } renderPanel(); });
const monthName = (t) => { const sm = S.startMonth || 1, i = sm - 1 + t; return MON[((i % 12) + 12) % 12] + " " + (S.startYear + Math.floor(i / 12)); };

function evidenceKeys() {
  const ks = [];
  D.EV_KEYS_TOP.forEach(k => { if (k === "ownerFedRate" && !FORMS[S.form].pass) return; if (k === "startupCosts" && S.existing) return; ks.push([k, "e"]); });
  S.streams.forEach((st, i) => D.STREAM_FIELDS[st.type].forEach(f => { if (!D.EV_DEFAULT[f.k]) return; const g = f.k.split(".")[0]; if (f.k.includes(".") && getP(st, g + ".on") === false) return; ks.push(["s" + i + "." + f.k, D.EV_DEFAULT[f.k]]); }));
  return ks;
}
function renderEvidence() {
  const ks = evidenceKeys(), c = { o: 0, e: 0, u: 0 }; ks.forEach(([k, d]) => c[evOf(k, d)]++);
  const n = Math.max(1, ks.length), w = (x) => (100 * x / n).toFixed(1) + "%";
  const sales = ks.filter(([k]) => /(cac|repeatRate|lapseRate|churn|organic|newAccounts|unitsPerAccount|ordersPerBuyer|hours|newPerMonth|salesMature|unitsPerMonth|unitsPerOrder)$/.test(k));
  const su = sales.filter(([k, d]) => evOf(k, d) === "u").length;
  document.getElementById("evBar").innerHTML = `<span class="meter" aria-hidden="true"><span class="m-obs" style="width:${w(c.o)}"></span><span class="m-est" style="width:${w(c.e)}"></span><span class="m-unk" style="width:${w(c.u)}"></span></span><span><b>${c.o}</b> observed, <b>${c.e}</b> estimated, <b>${c.u}</b> unknown, of ${ks.length} labeled inputs.</span>${sales.length ? `<span>${su} of the ${sales.length} inputs that drive sales are still unknown, so test those first.</span>` : ""}`;
}
function warnings() {
  const W = [], m = A.base.m, owners = S.roles.filter(r => r.owner).reduce((a, r) => a + r.count, 0);
  if (!STATES[S.state]) W.push("No tax data is loaded for this state, so state taxes are left out.");
  const RS = A.base.remote;
  if (!RS.loaded) W.push("The sales tax thresholds of other states did not load, so filings in other states are left out.");
  else {
    const due = RS.states.filter(x => x.from >= 0).sort((p, q) => p.from - q.from);
    if (due.length) W.push(`This plan must register for sales tax in ${due.length} other state${due.length === 1 ? "" : "s"}, starting with ${due[0].R.name} from ${monthName(due[0].from)}. See Sales tax in other states on the Taxes and rules tab.`);
    if (RS.over) W.push("Your home state and the other states you list add up to more than 100% of sales. Lower the shares so they total 100% or less.");
  }
  const eq = S.sources.some(s => ["equity", "ecf", "safe", "note"].includes(s.type));
  if (S.form === "sp" && eq) W.push("A sole proprietorship cannot sell shares, so SAFEs, notes and priced rounds need a corporation or an LLC first.");
  if (S.form === "s" && S.sources.some(s => ["equity", "safe", "note"].includes(s.type) && /venture|accelerator/i.test(s.who))) W.push("An S corporation can have only one class of stock and generally no fund or company shareholders, so VC and accelerator money usually means converting to a C corporation first.");
  if ((S.form === "mmllc" || S.form === "smllc") && S.sources.some(s => s.type === "safe")) W.push("SAFEs are written for corporations. An LLC usually uses a convertible note or sells membership units instead.");
  if (S.form === "sp" && owners > 1) W.push("A sole proprietorship has one owner. With two or more owners, use an LLC or a corporation.");
  if (S.form === "smllc" && owners > 1) W.push("A single-member LLC has one owner. With two or more, it is taxed as a partnership unless it elects otherwise.");
  if (S.form === "mmllc" && owners < 2) W.push("A partnership LLC needs at least two members. Tick Owner on at least two people, or choose a single-member LLC.");
  S.sources.filter(s => s.type === "note").forEach(s => { if (!S.sources.find(x => (x.type === "equity" || x.type === "ecf") && x.month > s.month && x.month <= s.month + s.maturity)) W.push(`The convertible note from ${s.who} in month ${s.month} reaches maturity before any priced round, so it would be due for repayment.`); });
  if (S.sources.some(s => s.type === "preorder") && !S.streams.some(s => s.type === "product")) W.push("Pre-orders attach to a physical product, and this plan has none.");
  const lim = S.sources.filter(s => s.type === "loc").reduce((a, s) => a + s.amount, 0);
  if (lim > 0 && Math.max(...m.locBal) >= lim - 0.5) W.push("The line of credit is fully drawn at some point. Check the low-cash months.");
  if (m.cash.some(c => c < -0.5)) W.push("Cash goes below zero with this funding plan. Under Money in, add a source of money, or move one earlier, to cover the gap shown in Outside money the plan needs.");
  return W;
}
function ruleChecks() {
  const r = S.ruleSet; if (!r) return null;
  const m = A.base.m, ysum = (a, y) => sum(a, 12 * (y - 1), 12 * y);
  const outside = S.sources.filter(s => ["safe", "note", "equity", "ecf"].includes(s.type)).reduce((a, s) => a + s.amount, 0);
  const owners = S.roles.filter(x => x.owner);
  const res = r.checks.map(c => {
    let ok = true, got = "";
    const range = (v) => (c.min == null || v >= c.min) && (c.max == null || v <= c.max);
    switch (c.metric) {
      case "revenueInYear": { const v = ysum(m.rev, c.year || 5); ok = range(v); got = usd(v); break; }
      case "netIncomeInYear": { const v = ysum(m.ni, c.year || 5); ok = range(v); got = usd(v); break; }
      case "outsideEquity": ok = range(outside); got = usd(outside); break;
      case "fundingTypes": { const bad = S.sources.filter(s => !(c.values || []).includes(s.type)); ok = !bad.length; got = bad.length ? "Not allowed: " + bad.map(s => D.SRC[s.type].label).join(", ") : "All allowed"; break; }
      case "forms": ok = (c.values || []).includes(S.form); got = FORMS[S.form].short; break;
      case "ownerPayMin": { const lo = owners.length ? Math.min(...owners.map(o => o.salary * 12)) : 0; ok = owners.length > 0 && range(lo); got = owners.length ? usd(lo) + " a year" : "No owners marked"; break; }
      case "cashFloor": { const v = Math.min(...m.cash); ok = range(v); got = usd(v); break; }
      case "balance": ok = A.maxGap < 0.01; got = ok ? "Balances" : "Gap " + usd(A.maxGap); break;
      case "profitByYear": ok = A.be >= 0 && A.be < 12 * (c.year || 3); got = A.be >= 0 ? "From " + monthName(A.be) : "Not in five years"; break;
      case "founderShareMin": { const v = A.cap.total ? (S.founderShares || 0) / A.cap.total : 1; ok = range(v); got = pct(v); break; }
      default: ok = false; got = "Unknown rule";
    }
    return { label: c.label || D.RULE_METRICS[c.metric] || c.metric, ok, got };
  });
  return { name: r.name || "Rule set", res };
}
function recalc() {
  A = E.analyze(S, STATES);
  const P = STATES[S.state], F = FORMS[S.form];
  document.getElementById("title").textContent = S.company || "Your company";
  document.getElementById("typeChip").textContent = (D.TEMPLATES[S.template] || {}).label || "Custom";
  document.getElementById("formChip").textContent = F.short;
  const loc = P && S.local ? ((P.locals || []).find(l => l.id === S.local) || {}).name : "";
  document.getElementById("locChip").textContent = (P ? P.name : S.state) + (loc ? ", " + loc : "");
  document.getElementById("asofChip").textContent = "Rules as of " + (SP.asOf || "October 14, 2026");
  const none = A.none.m.cash, base = A.base.m.cash;
  const planned = S.sources.filter(s => s.type !== "contribution" && s.type !== "loc" && !s.opening).reduce((a, s) => a + s.amount, 0);
  document.getElementById("aRaise").textContent = A.need > 0 ? compact(A.need) : "None";
  document.getElementById("sRaise").textContent = A.need > 0 ? `With only the owners' money, cash bottoms at ${usd(none[A.lowNone])} in ${monthName(A.lowNone)}. This keeps ${usd(S.cashBuffer)} in the bank${A.byMonth >= 0 ? ", starting by " + monthName(A.byMonth) : ""}. Your plan brings in ${usd(planned)} plus any credit line.` : `The owners' money covers the plan and keeps ${usd(S.cashBuffer)} in the bank.`;
  const lowEl = document.getElementById("aLow"); lowEl.textContent = compact(base[A.lowBase]); lowEl.classList.toggle("neg", base[A.lowBase] < 0);
  const short = S.cashBuffer - base[A.lowBase], locPeak = Math.max(...A.base.m.locBal);
  document.getElementById("sLow").textContent = `${monthName(A.lowBase)}. ` + (short > 0.5 ? `That is ${usd(short)} below your buffer.` : `That clears your buffer by ${usd(-short)}.`) + (locPeak > 0.5 ? ` The credit line is drawn up to ${usd(locPeak)}.` : "");
  const be = breakevenRows();
  document.getElementById("aBe").textContent = A.be >= 0 ? "Month " + (A.be + 1) : "Not yet";
  document.getElementById("sBe").textContent = A.be >= 0 ? `Operating profit from ${monthName(A.be)}, three months running or more. Breakeven sales in year 3 are about ${usd(be[2].beRev)} a month, against ${usd(be[2].avgRev)} projected.` : "No three-month run of operating profit in the five years.";
  const ok = A.maxGap < 0.01, bal = document.getElementById("aBal"); bal.textContent = ok ? "Yes" : "No"; bal.className = "a " + (ok ? "ok" : "neg");
  document.getElementById("sBal").textContent = ok ? "Assets equal liabilities plus equity in all 60 months, with no plug." : `Largest gap ${usd(A.maxGap)}. Please report this.`;
  document.getElementById("warns").innerHTML = warnings().map(w => `<div class="warn">${esc(w)}</div>`).join("");
  const rc = ruleChecks();
  document.getElementById("ruleBox").innerHTML = rc ? `<div class="rulebox"><h3>${esc(rc.name)}: ${rc.res.filter(r => r.ok).length} of ${rc.res.length} rules met</h3><ul>${rc.res.map(r => `<li><span class="${r.ok ? "pass" : "fail"}">${r.ok ? "Met" : "Not met"}</span> &middot; ${esc(r.label)} &middot; <span class="num">${esc(r.got)}</span></li>`).join("")}</ul></div>` : "";
  if (S.ruleSet && S.ruleSet.layout && !recalc.layoutSet) { view = S.ruleSet.layout; recalc.layoutSet = true; }
  renderEvidence(); renderPanel();
}

/* ---------- column layouts and tables ---------- */
function cols() {
  const yr = (y) => ({ h: "Year " + (y + 1) + " (" + E.yearLabel(S, y) + ")", yr: true, flow: (a) => sum(a, 12 * y, 12 * y + 12), bal: (a) => a[12 * y + 11] });
  const mon = (t) => ({ h: monthName(t).replace(/ (\d\d)(\d\d)$/, " $2"), flow: (a) => a[t], bal: (a) => a[t] });
  const qtr = (y, q) => ({ h: "Q" + (q + 1) + " Y" + (y + 1), flow: (a) => sum(a, 12 * y + 3 * q, 12 * y + 3 * q + 3), bal: (a) => a[12 * y + 3 * q + 2] });
  if (view === "years") return [0, 1, 2, 3, 4].map(yr);
  const out = []; for (let y = 0; y < 3; y++) { for (let i = 0; i < (view === "plan" ? 12 : 4); i++) out.push(view === "plan" ? mon(12 * y + i) : qtr(y, i)); out.push(yr(y)); } out.push(yr(3), yr(4)); return out;
}
const viewPicker = () => `<div class="view"><label for="viewSel">Layout</label><select id="viewSel"><option value="plan" ${view === "plan" ? "selected" : ""}>Years 1 to 3 by month, then years 4 and 5</option><option value="qtr" ${view === "qtr" ? "selected" : ""}>Years 1 to 3 by quarter, then years 4 and 5</option><option value="years" ${view === "years" ? "selected" : ""}>Five years</option></select></div>`;
const copyBtn = (id) => `<span><button type="button" class="btn small" data-copy="${id}">Copy table</button> <span class="copied" id="cp-${id}"></span></span>`;
function stmt(title, rows, id) {
  const C = cols(), yrc = (c) => c.yr && view !== "years" ? "yr" : "";
  const head = "<thead><tr><th>" + esc(S.company) + "</th>" + C.map(c => `<th class="${yrc(c)}">${c.h}</th>`).join("") + "</tr></thead>";
  const body = rows.filter(Boolean).map(r => {
    if (r.sec) return `<tr class="sec"><td colspan="${C.length + 1}">${esc(r.sec)}</td></tr>`;
    const f = r.bal ? "bal" : "flow";
    return `<tr class="${r.cls || ""}"><td>${esc(r.l)}</td>${C.map(c => { const v = c[f](r.v); return `<td class="${yrc(c)}">${r.fmt ? r.fmt(v) : usdCell(v)}</td>`; }).join("")}</tr>`;
  }).join("");
  return `<div class="tblhead"><h3>${esc(title)}</h3>${copyBtn(id)}</div><div class="scroll"><table class="st" id="${id}">${head}<tbody>${body}</tbody></table></div>`;
}
function simpleTable(id, title, head, rows, note, cls) {
  return `<div class="tblhead"><h3>${esc(title)}</h3>${copyBtn(id)}</div>${note ? `<p class="lede" style="margin:4px 0 0">${note}</p>` : ""}<div class="scroll"><table class="st ${cls || ""}" id="${id}"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.filter(Boolean).map(r => `<tr class="${r.cls || ""}">${r.c.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const neg = (a) => a.map(x => -x);
const add = (...arrs) => arrs[0].map((_, i) => arrs.reduce((s, a) => s + a[i], 0));
const delta = (a, open) => a.map((x, i) => x - (i ? a[i - 1] : (open || 0)));
function copyTable(id) {
  const tbl = document.getElementById(id), note = document.getElementById("cp-" + id); if (!tbl) return;
  const rows = [...tbl.rows].map(r => [...r.cells].map(c => c.innerText.replace(/\s+/g, " ").trim()));
  const tsv = rows.map(r => r.join("\t")).join("\n");
  const html = '<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-family:Arial;font-size:10pt">' + rows.map((r, i) => "<tr>" + r.map((c, j) => (i === 0 ? "<th" : "<td") + (j ? ' style="text-align:right"' : "") + ">" + esc(c) + (i === 0 ? "</th>" : "</td>")).join("") + "</tr>").join("") + "</table>";
  const done = (msg) => { if (note) { note.textContent = msg; setTimeout(() => { note.textContent = ""; }, 3000); } };
  const select = () => { const r = document.createRange(); r.selectNode(tbl); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); done("Selected. Press Ctrl+C or Cmd+C to copy."); };
  const fallback = () => { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tsv).then(() => done("Copied as text. Paste into Excel or Sheets."), select); else select(); };
  try { if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([tsv], { type: "text/plain" }) })]).then(() => done("Copied. Paste into Word, Docs or Excel."), fallback); else fallback(); } catch (e) { fallback(); }
}

function renderPanel() {
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
  const P = document.getElementById("panel"), m = A.base.m, F = FORMS[S.form], O = S.existing ? S.opening || {} : {};
  const unit = "All amounts in US dollars. Projected, not audited.";
  const flows = A.base.flows;
  if (tab === "cash") { P.innerHTML = cashPanel(); drawChart(); }
  else if (tab === "is") {
    P.innerHTML = `<p class="lede">Revenue is recorded when it is earned and costs when they are used, whether or not cash has moved. ${unit}</p>` + viewPicker() + stmt("Projected income statement", [
      ...S.streams.map((st, i) => ({ l: "Revenue, " + st.name, v: flows[i].rev, cls: "sub" })),
      { l: "Revenue", v: m.rev, cls: "tot" },
      { l: "Memo. Discounts, returns and allowances already taken off", v: m.red, cls: "memo" },
      { l: "Product cost", v: neg(m.cogs), cls: "sub" }, { l: "Other direct costs", v: neg(m.cost), cls: "sub" }, { l: "Packing and shipping", v: neg(m.ship), cls: "sub" }, { l: "Payment and platform fees", v: neg(m.fees), cls: "sub" },
      { l: "Gross profit", v: m.grossProfit, cls: "tot" },
      { l: F.payroll ? "Salaries and wages, including owners" : "Salaries and wages", v: neg(m.wages), cls: "sub" },
      F.gp ? { l: "Guaranteed payments to members", v: neg(m.gp), cls: "sub" } : null,
      { l: "Payroll taxes, benefits and workers' compensation", v: neg(add(m.ptax, m.benefits, m.workcomp)), cls: "sub" },
      { l: "Contractors", v: neg(m.contractors), cls: "sub" }, { l: "Sales commissions", v: neg(m.comm), cls: "sub" }, { l: "Marketing", v: neg(m.mkt), cls: "sub" },
      { l: "Product development", v: neg(m.rd), cls: "sub" }, { l: "Start-up and pre-opening costs", v: neg(add(m.startup, m.preopen)), cls: "sub" },
      { l: "Rent and other fixed costs", v: neg(m.fixedCost), cls: "sub" }, { l: "Bad debts", v: neg(m.bad), cls: "sub" }, { l: "Depreciation and amortization", v: neg(add(m.dep, m.amort)), cls: "sub" },
      { l: "Operating profit", v: m.ebit, cls: "tot" },
      { l: "Interest and financing costs", v: neg(m.interest), cls: "sub" }, { l: "Grants and other income", v: m.otherInc, cls: "sub" },
      { l: "Profit before tax", v: m.pretax, cls: "tot" },
      { l: F.pass ? "Taxes and fees on the business" : "Income taxes, federal, state and local", v: neg(m.taxExp), cls: "sub" },
      { l: "Net income", v: m.ni, cls: "grand" },
      F.pass ? { l: "Memo. Owners' own tax on this profit, paid by them", v: m.ownerTax, cls: "memo" } : null,
      F.draw ? { l: "Memo. Owner pay taken as draws, not an expense", v: m.draws, cls: "memo" } : null
    ], "t-is");
  } else if (tab === "bs") {
    P.innerHTML = `<p class="lede">What the company owns and owes at the end of each period${S.existing ? ", starting from the balance sheet you entered" : ""}. Cash comes from the cash flow statement, and the check row confirms the two sides match. ${unit}</p>` + viewPicker() + stmt("Projected balance sheet", [
      { sec: "Assets" }, { l: "Cash", v: m.cash, bal: 1, cls: "sub" }, { l: "Owed by customers (receivables)", v: m.ar, bal: 1, cls: "sub" }, { l: "Earned but not yet billed", v: m.contractAsset, bal: 1, cls: "sub" },
      { l: "Inventory", v: m.inv, bal: 1, cls: "sub" }, { l: "Deposits paid to suppliers", v: m.deposits, bal: 1, cls: "sub" }, { l: "Prepaid expenses", v: m.prepaid, bal: 1, cls: "sub" },
      { l: "Security deposits", v: m.secCum, bal: 1, cls: "sub" }, { l: "Equipment, net of depreciation", v: add(m.equipGross, neg(m.accDep)), bal: 1, cls: "sub" }, { l: "Intangible assets, net of amortization", v: add(m.intanGross, neg(m.accAmort)), bal: 1, cls: "sub" },
      { l: "Total assets", v: m.assets, bal: 1, cls: "tot" },
      { sec: "Liabilities" }, { l: "Owed to suppliers (payables)", v: m.ap, bal: 1, cls: "sub" }, { l: "Sales tax collected, not yet paid", v: m.salesTax, bal: 1, cls: "sub" }, { l: "Taxes owed", v: m.taxPay, bal: 1, cls: "sub" },
      { l: "Paid by customers, not yet earned (deferred revenue)", v: m.deferred, bal: 1, cls: "sub" }, { l: "Line of credit", v: m.locBal, bal: 1, cls: "sub" },
      { l: "Loans due within 12 months", v: m.loanCur, bal: 1, cls: "sub" }, { l: "Loans due later", v: add(m.loanBal, neg(m.loanCur)), bal: 1, cls: "sub" },
      { l: "Revenue-based financing", v: m.rbfBal, bal: 1, cls: "sub" }, { l: "Convertible notes, with interest owed", v: add(m.noteBal, m.noteInt), bal: 1, cls: "sub" }, { l: "SAFEs, convert to shares at a priced round", v: m.safeBal, bal: 1, cls: "sub" },
      { l: "Total liabilities", v: m.liab, bal: 1, cls: "tot" },
      { sec: F.equity }, { l: F.paidIn, v: m.paidIn, bal: 1, cls: "sub" }, { l: F.draws + ", to date", v: neg(m.distCum), bal: 1, cls: "sub" }, { l: "Profits and losses to date", v: m.niCum, bal: 1, cls: "sub" },
      { l: "Total " + F.equity.toLowerCase(), v: m.equity, bal: 1, cls: "tot" }, { l: "Liabilities and " + F.equity.toLowerCase(), v: add(m.liab, m.equity), bal: 1, cls: "grand" },
      { l: "Check, assets minus liabilities and equity", v: m.check, bal: 1, cls: "chk", fmt: (v) => Math.abs(v) < 0.01 ? "0 ✓" : usd(v) }
    ], "t-bs");
  } else if (tab === "cf") {
    const openInv = S.existing ? S.streams.reduce((a, st) => a + (st.type === "product" ? (st.openingInventory || 0) : 0), 0) : 0;
    P.innerHTML = `<p class="lede">Why cash differs from profit. Stock bought ahead of sales, deposits and slow-paying customers use cash before any profit shows, while prepayments and pre-orders bring cash in early. ${unit}</p>` + viewPicker() + stmt("Projected cash flow statement", [
      { l: "Net income", v: m.ni }, { l: "Add back depreciation and amortization", v: add(m.dep, m.amort), cls: "sub" },
      { l: "Increase in receivables", v: neg(delta(m.ar, O.ar)), cls: "sub" }, { l: "Increase in earned but not yet billed", v: neg(delta(m.contractAsset)), cls: "sub" },
      { l: "Increase in inventory", v: neg(delta(m.inv, openInv)), cls: "sub" }, { l: "Increase in supplier deposits", v: neg(delta(m.deposits)), cls: "sub" },
      { l: "Increase in prepaid expenses", v: neg(delta(m.prepaid)), cls: "sub" }, { l: "Security deposits paid", v: neg(m.secDep), cls: "sub" },
      { l: "Increase in payables", v: delta(m.ap, O.ap), cls: "sub" }, { l: "Increase in sales tax owed", v: delta(m.salesTax), cls: "sub" }, { l: "Increase in taxes owed", v: delta(m.taxPay), cls: "sub" },
      { l: "Increase in deferred revenue", v: delta(m.deferred), cls: "sub" }, { l: "Interest added to convertible notes, not paid in cash", v: m.noteAccr, cls: "sub" },
      { l: "Cash from operations", v: m.cfo, cls: "tot" }, { l: "Equipment and intangibles bought", v: m.cfi, cls: "sub" }, { l: "Cash from investing", v: m.cfi, cls: "tot" },
      { l: "Owners' money", v: m.contrib, cls: "sub" }, { l: "Shares sold to investors, net of fees", v: m.equityIn, cls: "sub" }, { l: "SAFEs", v: m.safeIn, cls: "sub" }, { l: "Convertible notes", v: m.noteIn, cls: "sub" },
      { l: "Loans received", v: m.loanIn, cls: "sub" }, { l: "Loan principal repaid", v: neg(m.loanRepay), cls: "sub" }, { l: "Line of credit, net", v: add(m.locDraw, neg(m.locRepay)), cls: "sub" },
      { l: "Revenue-based financing, net", v: add(m.rbfIn, neg(m.rbfRepay)), cls: "sub" },
      F.draw ? { l: "Owner's draws", v: neg(m.draws), cls: "sub" } : null, F.pass ? { l: "Distributions for owners' taxes", v: neg(m.distTax), cls: "sub" } : null,
      { l: F.pass ? "Other distributions" : "Dividends", v: neg(m.distOther), cls: "sub" }, { l: "Cash from financing", v: m.cff, cls: "tot" },
      { l: "Change in cash", v: add(m.cfo, m.cfi, m.cff), cls: "tot" }, { l: "Cash at the end", v: m.cash, bal: 1, cls: "grand" }
    ], "t-cf");
  } else if (tab === "proj") P.innerHTML = projPanel();
  else if (tab === "own") P.innerHTML = ownPanel();
  else if (tab === "tax") P.innerHTML = taxPanel();
  else if (tab === "asm") P.innerHTML = asmPanel();
  else if (tab === "swing") P.innerHTML = swingPanel();
  const vs = document.getElementById("viewSel"); if (vs) vs.addEventListener("change", () => { view = vs.value; try { localStorage.setItem(KEY + "-view", view); } catch (e) { /* ignore */ } renderPanel(); });
  P.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => copyTable(b.dataset.copy)));
  P.querySelectorAll("[data-vc]").forEach(el => el.addEventListener("change", () => { let v = el.type === "number" ? +el.value : el.value; if (el.dataset.pct) v = v / 100; S.valuation[el.dataset.vc] = v; save(); A = E.analyze(S, STATES); renderPanel(); }));
}

/* ---------- cash ---------- */
function cashPanel() {
  const m = A.base.m, L = S.existing ? 1 : S.launchMonth;
  const pre = L > 1 ? `<p><b>Before the first sale.</b> The company spends ${usd(-sum(m.cfo, 0, L - 1) - sum(m.cfi, 0, L - 1))} on people, development, stock and equipment.</p>` : `<p><b>Year 1.</b> Cash from operations is ${usd(sum(m.cfo, 0, 12))}.</p>`;
  return `<p class="lede">Cash at the end of each month for five years. The dashed line keeps only the owners' money, which shows the gap outside money has to fill.</p>
  <div class="legend"><span><span class="k"></span>With your funding plan</span><span><span class="k b"></span>With the owners' money only</span></div><div class="chart-wrap" id="chartWrap"></div>
  <div class="callouts">${pre}<p><b>Money tied up at the peak.</b> Customers owe up to ${usd(Math.max(...m.ar))}, inventory and deposits reach ${usd(Math.max(...add(m.inv, m.deposits)))}.</p>
  <p><b>Year 5.</b> Revenue ${usd(sum(m.rev, 48, 60))}, operating profit ${usd(sum(m.ebit, 48, 60))}, cash at the end ${usd(m.cash[N - 1])}.</p></div>`;
}
function drawChart() {
  const wrap = document.getElementById("chartWrap"); if (!wrap) return;
  const a = A.base.m.cash, b = A.none.m.cash, W = 760, H = 300, pl = 64, pr = 16, pt = 14, pb = 34;
  let lo = Math.min(0, ...a, ...b), hi = Math.max(0, ...a, ...b);
  const span = hi - lo || 1, stepRaw = span / 5, mag = Math.pow(10, Math.floor(Math.log10(stepRaw))), step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= stepRaw);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const x = (t) => pl + (W - pl - pr) * t / (N - 1), yv = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
  let g = "";
  for (let v = lo; v <= hi + 1e-6; v += step) { const z = Math.abs(v) < 1e-6; g += `<line x1="${pl}" x2="${W - pr}" y1="${yv(v)}" y2="${yv(v)}" stroke="${z ? "var(--ink-2)" : "var(--rule)"}" stroke-width="${z ? 1.5 : 1}"/><text x="${pl - 8}" y="${yv(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${compact(v)}</text>`; }
  for (let yy = 0; yy <= 5; yy++) { const t = Math.min(N - 1, yy * 12); g += `<text x="${x(t)}" y="${H - 12}" text-anchor="${yy === 0 ? "start" : yy === 5 ? "end" : "middle"}" font-size="12" fill="var(--muted)">${monthName(t)}</text>`; }
  const buf = yv(S.cashBuffer);
  g += `<line x1="${pl}" x2="${W - pr}" y1="${buf}" y2="${buf}" stroke="var(--green)" stroke-width="1" stroke-dasharray="2 4"/><text x="${W - pr}" y="${buf - 5}" text-anchor="end" font-size="12" fill="var(--ink-2)">Buffer ${compact(S.cashBuffer)}</text>`;
  const path = (arr) => arr.map((v, t) => (t ? "L" : "M") + x(t).toFixed(1) + " " + yv(v).toFixed(1)).join(" ");
  g += `<path d="${path(b)}" fill="none" stroke="var(--line-b)" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" stroke-linecap="round"/><path d="${path(a)}" fill="none" stroke="var(--line-a)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  const lt = A.lowNone, lx = x(lt), ly = yv(b[lt]), left = lx > W * 0.6;
  g += `<ellipse cx="${lx}" cy="${ly}" rx="16" ry="11" fill="var(--hl)"/><circle cx="${lx}" cy="${ly}" r="4.5" fill="var(--line-b)" stroke="var(--panel)" stroke-width="2"/><text x="${lx + (left ? -22 : 22)}" y="${ly + 4}" text-anchor="${left ? "end" : "start"}" font-size="12.5" fill="var(--ink)" font-weight="600">Low point ${compact(b[lt])}, ${monthName(lt)}</text>`;
  g += `<circle cx="${x(N - 1)}" cy="${yv(a[N - 1])}" r="4.5" fill="var(--line-a)" stroke="var(--panel)" stroke-width="2"/><line id="xh" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="var(--ink-2)" stroke-width="1" visibility="hidden"/>`;
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly cash balance over five years, with the funding plan and with the owners' money only">${g}</svg><div class="tip" id="tip" hidden></div>`;
  const svg = wrap.querySelector("svg"), tip = wrap.querySelector("#tip"), xh = wrap.querySelector("#xh");
  svg.addEventListener("pointermove", (ev) => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, t = Math.max(0, Math.min(N - 1, Math.round((px - pl) / (W - pl - pr) * (N - 1))));
    xh.setAttribute("x1", x(t)); xh.setAttribute("x2", x(t)); xh.setAttribute("visibility", "visible");
    tip.hidden = false; tip.innerHTML = `<b>${monthName(t)}</b> (month ${t + 1})<br>With the plan ${usd(a[t])}<br>Owners' money only ${usd(b[t])}`;
    const lft = (x(t) / W) * r.width; tip.style.top = "8px"; tip.style.left = (lft > r.width / 2 ? lft - tip.offsetWidth - 10 : lft + 10) + "px";
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; xh.setAttribute("visibility", "hidden"); });
}

/* ---------- projections ---------- */
function breakevenRows() {
  const m = A.base.m;
  return [0, 1, 2, 3, 4].map(y => {
    const f = 12 * y, t = f + 12, rev = sum(m.rev, f, t);
    const variable = sum(m.cogs, f, t) + sum(m.cost, f, t) + sum(m.ship, f, t) + sum(m.fees, f, t) + sum(m.comm, f, t) + sum(m.bad, f, t);
    const fixed = sum(m.ebit, f, t) * -1 + rev - variable;
    const cmr = rev > 0 ? (rev - variable) / rev : 0, beRev = cmr > 0 ? fixed / 12 / cmr : Infinity;
    return { y, rev, avgRev: rev / 12, cmr, fixedM: fixed / 12, beRev, mos: rev > 0 && isFinite(beRev) ? (rev / 12 - beRev) / (rev / 12) : -Infinity };
  });
}
function projPanel() {
  const m = A.base.m, Y = [0, 1, 2, 3, 4], yh = Y.map(y => "Year " + (y + 1)), ys = (a, y) => sum(a, 12 * y, 12 * y + 12), ye = (a, y) => a[12 * y + 11];
  const fU = (v) => isFinite(v) ? nf0.format(Math.round(v)) : "&ndash;", flows = A.base.flows;
  const vol = [];
  S.streams.forEach((st, i) => {
    const v = flows[i].vol, nm = esc(st.name);
    const row = (l, a, end) => vol.push({ c: [nm + ", " + l, ...Y.map(y => fU(end ? ye(a, y) : ys(a, y)))] });
    if (st.type === "product") { if (st.dtc && st.dtc.on) { row("online orders", v.orders); row("online units", v.dtcUnits); } if (st.wholesale && st.wholesale.on) { row("store accounts at year end", v.accounts, true); row("store units", v.whUnits); } if (v.preUnits.some(x => x)) row("pre-order units delivered", v.preUnits); }
    else if (st.type === "subscription") { row("subscribers at year end", v.subs, true); row("new subscribers", v.newSubs); }
    else if (st.type === "marketplace") { row("active buyers at year end", v.buyers, true); row("orders", v.orders); vol.push({ c: [nm + ", order value through the marketplace", ...Y.map(y => usdCell(ys(v.gmv, y)))] }); }
    else if (st.type === "services") row("billable hours", v.hours);
    else if (st.type === "contracts") { row("contracts signed", v.newContracts); row("contracts in delivery at year end", v.active, true); }
    else if (st.type === "locations") row("locations open at year end", v.open, true);
    else if (st.type === "units") row("units", v.units);
    vol.push({ c: [nm + ", revenue", ...Y.map(y => usdCell(ys(flows[i].rev, y)))], cls: "sub" });
  });
  vol.push({ cls: "tot", c: ["Total revenue", ...Y.map(y => usdCell(ys(m.rev, y)))] }, { c: ["Growth on the year before", ...Y.map(y => y === 0 ? "&ndash;" : pct(ys(m.rev, y) / Math.max(1, ys(m.rev, y - 1)) - 1, 0))] });
  const be = breakevenRows();
  const bt = simpleTable("p-be", "Breakeven", ["", ...yh], [
    { c: ["Average monthly revenue", ...be.map(r => usdCell(r.avgRev))] }, { c: ["Contribution margin (revenue less costs that move with sales)", ...be.map(r => pct(r.cmr))] },
    { c: ["Average monthly fixed costs, including people and marketing", ...be.map(r => usdCell(r.fixedM))] }, { cls: "tot", c: ["Breakeven revenue per month", ...be.map(r => usdCell(r.beRev))] },
    { c: ["Margin of safety (how far sales are above breakeven)", ...be.map(r => isFinite(r.mos) ? `<span class="${r.mos < 0 ? "neg" : ""}">${pct(r.mos, 0)}</span>` : "&ndash;")] }
  ], `First month of operating profit that lasts at least three months, <b>${A.be >= 0 ? monthName(A.be) + " (month " + (A.be + 1) + ")" : "not within five years"}</b>. Same test for cash from operations, <b>${A.cfoPos >= 0 ? monthName(A.cfoPos) + " (month " + (A.cfoPos + 1) + ")" : "not within five years"}</b>.`);
  const ue = [];
  S.streams.forEach(st => {
    const nm = esc(st.name);
    if (st.type === "product" && st.dtc && st.dtc.on) {
      const d = st.dtc, c = st.price * (1 - (st.discountPct || 0)) * d.unitsPerOrder * (1 - d.returnsPct - d.feesPct) - st.unitCost * d.unitsPerOrder * (1 + (st.shrinkPct || 0)) - d.shipPerOrder, life = 1 + (d.lapseRate > 0 ? d.repeatRate / d.lapseRate : 0);
      ue.push({ c: [nm + ", contribution per online order", usdCell(c)] }, { c: [nm + ", lifetime contribution per customer", usdCell(c * life)] }, { c: [nm + ", cost to win a customer", usdCell(d.cac)] }, { cls: "tot", c: [nm + ", lifetime contribution per dollar to win a customer", d.cac > 0 ? (c * life / d.cac).toFixed(2) + "&times;" : "&ndash;"] }, { c: [nm + ", what a customer leaves you each month (contribution per order &times; reorders per month)", usdCell(c * (d.repeatRate || 0))] }, { cls: "tot", c: [nm + ", payback months (cost to win a customer &divide; what they leave each month)", d.cac > 0 && c * (d.repeatRate || 0) > 0 ? nf1.format(d.cac / (c * d.repeatRate)) : "&ndash;"] });
    }
    if (st.type === "product" && st.wholesale && st.wholesale.on) ue.push({ c: [nm + ", margin per store unit after allowances", usdCell(st.price * (1 - st.wholesale.retailMargin) * (1 - st.wholesale.allowancesPct) - st.unitCost)] });
    if (st.type === "subscription") {
      const c = st.price * (1 - (st.billing === "annual" ? st.annualDiscountPct : 0)) * (1 - st.feesPct - (st.commissionPct || 0)) - st.costPerSub, life = st.churn > 0 ? 1 / st.churn : Infinity;
      ue.push({ c: [nm + ", contribution per subscriber per month", usdCell(c)] }, { c: [nm + ", expected months a subscriber stays", isFinite(life) ? nf1.format(life) : "&ndash;"] }, { c: [nm + ", lifetime contribution", isFinite(life) ? usdCell(c * life) : "&ndash;"] },
        { c: [nm + ", cost to win a subscriber", usdCell(st.cac)] }, { cls: "tot", c: [nm + ", payback months (cost to win a subscriber &divide; contribution per month)", c > 0 && st.cac > 0 ? nf1.format(st.cac / c) : "&ndash;"] });
    }
    if (st.type === "marketplace") { const c = st.aov * (st.takeRate - st.paymentCostPct) * st.ordersPerBuyer, life = st.churn > 0 ? 1 / st.churn : Infinity; ue.push({ c: [nm + ", contribution per buyer per month", usdCell(c)] }, { c: [nm + ", lifetime contribution per buyer", isFinite(life) ? usdCell(c * life) : "&ndash;"] }, { c: [nm + ", cost to win a buyer", usdCell(st.cac)] }, { cls: "tot", c: [nm + ", payback months (cost to win a buyer &divide; contribution per month)", c > 0 && st.cac > 0 ? nf1.format(st.cac / c) : "&ndash;"] }); }
    if (st.type === "services") ue.push({ c: [nm + ", margin per billable hour", usdCell(st.rate * (1 - (st.discountPct || 0)) - st.costPerHour)] });
    if (st.type === "contracts") ue.push({ c: [nm + ", margin per contract", usdCell(st.value * (1 - st.costPct - (st.commissionPct || 0)))] });
    if (st.type === "locations") { const c = st.salesMature * (1 - st.costPct - st.feesPct) - st.laborPerMonth * 1.1 - st.rentPerMonth - st.otherPerMonth; ue.push({ c: [nm + ", contribution per mature location per month (wages with about 10% payroll costs)", usdCell(c)] }, { cls: "tot", c: [nm + ", months to repay the build-out", c > 0 ? nf1.format((st.buildOut + st.preOpening) / c) : "Never"] }); }
    if (st.type === "units") ue.push({ c: [nm + ", margin per unit", usdCell(st.price * (1 - st.feesPct) - st.costPerUnit)] });
  });
  const km = simpleTable("p-km", "Key measures", ["", ...yh], [
    { c: ["Gross margin", ...Y.map(y => pct(ys(m.grossProfit, y) / Math.max(1, ys(m.rev, y))))] }, { c: ["Operating margin", ...Y.map(y => { const r = ys(m.rev, y); return r > 0 ? pct(ys(m.ebit, y) / r) : "&ndash;"; })] },
    { c: ["Operating profit before depreciation and amortization (EBITDA)", ...Y.map(y => usdCell(ys(m.ebit, y) + ys(m.dep, y) + ys(m.amort, y)))] },
    { c: ["Average monthly cash burn", ...Y.map(y => { const n = sum(add(m.cfo, m.cfi), 12 * y, 12 * y + 12) / 12; return n < 0 ? usdCell(-n) : "&ndash;"; })] },
    { c: ["Headcount at year end", ...Y.map(y => nf0.format(m.headcount[12 * y + 11]))] }, { c: ["Revenue per person", ...Y.map(y => usdCell(ys(m.rev, y) / Math.max(1, m.headcount[12 * y + 11])))] },
    { c: ["Cash at year end", ...Y.map(y => usdCell(m.cash[12 * y + 11]))] }
  ]);
  const roles = S.roles.concat(...A.base.flows.map(o => o.roles));
  const ppl = simpleTable("p-ppl", "Personnel plan", ["Role", ...yh], roles.map(r => ({ c: [esc(r.name) + (r.owner ? " (owners)" : r.contractor ? " (contractors)" : ""), ...Y.map(y => r.start > 12 * y + 12 ? "&ndash;" : r.count + " &times; " + usd(r.salary * Math.pow(1 + S.raisePct, y)))] })));
  return `<p class="lede">The projections most business plans and lenders ask for. Each table copies into a plan.</p>${simpleTable("p-sales", "Sales forecast", ["", ...yh], vol)}${bt}${ue.length ? simpleTable("p-ue", "Unit economics, year 1 inputs", ["", "Value"], ue) : ""}${km}${ppl}`;
}

/* ---------- funding and valuation ---------- */
function ownPanel() {
  const m = A.base.m, none = A.none.m, lt = A.lowNone, cap = A.cap, F = FORMS[S.form], to = lt + 1;
  const nwc = m.inv[lt] + m.deposits[lt] + m.ar[lt] + m.contractAsset[lt] + m.prepaid[lt] + m.secCum[lt] - m.ap[lt] - m.deferred[lt] - m.salesTax[lt];
  const uses = [["Start-up and pre-opening costs", sum(m.startup, 0, to) + sum(m.preopen, 0, to)], ["Equipment and intangibles", sum(m.capex, 0, to)], ["Product development", sum(m.rd, 0, to)], ["Money tied up in stock, deposits and customer balances, net", nwc]];
  const used = uses.reduce((a, u) => a + u[1], 0), opLoss = -(sum(none.cfo, 0, to) + sum(none.cfi, 0, to)) - used;
  uses.push(["Other operating losses and interest", Math.max(0, opLoss)], ["Cash buffer", S.cashBuffer]);
  const totalUses = uses.reduce((a, u) => a + u[1], 0);
  const srcRows = S.sources.filter(s => !s.opening).map(s => [s.who + ", " + D.SRC[s.type].label.toLowerCase() + ", month " + s.month, s.type === "loc" ? 0 : s.amount, s.type === "loc" ? "credit limit " + usd(s.amount) : ""]);
  const totalSrc = srcRows.reduce((a, r) => a + r[1], 0), n = Math.max(uses.length, srcRows.length);
  const su = simpleTable("o-su", "Sources and uses of funds", ["Uses until the low point", "Amount", "Sources in the plan", "Amount"], Array.from({ length: n + 1 }, (_, i) => {
    if (i === n) return { cls: "tot", c: ["Total uses", usdCell(totalUses), "Total sources, before any credit line", usdCell(totalSrc)] };
    const u = uses[i], s = srcRows[i]; return { c: [u ? esc(u[0]) : "", u ? usdCell(u[1]) : "", s ? esc(s[0]) + (s[2] ? " (" + esc(s[2]) + ")" : "") : "", s ? (s[1] ? usdCell(s[1]) : "&ndash;") : ""] };
  }), `Uses run from month 1 to the lowest-cash month without outside money (${monthName(lt)}). Sources exceed uses by ${usd(totalSrc - totalUses)}${totalSrc - totalUses < 0 ? ", so the plan relies on the credit line or later sources" : ""}.`);
  let ct = "";
  if (F.units) {
    const rows = cap.holders.map(h => ({ c: [esc(h.name), nf0.format(Math.round(h.shares)), pct(h.shares / cap.total)] }));
    if (cap.pool > 0) rows.push({ c: ["Option pool for employees", nf0.format(Math.round(cap.pool)), pct(cap.pool / cap.total)] });
    rows.push({ cls: "tot", c: ["Total, fully diluted", nf0.format(Math.round(cap.total)), "100%"] });
    const evs = cap.events.map(e => `${esc(e.s.who)} in month ${e.s.month} at $${e.price.toFixed(4)} per ${F.units === "units" ? "unit" : "share"}, pre-money ${usd(e.preMoney)}, post-money ${usd(e.postMoney)}. Founders own ${pct(e.founderPct)} after it.`).join("<br>");
    ct = simpleTable("o-cap", "Ownership after the last priced round", ["Holder", F.units === "units" ? "Units" : "Shares", "Ownership"], rows, (evs || "No priced round in the plan, so SAFEs and notes have not converted.") + (cap.pending ? `<br>${cap.pending} SAFE or note not converted by month 60, so not shown.` : ""));
  } else ct = `<p class="lede" style="margin-top:14px">A sole proprietorship has no shares. Its owner holds the whole business.</p>`;
  const loans = S.sources.filter(s => s.type === "loan");
  const lt2 = loans.length ? simpleTable("o-loans", "Loans", ["Lender", "Amount", "Rate", "Term", "Monthly payment"], loans.map(s => ({ c: [esc(s.who) + (s.opening ? ", already borrowed" : ", month " + s.month), usdCell(s.amount), pct(s.rate, 2), s.term + " months" + (s.io ? ", " + s.io + " interest-only" : ""), usdCell(E.pmt(s.amount, s.rate / 12, Math.max(1, s.term - (s.io || 0))))] }))) : "";
  /* valuation */
  const V = S.valuation, vc = A.vc, rounds = cap.events;
  const inp = (k, l, v, o = {}) => `<label for="vc-${k}">${l}<input type="number" id="vc-${k}" data-vc="${k}" ${o.pct ? 'data-pct="1"' : ""} step="${o.step || 1}" min="0" value="${o.pct ? +(v * 100).toFixed(2) : v}"></label>`;
  const form = `<div class="vcform">${inp("investment", "Investment in this round ($)", V.investment, { step: 10000 })}
    <label for="vc-metric">Exit value based on<select id="vc-metric" data-vc="metric"><option value="revenue" ${V.metric !== "ebitda" ? "selected" : ""}>Revenue</option><option value="ebitda" ${V.metric === "ebitda" ? "selected" : ""}>EBITDA</option></select></label>
    ${inp("exitYear", "Using year", V.exitYear)}${inp("multiple", "Multiple from comparable sales", V.multiple, { step: 0.25 })}${inp("yearsToExit", "Years to exit", V.yearsToExit || V.exitYear)}
    <label for="vc-targetMode">Target return as<select id="vc-targetMode" data-vc="targetMode"><option value="multiple" ${V.targetMode !== "irr" ? "selected" : ""}>Multiple of money</option><option value="irr" ${V.targetMode === "irr" ? "selected" : ""}>Annual return</option></select></label>
    ${V.targetMode === "irr" ? inp("irr", "Annual return (%)", V.irr, { pct: 1 }) : inp("targetMultiple", "Multiple of money", V.targetMultiple, { step: 0.5 })}${inp("laterDilution", "Dilution from later rounds (%)", V.laterDilution, { pct: 1 })}</div><ul class="fhelp">${D.VC_HELP.map(([l, t]) => `<li><b>${esc(l)}.</b> ${esc(t)}</li>`).join("")}</ul>`;
  const grid = [0.5, 1, 1.5].map(f => ({ c: [((V.multiple || 0) * f).toFixed(2) + "&times;", ...[0.5, 1, 2].map(g => { const S2 = clone(S); S2.valuation.multiple = (V.multiple || 0) * f; if (S2.valuation.targetMode === "irr") S2.valuation.irr = (V.irr || 0) * g; else S2.valuation.targetMultiple = (V.targetMultiple || 0) * g; const r = E.vcMethod(S2, A); return usdCell(r.pre); })] }));
  const vt = simpleTable("o-vc", "Valuation by the venture capital method", ["", "Value"], [
    { c: ["Year " + (vc.y + 1) + " " + (V.metric === "ebitda" ? "EBITDA" : "revenue") + " in the plan", usdCell(vc.metric)] }, { c: ["Exit value at " + (V.multiple || 0) + "&times;", usdCell(vc.exit)] },
    { c: ["Return the investor needs (multiple of money)", nf1.format(vc.target) + "&times;"] }, { c: ["Investor's share needed at exit", pct(vc.ownExit)] }, { c: ["Share needed now, before later dilution", pct(vc.ownNow)] },
    { cls: "tot", c: ["Post-money valuation", usdCell(vc.post)] }, { cls: "tot", c: ["Pre-money valuation", usdCell(vc.pre)] },
    rounds.length ? { c: ["Pre-money of the first priced round in your plan", usdCell(rounds[0].preMoney)] } : null
  ], "The investor works back from a future sale price to the share it needs today. The exit value comes from your own projection, so the valuation is only as solid as the evidence behind it.");
  const gt = simpleTable("o-vcgrid", "Pre-money under other assumptions", ["Exit multiple", ...[0.5, 1, 2].map(g => (V.targetMode === "irr" ? "Return " + pct((V.irr || 0) * g, 0) + " a year" : "Target " + nf1.format((V.targetMultiple || 0) * g) + "&times;"))], grid);
  return `<p class="lede">Where the money comes from, what it pays for, who owns the company afterwards, and what an investor could pay. Angels and VC funds are investors. A SAFE, a convertible note and a priced round are the ways they invest.</p>${su}${ct}${lt2}<div class="tblhead"><h3>Valuation inputs</h3></div>${form}${vt}${gt}`;
}

/* ---------- taxes ---------- */
function taxPanel() {
  const Y = A.base.years, C = [0, 1, 2, 3, 4], F = FORMS[S.form], P = STATES[S.state];
  const row = (l, f, cls = "") => `<tr class="${cls}"><td>${esc(l)}</td>${C.map(y => `<td>${usdCell(f(Y[y]))}</td>`).join("")}</tr>`;
  const names = []; Y.forEach(r => r.stateLines.forEach(l => { if (!names.includes(l.name)) names.push(l.name); }));
  const stateRows = names.map(n => row(n, r => (r.stateLines.find(l => l.name === n) || { tax: 0 }).tax, "sub")).join("");
  let body = "";
  if (!F.pass) body = [`<tr class="sec"><td colspan="6">Federal</td></tr>`, row("Profit before tax on the books", r => r.bookPretax), row("New equipment expensed in full, less book depreciation", r => r.bonusAdj, "sub"),
    row("Start-up costs spread over 180 months", r => r.startAdj, "sub"), row("State and local taxes, deductible federally", r => -r.state, "sub"), row("Federal taxable income before losses", r => r.fedTI, "tot"),
    row("Past losses used (80% limit)", r => -r.fedNolUsed, "sub"), row("Losses still available at year end", r => r.fedNolEnd, "sub"), row("Federal tax at 21%", r => r.fed, "tot"),
    `<tr class="sec"><td colspan="6">${esc(P ? P.name : S.state)} and local</td></tr>`, row("State taxable income before the state's share and losses", r => r.stateIncome), stateRows, row("Total state and local", r => r.state, "tot"), row("Total taxes", r => r.entity, "grand")].join("");
  else body = [`<tr class="sec"><td colspan="6">Taxes and fees on the business</td></tr>`, stateRows || row("None in this state for this form", () => 0, "sub"), row("Total on the business", r => r.entity, "tot"),
    `<tr class="sec"><td colspan="6">Owners' taxes on business profit</td></tr>`, row("Profit passed to owners for tax" + (F.gp ? ", including guaranteed payments" : ""), r => r.ownerIncome), row("Past losses used", r => -r.ownerNolUsed, "sub"),
    F.se ? row("Self-employment tax", r => r.se, "sub") : "", row("Owners' income tax, federal and state", r => r.ownerIncomeTax, "sub"), row("Total owners' tax", r => r.ownerTotal, "tot"), row("Paid out to owners the next April for it", r => r.ownerTotal * (S.taxDistPct == null ? 1 : S.taxDistPct), "grand")].join("");
  const st = (s) => /^verified/i.test(s || "") ? '<span class="status v">verified</span>' : /not/i.test(s || "") ? '<span class="status n">not verified</span>' : '<span class="status s">secondary</span>';
  const fedR = D.FED_RULES.filter(r => !r[5] || r[5].split(" ").includes(S.form)).map(r => `<div class="rule"><span>${esc(r[0])}${st(r[4] === "v" ? "verified" : "")}</span><span class="v">${esc(r[1])}</span><span class="src">Source: <a href="${r[3]}" target="_blank" rel="noopener">${esc(r[2])}</a>. Checked October 14, 2026.</span></div>`).join("");
  const actName = { retailing: "retailing", wholesaling: "wholesaling", manufacturing: "manufacturing", service: "service" };
  const describe = (t) => t.classRates ? Object.entries(t.classRates).map(([c, r]) => actName[c] + " " + (r === "brackets" ? (t.brackets || []).map(([o, rr]) => pct(rr, 2) + (o ? " above " + usd(o) : "")).join(" or ") + " by last year's receipts" : pct(r, 3))).join(", ") + (t.classScheduled ? ". From " + t.classScheduled.map(([y, o]) => y + ", " + Object.entries(o).map(([c, r]) => actName[c] + " " + pct(r, 3)).join(", ")).join("; ").replace(/;/g, ".") : "") + (t.threshold ? ". No tax at or below " + usd(t.threshold) + ", and that amount is deducted above it" : "")
    : t.kind === "income" ? (t.brackets && t.brackets.length > 1 ? t.brackets.map(([o, r]) => pct(r, 2) + (o ? " above " + usd(o) : "")).join(", ") + (t.bracketMode === "flat" ? ", on the whole base" : "") : pct((t.brackets && t.brackets[0] ? t.brackets[0][1] : t.rate) || 0, 2)) + " of income" + (t.min ? ", at least " + usd(t.min) : "")
    : t.kind === "receipts" ? pct(t.rate || 0, 3) + " of receipts" + (t.threshold ? " above " + usd(t.threshold) : "") : t.kind === "margin" ? pct(t.rate || 0, 3) + " of 70% of receipts" + (t.threshold ? " when receipts pass " + usd(t.threshold) : "")
    : t.kind === "netWorth" ? pct(t.rate || 0, 3) + " of net worth" + (t.min ? ", at least " + usd(t.min) : "") : t.kind === "fixed" ? usd(t.min || 0) + " a year" : t.kind === "table" ? "By " + (t.tableBase || "receipts").replace("priorReceipts", "last year's receipts") + ", from " + usd((t.table || [[0, 0]])[0][1]) : t.kind === "surcharge" ? pct(t.rate || 0, 0) + " of " + t.pctOf : "";
  const stR = P ? (P.taxes || []).filter(t => (t.appliesTo || []).includes(S.form) && (t.level !== "local" || S.local)).map(t => `<div class="rule"><span>${esc(t.name)}${t.level === "local" && t.local ? ", " + esc(t.local) : ""}${st(t.status)}</span><span class="v">${esc(describe(t))}</span><span class="src">${t.note ? esc(t.note) + " " : ""}${t.source ? `Source: <a href="${esc(t.source)}" target="_blank" rel="noopener">${esc(t.source.replace(/^https?:\/\//, "").split("/")[0])}</a>.` : ""}</span></div>`).join("") : "";
  const pr = P && P.payroll ? `<div class="rule"><span>State unemployment insurance, new employer${st(P.payroll.status)}</span><span class="v">${pct(P.payroll.suiRate || 0, 3)} on the first ${usd(P.payroll.suiBase || 0)} per person</span></div>` + (P.payroll.other || []).map(o => `<div class="rule"><span>${esc(o.name)}${st(o.status)}</span><span class="v">${pct(o.rate || 0, 3)} of wages${o.cap ? " up to " + usd(o.cap) : ""}</span><span class="src">${esc(o.note || "")}</span></div>`).join("") : "";
  const conf = P && P.conform ? `<div class="rule"><span>Federal changes the state follows${st(P.conform.status)}</span><span class="v">Bonus depreciation ${P.conform.bonus ? "followed" : "not followed"}. Research costs ${P.conform.rd === "expense" ? "deducted when paid" : P.conform.rd === "amortize" ? "spread over " + (P.conform.rdMonths || 60) + " months" : "partly added back"}</span><span class="src">${esc(P.conform.note || "")}</span></div>` : "";
  const nm = P && P.notModeled && P.notModeled.length ? `<h3 style="margin-top:18px">${esc(P.name)} rules not in the model</h3><ul class="plain">${P.notModeled.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  return `<p class="lede">How the tax lines are worked out each model year for a ${esc(F.short.toLowerCase())} in ${esc(P ? P.name : S.state)}. Taxes for each year are booked at year end and paid four months later. ${F.pass ? "A pass-through business pays little tax itself. Its owners pay tax on its profit, so the company usually pays them distributions to cover it." : ""}</p>
  <div class="tblhead"><h3>Tax workings</h3>${copyBtn("t-tax")}</div><div class="scroll"><table class="st" id="t-tax"><thead><tr><th></th>${C.map(y => `<th>Year ${y + 1}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>
  <h3 style="margin-top:18px">Federal rules applied</h3><div class="rules">${fedR}</div>
  <h3 style="margin-top:18px">${esc(P ? P.name : S.state)} rules applied</h3><div class="rules">${stR || '<p class="lede">No state taxes for this legal form here.</p>'}${conf}${pr}</div>${nm}
  ${remotePanel()}
  <h3 style="margin-top:18px">What this tool leaves out</h3><ul class="plain">${D.LEFT_OUT.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
  ${sourcesSection()}`;
}
function remotePanel() {
  const RS = A.base.remote, NX = window.SALES_NEXUS, P = STATES[S.state], home = P ? P.name : S.state;
  const head = `<h3 style="margin-top:18px">Sales tax in other states</h3>`;
  if (!RS.loaded) return head + `<p class="lede">The other states' thresholds did not load, so this section is empty.</p>`;
  const h = S.homeShare == null ? 1 : S.homeShare;
  if (h >= 1 && !RS.listedSum) return head + `<p class="lede">All your sales are to customers in ${esc(home)}, so no other state's threshold is reached. If you sell to other states, lower the share of sales in ${esc(home)} under Your company.</p>`;
  const yr = (a, y) => a.slice(12 * y, 12 * y + 12).reduce((s, x) => s + x, 0);
  const listed = (S.otherStates || []).filter(r => r.state && r.state !== S.state).map(r => (NX.states.find(x => x.state === r.state) || { name: r.state }).name);
  const testable = RS.states.filter(x => x.R.salesThreshold != null || x.R.transactionThreshold != null);
  const due = testable.filter(x => x.from >= 0).sort((p, q) => p.from - q.from);
  const near = testable.filter(x => x.from < 0).sort((p, q) => q.peak - p.peak).slice(0, Math.max(0, 8 - due.length));
  const thrTxt = (R) => [R.salesThreshold != null ? usd(R.salesThreshold) + " in sales" : "", R.transactionThreshold != null ? nf0.format(R.transactionThreshold) + " sales" : ""].filter(Boolean).join(R.logic === "and" ? " and " : " or ");
  const countTxt = { gross: "all sales, exempt and resale included", retail: "retail sales", taxable: "taxable sales" };
  const perTxt = { calendar: "this or last calendar year", rolling12: "last 12 months", priorYear: "last calendar year" };
  const rows = due.concat(near).map(x => ({ c: [`<a href="${esc(x.R.sourceUrl)}" target="_blank" rel="noopener">${esc(x.R.name)}</a>`, esc(thrTxt(x.R)) + `<div class="unit">${esc(countTxt[(x.R.model || {}).counted] || "")}, ${esc(perTxt[(x.R.model || {}).period] || "")}</div>`, pct(x.share, 1),
    usdCell(yr(x.sales, 4)), x.from >= 0 ? `<b>${esc(monthName(x.from))}</b>` : (x.peak > 0 ? "Not reached, " + pct(x.peak, 0) + " of it at most" : "Not reached"), usdCell(x.tax.reduce((s, v) => s + v, 0)), x.R.registrationUrl ? `<a href="${esc(x.R.registrationUrl)}" target="_blank" rel="noopener">Register</a>` : ""] }));
  const spread = `${pct(1 - h, 0)} of your sales are outside ${esc(home)}. ${listed.length ? "You listed " + esc(listed.join(", ")) + ", and the rest" : "They"} are spread over the other states by population (Census Bureau estimates for 2025).${S.streams.some(s => s.type === "locations") ? " Sales at your own locations stay in " + esc(home) + "." : ""}`;
  const sum = due.length ? `<p class="lede"><b>You must register in ${due.length} other state${due.length === 1 ? "" : "s"}:</b> ${due.map(x => esc(x.R.name) + " from " + esc(monthName(x.from))).join(", ")}. From then on you charge that state's sales tax on taxable sales to its customers and file its returns, usually monthly, quarterly or yearly depending on how much tax you collect. Many states expect a return even for a period with no sales. Budget for sales tax software or an accountant under Fixed monthly costs.</p>` : `<p class="lede">With this plan no other state's threshold is reached in the five years.</p>`;
  const tbl = simpleTable("t-nexus", "States closest to or past their threshold", ["State", "Threshold a year", "Share of your sales", "Your sales there in year 5 ($)", "Must register and file from", "Tax collected over 5 years ($)", ""], rows,
    `Each state uses its own measuring period and start date, shown under the threshold and in the notes below. Where a state says to start right away, the model starts the next month. Tax collected uses the state's general rate only${S.salesTax && S.salesTax.on ? "" : ", and is zero because We collect sales tax is not ticked under Other costs"}. City and county rates add more in many states.`);
  const notes = due.filter(x => x.R.model && x.R.model.note).map(x => `<li><b>${esc(x.R.name)}.</b> ${esc(x.R.model.note)}</li>`).join("");
  return head + `<p class="lede">A state can require you to register, collect its sales tax and file returns once your sales to its customers pass a threshold, even with no office or staff there. ${spread} Thresholds were checked on each state's tax department website on ${esc(NX.asOf)}.</p>${sum}${tbl}${notes ? `<ul class="plain" style="margin-top:8px">${notes}</ul>` : ""}
  <p class="lede" style="margin-top:8px">Not in the model: city and county rates in other states, dropping a registration when sales fall, sales through a marketplace such as Amazon or Etsy that the marketplace taxes (some states leave these out of your threshold), and staff, inventory or an office in another state, which require registration there from the start.${RS.leftOut ? " Sales of services, software or other streams where sales tax does not apply are left out of the thresholds, although a few states, such as Texas and Washington, count them too." : ""}${RS.txnNote ? " Transaction counts are not estimated for hourly services, locations or other unit sales, so only the dollar test applies to them." : ""}</p>`;
}
function sourcesSection() {
  const SRC = window.SOURCES; if (!SRC) return "";
  const st = SRC.states[S.state], name = st ? st.name : S.state;
  const item = (x) => x.link === "broken" ? "" : `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>${x.agency ? ", " + esc(x.agency) : ""}${x.link === "blocked" ? ' <span class="status s">opens in a browser</span>' : ""}</li>`;
  const group = (title, list) => { const li = (list || []).map(item).join(""); return li ? `<h4 style="margin-top:12px">${esc(title)}</h4><ul class="plain">${li}</ul>` : ""; };
  const fedG = (g) => SRC.federal.filter(x => x.group === g);
  return `<h3 style="margin-top:22px">Official sources for ${esc(name)}</h3>
  <p class="lede" style="margin-top:4px">Government pages behind the rules above, and where to register. Links checked ${esc(SRC.asOf)}. They are starting points to confirm with a CPA, not filing instructions. <a href="resources.html#${esc(S.state)}" target="_blank" rel="noopener">See every state on the resources page.</a></p>
  ${st ? group("Start and register in " + name, st.register) + group(name + " taxes", st.taxes) + group(name + " payroll", st.payroll) : ""}
  ${group("Federal, start and register", fedG("Start and register"))}${group("Federal taxes", fedG("Taxes"))}${group("Federal payroll", fedG("Payroll"))}`;
}

/* ---------- assumptions ---------- */
function asmPanel() {
  const lab = { o: "Observed", e: "Estimated", u: "Unknown" }, rows = [];
  const fmt = (f, v) => f.t === "pct" ? pct(v || 0, 1) : (f.t === "usd" || f.t === "usd2") ? usd(v || 0) : f.t === "years" ? (v || []).map(x => f.isCount ? nf1.format(x) : usd(x)).join(", ") : f.t === "check" ? (v ? "Yes" : "No") : f.t === "select" ? ((f.opts || []).find(o => String(o[0]) === String(v)) || [0, v])[1] : esc(v);
  rows.push({ c: ["Legal form", esc(FORMS[S.form].label), "", ""] }, { c: ["State", esc((STATES[S.state] || {}).name || S.state), "", ""] }, { c: ["Share of sales in this state", pct(S.homeShare, 0), lab[evOf("homeShare", "u")], esc(D.G.homeShare[1])] });
  S.streams.forEach((st, i) => D.STREAM_FIELDS[st.type].forEach(f => {
    if (f.existing && !S.existing) return; const g = f.k.split(".")[0]; if (f.k.includes(".") && !f.k.endsWith(".on") && getP(st, g + ".on") === false) return;
    const evk = "s" + i + "." + f.k, gd = guideFor(f.k);
    rows.push({ c: [esc(st.name) + ", " + esc(f.label.toLowerCase()), fmt(f, getP(st, f.k)), D.EV_DEFAULT[f.k] ? lab[evOf(evk, D.EV_DEFAULT[f.k])] : "", gd && gd[1] ? esc(gd[1]) : ""] });
  }));
  rows.push({ c: ["People", esc(S.roles.map(r => `${r.name} ${r.count} × ${usd(r.salary)} from month ${r.start}`).join(", ")), lab[evOf("roles", "e")], esc(D.G.roles[1])] });
  rows.push({ c: ["Fixed costs", esc(S.fixed.map(r => `${r.name} ${usd(r.amount)} from month ${r.start}`).join(", ")), lab[evOf("fixed", "e")], esc(D.G.fixed[1])] });
  rows.push({ c: ["Equipment and intangibles", esc(S.assets.map(r => `${r.name} ${usd(r.amount)} in month ${r.month}`).join(", ") || "None"), lab[evOf("assets", "e")], esc(D.G.assets[1])] });
  rows.push({ c: ["Funding", esc(S.sources.map(s => `${s.who}, ${D.SRC[s.type].label.toLowerCase()}, ${usd(s.amount)}${s.opening ? " already borrowed" : " in month " + s.month}`).join(", ")), lab[evOf("sources", "u")], esc(D.G.sources[1])] });
  return `<p class="lede">Every input behind the statements, with its evidence label. Most business plans include this as the assumptions page.</p>` + simpleTable("t-asm", "Key assumptions", ["Assumption", "Value", "Evidence", "Where it should come from"], rows, "", "wrap");
}

/* ---------- what moves it ---------- */
function swingPanel() {
  const base = A.need, tests = [];
  S.streams.forEach((st, i) => {
    const nm = st.name;
    const add2 = (l, k, f, d) => tests.push({ l: nm + ", " + l, k: "s" + i + "." + k, f: (x) => f(x.streams[i]), d });
    if (st.price != null) add2("price", "price", s => s.price *= 0.8, "20% lower");
    if (st.rate != null) add2("hourly rate", "rate", s => s.rate *= 0.8, "20% lower");
    if (st.aov != null) add2("order value", "aov", s => s.aov *= 0.8, "20% lower");
    if (st.value != null) add2("contract value", "value", s => s.value *= 0.8, "20% lower");
    if (st.salesMature != null) add2("sales per location", "salesMature", s => s.salesMature *= 0.8, "20% lower");
    if (st.type === "product" && st.dtc && st.dtc.on) { add2("cost to win a customer", "dtc.cac", s => s.dtc.cac *= 1.2, "20% higher"); add2("reorders", "dtc.repeatRate", s => s.dtc.repeatRate *= 0.8, "20% lower"); }
    if (st.cac != null && st.type !== "product") add2("cost to win a customer", "cac", s => s.cac *= 1.2, "20% higher");
    if (st.churn != null) add2("customers lost each month", "churn", s => s.churn *= 1.2, "20% higher");
    if (st.unitCost != null) add2("landed cost", "unitCost", s => s.unitCost *= 1.2, "20% higher");
    if (st.type === "product" && st.wholesale && st.wholesale.on) add2("new store accounts", "wholesale.newAccounts", s => s.wholesale.newAccounts = s.wholesale.newAccounts.map(v => v * 0.8), "20% fewer");
    if (st.hours) add2("billable hours", "hours", s => s.hours = s.hours.map(v => v * 0.8), "20% fewer");
    if (st.newPerMonth) add2("contracts signed", "newPerMonth", s => s.newPerMonth = s.newPerMonth.map(v => v * 0.8), "20% fewer");
    if (st.unitsPerMonth) add2("units sold", "unitsPerMonth", s => s.unitsPerMonth = s.unitsPerMonth.map(v => v * 0.8), "20% fewer");
    if (st.rampMonths != null) add2("months to ramp up", "rampMonths", s => s.rampMonths += 3, "3 months longer");
    if (st.termsDays != null || (st.wholesale && st.wholesale.on)) add2("days customers take to pay", "termsDays", s => { if (s.wholesale) s.wholesale.termsDays += 30; else s.termsDays = (s.termsDays || 0) + 30; }, "30 days longer");
  });
  tests.push({ l: "Salaries", k: "roles", f: x => x.roles.forEach(r => r.salary *= 1.2), d: "20% higher" });
  if (!S.existing) tests.push({ l: "Month the first customer is served", k: "launchMonth", f: x => x.launchMonth += 3, d: "3 months later" });
  const res = tests.map(t => { const P = clone(S); t.f(P); return Object.assign(t, { delta: E.analyze(P, STATES).need - base }); }).sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta)).slice(0, 14);
  const max = Math.max(1, ...res.map(r => Math.abs(r.delta))), lab = { o: "observed", e: "estimated", u: "unknown" };
  return `<p class="lede">Each row changes one input against you and shows how much more outside money the plan would need. Test the top rows first, since they are the inputs most likely to change your decision.</p>
  <table class="swing"><tbody>${res.map(r => `<tr><td>${esc(r.l)}, ${esc(r.d)}</td><td class="barwrap"><div class="bar" style="width:${(100 * Math.abs(r.delta) / max).toFixed(1)}%;${r.delta < 0 ? "background:var(--green)" : ""}"></div></td><td class="num" style="text-align:right">${r.delta >= 0 ? "+" : "−"}$${nf0.format(Math.round(Math.abs(r.delta)))}</td><td class="num" style="color:var(--muted)">${lab[evOf(r.k, D.EV_DEFAULT[r.k.replace(/^s\d+\./, "")] || "e")] || ""}</td></tr>`).join("")}</tbody></table>`;
}

renderProc(); recalc();
window.__app = { get S() { return S; }, set S(v) { S = v; renderProc(); recalc(); }, analyze: () => E.analyze(S, STATES), STATES, recalc, renderProc };
})();
