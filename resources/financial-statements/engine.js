/* Startup financials engine, sample 3.
   Monthly model for 60 months. Pure functions of the model state S and the state tax parameters.
   Every balance sheet line has a matching flow, so the balance check holds without a plug. */
(function (global) {
"use strict";
const N = 60;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* Federal rules as of 2026-10-14 (sources in data.js RULE_LIST) */
const FED = {
  rate: 0.21, nolLimit: 0.80, ssRate: 0.062, ssBase: 184500, medicare: 0.0145, futa: 0.006, futaBase: 7000,
  seFactor: 0.9235, seSS: 0.124, seMed: 0.029, qbi: 0.20,
  startupImmediate: 5000, startupPhase: 50000, startupMonths: 180, bonus: 1.0
};
const FORMS = {
  c: { label: "C corporation, or an LLC taxed as one", short: "C corporation", payroll: true, pass: false, se: false, equity: "Shareholders' equity", paidIn: "Shares issued to founders and investors", draws: "Dividends paid", units: "shares" },
  s: { label: "S corporation, or an LLC taxed as one", short: "S corporation", payroll: true, pass: true, se: false, equity: "Shareholders' equity", paidIn: "Shares issued to owners", draws: "Distributions to owners", units: "shares" },
  mmllc: { label: "LLC with two or more members (taxed as a partnership)", short: "LLC, partnership", payroll: false, gp: true, pass: true, se: true, equity: "Members' capital", paidIn: "Members' contributions", draws: "Distributions to members", units: "units" },
  smllc: { label: "Single-member LLC", short: "Single-member LLC", payroll: false, draw: true, pass: true, se: true, equity: "Member's equity", paidIn: "Owner's contributions", draws: "Owner's draws", units: "units" },
  sp: { label: "Sole proprietorship", short: "Sole proprietorship", payroll: false, draw: true, pass: true, se: true, equity: "Owner's equity", paidIn: "Owner's contributions", draws: "Owner's draws", units: null }
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Z = () => new Array(N).fill(0);
const frac = (days, k) => clamp((days - 30 * k) / 30, 0, 1);
function lagBalance(series, days, t) { let b = 0; for (let k = 0; k <= Math.ceil(days / 30) + 1 && t - k >= 0; k++) b += series[t - k] * frac(days, k); return b; }
function tableFor(table, x) { for (const [cap, v] of table) if (x <= cap) return v; return table[table.length - 1][1]; }
function bracketsTax(br, x, mode) {
  if (!(x > 0) || !br || !br.length) return 0;
  if (mode === "flat") { let r = 0; for (const [over, rate] of br) if (x > over) r = rate; return x * r; }
  let tax = 0;
  for (let i = 0; i < br.length; i++) { const lo = br[i][0], hi = i + 1 < br.length ? br[i + 1][0] : Infinity; if (x > lo) tax += (Math.min(x, hi) - lo) * br[i][1]; }
  return tax;
}
const pmt = (P, r, n) => r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
const sum = (a, f, t) => { let s = 0; for (let i = f; i < t && i < N; i++) s += a[i]; return s; };
const seasonal = (st, t, startMonth) => { const s = st.seasonality; if (!s || s.length !== 12) return 1; const avg = s.reduce((a, b) => a + b, 0) / 12 || 1; return s[(startMonth - 1 + t) % 12] / avg; };
const parseMonths = (txt) => String(txt || "").split(/[^0-9]+/).map(Number).filter(n => n >= 1 && n <= N);

/* ---------- Revenue streams ---------- */
function streamFlows(S, st, idx, srcs) {
  const L = S.existing ? 1 : S.launchMonth, sm = S.startMonth || 1;
  const o = { rev: Z(), red: Z(), gross: Z(), cost: Z(), fees: Z(), ship: Z(), comm: Z(), mkt: Z(), bill: Z(), units: Z(), preopen: Z(), rent: Z(), other: Z(), capex: [], deposits: Z(),
    days: st.termsDays || 0, bd: st.badDebtPct || 0, taxable: !!st.salesTaxable, vol: {}, roles: [] };
  const y = (t) => Math.floor(t / 12);
  const grow = (base, rise, t) => base * Math.pow(1 + (rise || 0), y(t));
  if (st.type === "product") {
    const v = o.vol; v.orders = Z(); v.newCust = Z(); v.dtcUnits = Z(); v.accounts = Z(); v.whUnits = Z(); v.preUnits = Z();
    o.whRev = Z(); o.whBill = Z();
    let active = S.existing ? (st.startCustomers || 0) : 0, acc = S.existing ? (st.startAccounts || 0) : 0;
    const d = st.dtc || {}, w = st.wholesale || {};
    /* pre-orders attached to this stream */
    srcs.filter(s => s.type === "preorder" && (s.stream == null ? idx === firstProduct(S) : s.stream === idx)).forEach(s => {
      const tr = s.month - 1, td = Math.min(N - 1, Math.max(tr, L - 1));
      o.rev[td] += s.amount; o.gross[td] += s.amount; o.bill[tr] += s.amount; v.preUnits[td] += s.amount / grow(st.price, st.priceRise, td); o.fees[tr] += s.amount * (s.fee || 0);
      o.ship[td] += s.amount / grow(st.price, st.priceRise, td) / Math.max(1, d.unitsPerOrder || 1) * (d.shipPerOrder || 0);
    });
    for (let t = 0; t < N; t++) {
      const mo = t + 1, launched = mo >= L, price = grow(st.price, st.priceRise, t) * (1 - (st.discountPct || 0)), sea = seasonal(st, t, sm);
      if (d.on) {
        const mkt = launched ? (d.marketing[y(t)] || 0) : (mo >= L - 2 ? (d.prelaunchMarketing || 0) : 0);
        const cac = grow(d.cac, d.cacRise, t), nc = launched && cac > 0 ? mkt / cac * sea : 0, rep = launched ? active * (d.repeatRate || 0) * sea : 0;
        active = active * (1 - (d.lapseRate || 0)) + nc;
        const ord = nc + rep, u = ord * (d.unitsPerOrder || 1), g = u * price;
        o.mkt[t] += mkt; v.newCust[t] = nc; v.orders[t] = ord; v.dtcUnits[t] = u;
        o.gross[t] += u * grow(st.price, st.priceRise, t); o.red[t] += u * grow(st.price, st.priceRise, t) - g + g * (d.returnsPct || 0);
        const net = g * (1 - (d.returnsPct || 0)); o.rev[t] += net; o.bill[t] += net; o.fees[t] += g * (d.feesPct || 0); o.ship[t] += ord * (d.shipPerOrder || 0);
      }
      if (w.on) {
        acc = acc * (1 - (w.churn || 0)) + (mo >= w.start ? (w.newAccounts[y(t)] || 0) : 0);
        const su = acc * (w.unitsPerAccount || 0) * sea, wp = grow(st.price, st.priceRise, t) * (1 - (w.retailMargin || 0)), g = su * wp, net = g * (1 - (w.allowancesPct || 0));
        v.accounts[t] = acc; v.whUnits[t] = su;
        o.gross[t] += g; o.red[t] += g - net; o.whRev[t] = net; o.whBill[t] = net; o.bill[t] += net; o.comm[t] += net * (w.commissionPct || 0);
      }
      o.units[t] = v.dtcUnits[t] + v.whUnits[t] + v.preUnits[t];
    }
    /* wholesale is billed on credit terms, direct sales are paid at once */
    o.split = [{ rev: o.whRev, bill: o.whBill, days: w.termsDays || 0, bd: w.badDebtPct || 0 }];
    o.rev = o.rev.map((x, t) => x + o.whRev[t]);
    o.inventory = productInventory(S, st, o.units);
  } else if (st.type === "subscription") {
    const v = o.vol; v.subs = Z(); v.newSubs = Z();
    let active = S.existing ? (st.startSubs || 0) : 0;
    const annual = st.billing === "annual", ret = Math.pow(1 - (st.churn || 0), 12), cohorts = [];
    for (let t = 0; t < N; t++) {
      const mo = t + 1, launched = mo >= L, sea = seasonal(st, t, sm);
      const mkt = launched ? (st.marketing[y(t)] || 0) : 0, cac = grow(st.cac, st.cacRise, t);
      const ns = launched ? ((cac > 0 ? mkt / cac : 0) + (st.organic ? st.organic[y(t)] || 0 : 0)) * sea : 0;
      const pm = grow(st.price, st.priceRise, t);
      o.mkt[t] += mkt; v.newSubs[t] = ns;
      if (!annual) {
        active = active * (1 - (st.churn || 0)) + ns; v.subs[t] = active;
        o.rev[t] += active * pm; o.gross[t] += active * pm; o.bill[t] += active * pm;
      } else {
        if (t === 0 && active > 0) cohorts.push({ c: 0, n: active, open: true });
        if (ns > 0) cohorts.push({ c: t, n: ns });
        let subs = 0;
        cohorts.forEach(co => {
          if (co.open) { const n = co.n * Math.pow(1 - (st.churn || 0), t + 1); subs += n; o.rev[t] += n * pm; o.gross[t] += n * pm; o.bill[t] += n * pm; return; }
          const k = Math.floor((t - co.c) / 12), n = co.n * Math.pow(ret, k), yearly = grow(st.price, st.priceRise, co.c + 12 * k) * 12 * (1 - (st.annualDiscountPct || 0));
          if ((t - co.c) % 12 === 0) o.bill[t] += n * yearly;
          o.rev[t] += n * yearly / 12; o.gross[t] += n * grow(st.price, st.priceRise, co.c + 12 * k); subs += n;
        });
        o.red[t] += o.gross[t] - o.rev[t]; v.subs[t] = subs;
      }
      o.cost[t] += v.subs[t] * (st.costPerSub || 0); o.fees[t] += o.bill[t] * (st.feesPct || 0); o.comm[t] += o.rev[t] * (st.commissionPct || 0);
    }
  } else if (st.type === "marketplace") {
    const v = o.vol; v.buyers = Z(); v.orders = Z(); v.gmv = Z();
    let buyers = S.existing ? (st.startBuyers || 0) : 0;
    for (let t = 0; t < N; t++) {
      const mo = t + 1, launched = mo >= L, sea = seasonal(st, t, sm), mkt = launched ? (st.marketing[y(t)] || 0) : 0, cac = grow(st.cac, st.cacRise, t);
      buyers = buyers * (1 - (st.churn || 0)) + (launched && cac > 0 ? mkt / cac : 0) + (launched && st.organic ? st.organic[y(t)] || 0 : 0);
      const ord = buyers * (st.ordersPerBuyer || 0) * sea, gmv = ord * grow(st.aov, st.priceRise, t);
      const rev = st.reportGross ? gmv : gmv * (st.takeRate || 0);
      o.mkt[t] += mkt; v.buyers[t] = buyers; v.orders[t] = ord; v.gmv[t] = gmv;
      o.rev[t] += rev; o.gross[t] += rev; o.bill[t] += rev;
      o.cost[t] += gmv * (st.paymentCostPct || 0) + (st.reportGross ? gmv * (1 - (st.takeRate || 0)) : 0);
    }
  } else if (st.type === "services") {
    const v = o.vol; v.hours = Z();
    for (let t = 0; t < N; t++) {
      const mo = t + 1, launched = mo >= L, h = launched ? (st.hours[y(t)] || 0) * seasonal(st, t, sm) : 0, r = grow(st.rate, st.rateRise, t) * (1 - (st.discountPct || 0));
      v.hours[t] = h; o.rev[t] += h * r; o.gross[t] += h * grow(st.rate, st.rateRise, t); o.red[t] += h * grow(st.rate, st.rateRise, t) - h * r; o.bill[t] += h * r;
      o.cost[t] += h * (st.costPerHour || 0); o.mkt[t] += launched ? (st.marketing ? st.marketing[y(t)] || 0 : 0) : 0; o.comm[t] += h * r * (st.commissionPct || 0);
    }
  } else if (st.type === "contracts") {
    const v = o.vol; v.newContracts = Z(); v.active = Z();
    const D = Math.max(1, Math.round(st.duration || 12));
    for (let t = 0; t < N; t++) {
      const mo = t + 1;
      if (mo < Math.max(L, st.start || L)) continue;
      const n = (st.newPerMonth[y(t)] || 0) * seasonal(st, t, sm), V = grow(st.value, st.priceRise, t);
      v.newContracts[t] = n; o.comm[t] += n * V * (st.commissionPct || 0);
      for (let k = 0; k < D && t + k < N; k++) { o.rev[t + k] += n * V / D; o.gross[t + k] += n * V / D; v.active[t + k] += n; }
      if (st.billing === "upfront") o.bill[t] += n * V;
      else if (st.billing === "split") { o.bill[t] += n * V / 2; if (t + D - 1 < N) o.bill[t + D - 1] += n * V / 2; }
      else for (let k = 0; k < D && t + k < N; k++) o.bill[t + k] += n * V / D;
    }
    for (let t = 0; t < N; t++) { o.cost[t] += o.rev[t] * (st.costPct || 0); o.mkt[t] += (t + 1 >= L) ? (st.marketing ? st.marketing[y(t)] || 0 : 0) : 0; }
  } else if (st.type === "locations") {
    const v = o.vol; v.open = Z();
    const opens = parseMonths(st.opens);
    opens.forEach((om, j) => {
      const tb = Math.max(0, om - 2);
      o.capex.push({ name: (st.name || "Location") + " " + (j + 1) + " build-out", amount: st.buildOut || 0, month: tb + 1, life: st.buildOutLife || 120 });
      o.preopen[tb] += st.preOpening || 0; o.deposits[tb] += st.deposit || 0;
      if ((st.staff || 0) > 0 && (st.laborPerMonth || 0) > 0) o.roles.push({ name: (st.name || "Location") + " " + (j + 1) + " staff", count: st.staff, salary: st.laborPerMonth / st.staff, start: om, owner: false, contractor: false, location: true });
      for (let t = om - 1; t < N; t++) {
        const sea = seasonal(st, t, sm), ramp = Math.min(1, (t - om + 2) / Math.max(1, st.rampMonths || 1));
        const s = (st.salesMature || 0) * ramp * sea * Math.pow(1 + (st.priceRise || 0), y(t));
        o.rev[t] += s; o.gross[t] += s; o.bill[t] += s; o.cost[t] += s * (st.costPct || 0); o.fees[t] += s * (st.feesPct || 0);
        o.rent[t] += (st.rentPerMonth || 0) * Math.pow(1 + (S.inflation || 0), y(t)); o.other[t] += (st.otherPerMonth || 0) * Math.pow(1 + (S.inflation || 0), y(t)); v.open[t] += 1;
      }
    });
    for (let t = 0; t < N; t++) o.mkt[t] += (st.marketing ? st.marketing[y(t)] || 0 : 0) * (v.open[t] > 0 ? 1 : 0);
  } else if (st.type === "units") {
    const v = o.vol; v.units = Z();
    for (let t = 0; t < N; t++) {
      const mo = t + 1, launched = mo >= L, u = launched ? (st.unitsPerMonth[y(t)] || 0) * seasonal(st, t, sm) : 0, p = grow(st.price, st.priceRise, t);
      v.units[t] = u; o.rev[t] += u * p; o.gross[t] += u * p; o.bill[t] += u * p; o.cost[t] += u * (st.costPerUnit || 0); o.fees[t] += u * p * (st.feesPct || 0);
      o.mkt[t] += launched ? (st.marketing ? st.marketing[y(t)] || 0 : 0) : 0;
    }
  }
  return o;
}
const ACTIVITY_DEFAULT = { subscription: "retailing", marketplace: "service", services: "service", contracts: "service", locations: "retailing", units: "service" };
function firstProduct(S) { return S.streams.findIndex(s => s.type === "product"); }

function productInventory(S, st, units) {
  const inv = { cogs: Z(), inv: Z(), invUnits: Z(), depPaid: Z(), deposits: Z(), apNew: Z(), ap: Z(), recvCost: Z() };
  const shrink = st.shrinkPct || 0, uAt = (i) => units[Math.min(i, N - 1)] * (1 + shrink);
  let begU = 0, begV = 0;
  if (S.existing && st.openingInventory > 0) { begV = st.openingInventory; begU = st.openingInventory / Math.max(0.01, st.unitCost); }
  for (let t = 0; t < N; t++) {
    const c = Math.max(0, st.coverMonths || 0), whole = Math.floor(c);
    let target = 0; for (let j = 1; j <= whole; j++) target += uAt(t + j); target += (c - whole) * uAt(t + whole + 1);
    const need = units[t] * (1 + shrink), recv = Math.max(0, need + target - begU), cost = st.unitCost * Math.pow(1 + (st.costRise || 0), Math.floor(t / 12)), rc = recv * cost;
    const avail = begU + recv, avg = avail > 0 ? (begV + rc) / avail : cost, cogs = Math.min(need, avail) * avg;
    inv.recvCost[t] = rc; inv.cogs[t] = cogs;
    begU = avail - Math.min(need, avail); begV = begV + rc - cogs; if (Math.abs(begU) < 1e-9) { begU = 0; begV = 0; }
    inv.invUnits[t] = begU; inv.inv[t] = begV;
    inv.depPaid[Math.max(0, t - Math.round(st.leadMonths || 0))] += rc * (st.depositPct || 0);
    inv.apNew[t] = rc * (1 - (st.depositPct || 0));
  }
  let db = 0;
  for (let t = 0; t < N; t++) { db += inv.depPaid[t] - inv.recvCost[t] * (st.depositPct || 0); inv.deposits[t] = db; inv.ap[t] = lagBalance(inv.apNew, st.supplierDays || 0, t); }
  return inv;
}

/* ---------- State and local taxes ---------- */
const pctNorm = (x) => x == null ? null : (x > 1 ? x / 100 : x);
function nolCap(P, inc, calYear) {
  const n = (P && P.nol) || {};
  if (n.applicable === false) return 0;
  if (n.suspendThrough && calYear <= n.suspendThrough && n.suspendIncomeAtLeast && inc >= n.suspendIncomeAtLeast) return 0;
  let pctLim = pctNorm(n.limitPct);
  if (n.limitPctByYear) n.limitPctByYear.forEach(([yr, p]) => { if (calYear >= yr) pctLim = pctNorm(p); });
  let cap = inc * (pctLim == null ? 1 : pctLim);
  if (n.capDollars) cap = Math.min(cap, n.capDollars);
  return cap;
}
function rateFor(t, calYear) {
  let br = t.brackets && t.brackets.length ? t.brackets.map(b => b.slice()) : [[0, t.rate || 0]];
  if (t.scheduledRates) t.scheduledRates.forEach(([yr, r]) => { if (calYear >= yr) br = br.length === 1 ? [[0, r]] : br.map((b, i) => i === br.length - 1 ? [b[0], r] : b); });
  return br;
}
function stateTaxes(S, P, F, yr, ctx, STATES) {
  /* yr: { year, calYear, receipts, priorReceipts, stateIncome, entityIncome, netWorth, payroll, ownerPayY } */
  const out = [], owner = []; if (!P) return { total: 0, lines: out, ownerLines: owner };
  const share = S.homeShare == null ? 1 : S.homeShare, rs = yr.receipts * share;
  const locName = S.local && P.locals ? ((P.locals.find(l => l.id === S.local) || {}).name || "") : "";
  let pool = (P.taxes || []).filter(t => (t.appliesTo || []).includes(S.form) && (t.level !== "local" || (S.local && localMatch(P, t, S.local))));
  /* incorporated in Delaware while based elsewhere */
  if (S.incDE && S.state !== "DE" && STATES && STATES.DE) pool = pool.concat((STATES.DE.taxes || []).filter(t => t.incorporationTax && (t.appliesTo || []).includes(S.form)));
  pool = pool.filter(t => !(t.repealedFrom && yr.calYear >= t.repealedFrom));
  pool = pool.filter(t => !((t.receiptsThreshold != null && rs <= t.receiptsThreshold) || (t.receiptsBelow != null && rs >= t.receiptsBelow)));
  const byId = {};
  pool.filter(t => t.kind !== "surcharge").forEach(t => {
    let tax = 0;
    if (t.firstYearExempt && yr.year === 0 && !S.existing) tax = 0;
    else if (t.kind === "income") {
      if (t.ownerLevel) { if (F.pass) { const inc = Math.max(0, yr.ownerIncome || 0) * share; tax = bracketsTax(rateFor(t, yr.calYear), inc, t.bracketMode); owner.push({ id: t.id, name: t.name + (t.level === "local" && t.local ? ", " + t.local : ""), tax, status: t.status }); } return; }
      const inc = (S.form === "c" ? yr.stateIncome : yr.entityIncome + (t.addBackOwnerPay ? yr.ownerPayY : 0)) * share, p0 = ctx.nol[t.id] || 0;
      let use = 0, b = 0;
      if (inc < 0) ctx.nol[t.id] = p0 + (-inc);
      else { use = Math.min(p0, nolCap(P, inc, yr.calYear)); ctx.nol[t.id] = p0 - use; b = inc - use; }
      if (t.higherOf == null && t.min) tax = Math.max(bracketsTax(rateFor(t, yr.calYear), b, t.bracketMode), t.min);
      else tax = bracketsTax(rateFor(t, yr.calYear), b, t.bracketMode) + 0;
      if (t.min && t.higherOf == null) tax = Math.max(tax, t.min);
      ctx.nolUsed[t.id] = use;
    } else if (t.kind === "receipts" && t.classRates && yr.classReceipts) {
      /* rate by activity, with any threshold applied as a deduction spread across activities */
      const th = t.threshold || 0, total = rs, keep = total > 0 ? Math.max(0, total - th) / total : 0;
      const rates = Object.assign({}, t.classRates);
      (t.classScheduled || []).forEach(([yy, o]) => { if (yr.calYear >= yy) Object.assign(rates, o); });
      let svc = t.rate || 0;
      if (t.brackets && t.brackets.length) { const pick = t.bracketBase === "priorReceipts" ? yr.priorReceipts * share : total; svc = t.brackets[0][1]; t.brackets.forEach(([o, rr]) => { if (pick > o) svc = rr; }); }
      Object.entries(yr.classReceipts).forEach(([c, amt]) => { const rate = rates[c] === "brackets" ? svc : (rates[c] != null ? rates[c] : svc); tax += amt * share * keep * rate; });
      if (t.min && (!t.minOnlyAboveThreshold || total > th)) tax += t.min;
    } else if (t.kind === "receipts") {
      const r = t.base === "payroll" ? yr.payroll : rs, th = t.threshold || 0;
      if (t.brackets && t.brackets.length) { const pick = t.bracketBase === "priorReceipts" ? yr.priorReceipts * share : r; let rate = t.brackets[0][1]; t.brackets.forEach(([o, rr]) => { if (pick > o) rate = rr; }); tax = Math.max(0, r - th) * rate; }
      else tax = r > th ? (r - th) * (t.rate || 0) : 0;
      if (t.min && (!t.minOnlyAboveThreshold || r > th)) tax += t.min;
    }
    else if (t.kind === "margin") {
      if (yr.receipts > (t.threshold || 0)) { tax = rs * 0.7 * (t.rate || 0); if (t.ezRate && yr.receipts <= (t.ezMaxRevenue || Infinity)) tax = Math.min(tax, rs * t.ezRate); }
      tax = Math.max(tax, t.min || 0);
    }
    else if (t.kind === "netWorth") { tax = Math.max(Math.max(0, yr.netWorth - (t.threshold || 0)) * (t.rate || 0), t.min || 0); if (t.max) tax = Math.min(tax, t.max); }
    else if (t.kind === "fixed") tax = t.min || 0;
    else if (t.kind === "table") {
      const b = t.tableBase || "receipts", base = b === "receipts" ? rs : b === "priorReceipts" ? yr.priorReceipts * share : b === "income" ? Math.max(0, yr.stateIncome * share) : b === "netWorth" ? Math.max(0, yr.netWorth) : b === "payroll" ? yr.payroll : 0;
      tax = tableFor((t.table || []).map(([c, v]) => [c == null ? Infinity : c, v]), base);
    }
    if (t.max != null && t.kind !== "netWorth") tax = Math.min(tax, t.max);
    byId[t.id] = { t, tax };
  });
  Object.values(byId).forEach(x => { if (x.t.higherOf && byId[x.t.higherOf]) { const o = byId[x.t.higherOf]; o.tax = Math.max(o.tax, x.tax); x.merged = true; } });
  pool.filter(t => t.kind === "surcharge").forEach(t => { const b = byId[t.pctOf]; byId[t.id] = { t, tax: b ? b.tax * (t.rate || 0) : 0 }; });
  let total = 0;
  Object.values(byId).forEach(x => {
    if (x.merged) return;
    const passed = !!x.t.passedToCustomers;
    if (!passed) total += x.tax;
    out.push({ id: x.t.id, name: x.t.name + (x.t.level === "local" && x.t.local ? ", " + x.t.local : "") + (passed ? " (billed to customers, not a cost)" : ""), tax: passed ? 0 : x.tax, status: x.t.status, note: x.t.note, source: x.t.source });
  });
  return { total, lines: out, ownerLines: owner, locName };
}
function localMatch(P, t, localId) {
  const loc = (P.locals || []).find(l => l.id === localId); if (!loc) return false;
  if (t.localIds) return t.localIds.includes(localId);
  const tl = String(t.local || "").toLowerCase(), ln = String(loc.name || "").toLowerCase();
  return tl === ln || tl.includes(ln) || ln.includes(tl);
}
/* ---------- The model ---------- */
/* ---------- Sales tax in other states (economic nexus), added 2026-12-02 ----------
   Sales outside the home state go to the states the user lists, and the rest is spread over the
   other states by population. Location sales stay in the home state. Each state's threshold is
   tested on its own measuring period, and once it is met the business registers, files and
   collects that state's general rate on taxable sales into the state from the start month on.
   Goods count toward every state's threshold, and other streams only when sales tax applies to them.
   Local rates, deregistration, physical presence in other states and sales outside the US are not modeled. */
function remoteSales(S, flows) {
  const NX = global.SALES_NEXUS, sm = S.startMonth || 1, home = S.state;
  const h = Math.min(1, Math.max(0, S.homeShare == null ? 1 : S.homeShare));
  const parts = flows.map((o, i) => {
    const st = S.streams[i], v = o.vol || {}, wh = o.whBill || Z();
    const gmv = st.type === "marketplace" && !st.reportGross && v.gmv ? v.gmv : null;
    const retail = o.bill.map((b, t) => (gmv ? gmv[t] : b - wh[t]));
    let txn = null;
    if (st.type === "product") txn = { retail: v.orders || Z(), whole: v.accounts || Z() };
    else if (st.type === "subscription") txn = { retail: (v.subs || Z()).map(x => st.billing === "annual" ? x / 12 : x), whole: Z() };
    else if (st.type === "marketplace") txn = { retail: v.orders || Z(), whole: Z() };
    else if (st.type === "contracts") txn = { retail: v.newContracts || Z(), whole: Z() };
    return { local: st.type === "locations", counts: st.type === "product" || !!st.salesTaxable, taxable: !!st.salesTaxable, retail, whole: wh, txn };
  });
  const homeTax = Z(), remoteTax = Z();
  const rate = S.salesTax && S.salesTax.on ? (S.salesTax.rate || 0) : 0;
  parts.forEach(p => { if (p.taxable) for (let t = 0; t < N; t++) homeTax[t] += p.retail[t] * (p.local ? 1 : h) * rate; });
  if (!NX) return { loaded: false, homeTax, remoteTax, states: [], share: {} };
  /* where the sales outside the home state go */
  const listed = {}; (S.otherStates || []).forEach(r => { if (r.state && r.state !== home && NX.pop[r.state] != null) listed[r.state] = (listed[r.state] || 0) + Math.max(0, +r.pct || 0) / 100; });
  const listedSum = Object.values(listed).reduce((a, b) => a + b, 0), rest = Math.max(0, 1 - h - listedSum);
  const others = Object.keys(NX.pop).filter(k => k !== home && !(k in listed)), popSum = others.reduce((a, k) => a + NX.pop[k], 0) || 1;
  const share = {}; Object.keys(NX.pop).forEach(k => { if (k !== home) share[k] = (listed[k] || 0) + (k in listed ? 0 : rest * NX.pop[k] / popSum); });
  const tot = (sel) => { const a = Z(); parts.forEach(p => { if (p.local || !p.counts) return; const x = sel(p); if (x) for (let t = 0; t < N; t++) a[t] += x[t]; }); return a; };
  const allRetail = tot(p => p.retail), allWhole = tot(p => p.whole), taxRetail = tot(p => p.taxable ? p.retail : null);
  const txRetail = tot(p => p.txn ? p.txn.retail : null), txWhole = tot(p => p.txn ? p.txn.whole : null);
  const calY = (t) => Math.floor((sm - 1 + t) / 12);
  const states = [];
  NX.states.forEach(R => {
    if (R.state === home || !(share[R.state] > 0)) return;
    const f = share[R.state], cnt = (R.model && R.model.counted) || R.salesCounted, counted = cnt === "gross" ? allRetail.map((x, t) => x + allWhole[t]) : cnt === "taxable" ? taxRetail : allRetail;
    const sales = counted.map(x => x * f), txns = (cnt === "gross" ? txRetail.map((x, t) => x + txWhole[t]) : txRetail).map(x => x * f);
    const thr = R.salesThreshold, tt = R.transactionThreshold, testable = thr != null || tt != null;
    const meets = (s, n) => { const a = thr != null && s >= thr, b = tt != null && n >= tt; return R.logic === "and" && thr != null && tt != null ? a && b : a || b; };
    /* each state's measuring period and start date, as read from its official wording (R.model) */
    const M = R.model || { period: "calendar", delay: 1, qEnds: null, nextYearMonth: 0 };
    let from = -1, peak = 0, cumS = 0, cumN = 0;
    if (testable && S.existing && (S.opening || {}).priorRevenue > 0 && thr != null && R.logic !== "and" && S.opening.priorRevenue * f >= thr) from = 0;
    for (let t = 0; t < N && from < 0; t++) {
      const calM = ((sm - 1 + t) % 12) + 1;
      if (M.period === "rolling12") { cumS = 0; cumN = 0; for (let j = Math.max(0, t - 11); j <= t; j++) { cumS += sales[j]; cumN += txns[j]; } }
      else { if (t > 0 && calY(t) !== calY(t - 1)) { cumS = 0; cumN = 0; } cumS += sales[t]; cumN += txns[t]; }
      if (thr) peak = Math.max(peak, cumS / thr);
      if (!testable || (M.qEnds && !M.qEnds.includes(calM)) || !meets(cumS, cumN)) continue;
      if (M.period === "priorYear") { let k = t + 1; while (k < N && calY(k) === calY(t)) k++; from = k + (M.nextYearMonth || 0); }
      else from = t + (M.delay || 0);
    }
    for (let t = Math.max(0, from); from >= 0 && t < N; t++) { /* keep the peak current after the start, for the table */
      const s = M.period === "rolling12" ? sales.slice(Math.max(0, t - 11), t + 1).reduce((x, y) => x + y, 0) : sales.filter((_, j) => calY(j) === calY(t)).reduce((x, y) => x + y, 0);
      if (thr) peak = Math.max(peak, s / thr);
    }
    if (from >= N) from = N;
    const tax = Z();
    if (from >= 0 && from < N && R.hasStateSalesTax && R.stateRate && S.salesTax && S.salesTax.on) for (let t = from; t < N; t++) { tax[t] = taxRetail[t] * f * R.stateRate; remoteTax[t] += tax[t]; }
    states.push({ R, share: f, sales, txns, tax, from: from >= N ? -1 : from, peak });
  });
  return { loaded: true, homeTax, remoteTax, states, share, listedSum, rest, over: h + listedSum > 1.0001, txnNote: parts.some(p => !p.local && p.counts && !p.txn), leftOut: parts.some(p => !p.local && !p.counts) };
}
function runModel(S, STATES, opt = {}) {
  const F = FORMS[S.form] || FORMS.c, P = STATES ? STATES[S.state] : null;
  const sm = S.startMonth || 1, L = S.existing ? 1 : S.launchMonth;
  const srcs = (S.sources || []).filter(s => !(opt.noOutside && s.type !== "contribution" && !s.opening)).map(s => Object.assign({}, s, { month: s.opening ? 0 : Math.max(1, Math.round(s.month || 1)) }));
  const keys = ["rev", "red", "gross", "cost", "cogs", "fees", "ship", "comm", "mkt", "bad", "bill", "preopen", "rentLoc", "otherLoc", "wages", "gp", "draws", "ptax", "benefits", "contractors", "statePayroll", "workcomp",
    "rd", "startup", "fixedCost", "prepaidPay", "prepaid", "secDep", "capex", "dep", "amort", "grossProfit", "ebit", "interest", "otherInc", "pretax", "taxExp", "ni", "contrib", "equityIn", "safeIn", "noteIn",
    "loanIn", "loanRepay", "locDraw", "locRepay", "rbfIn", "rbfRepay", "distTax", "distOther", "deferred", "contractAsset", "ar", "inv", "deposits", "ap", "salesTax", "cfo", "cfi", "cff", "cash",
    "equipGross", "accDep", "intanGross", "accAmort", "paidIn", "distCum", "niCum", "safeBal", "noteBal", "noteInt", "noteAccr", "loanBal", "loanCur", "locBal", "rbfBal", "taxPay", "assets", "liab",
    "equity", "check", "headcount", "ownerTax", "convert", "units", "openAR", "openAP"];
  const m = {}; keys.forEach(k => m[k] = Z());
  /* streams */
  const flows = S.streams.map((st, i) => streamFlows(S, st, i, srcs));
  const assets = (S.assets || []).map(a => Object.assign({}, a));
  flows.forEach(o => o.capex.forEach(c => assets.push(Object.assign({ kind: "equipment" }, c))));
  const arParts = [], classRev = { retailing: Z(), wholesaling: Z(), manufacturing: Z(), service: Z() };
  /* sales tax collected: the home state on its share of taxable sales, other states once their thresholds are met */
  const RS = remoteSales(S, flows); for (let t = 0; t < N; t++) m.salesTax[t] += RS.homeTax[t] + RS.remoteTax[t];
  flows.forEach((o, i) => {
    const st = S.streams[i];
    for (let t = 0; t < N; t++) {
      m.rev[t] += o.rev[t]; m.red[t] += o.red[t]; m.gross[t] += o.gross[t]; m.cost[t] += o.cost[t]; m.fees[t] += o.fees[t]; m.ship[t] += o.ship[t]; m.comm[t] += o.comm[t]; m.mkt[t] += o.mkt[t];
      m.preopen[t] += o.preopen[t]; m.rentLoc[t] += o.rent[t]; m.otherLoc[t] += o.other[t]; m.secDep[t] += o.deposits[t]; m.units[t] += o.units[t];
      if (o.inventory) { m.cogs[t] += o.inventory.cogs[t]; m.inv[t] += o.inventory.inv[t]; m.deposits[t] += o.inventory.deposits[t]; m.ap[t] += o.inventory.ap[t]; }
    }
    /* billing, receivables, deferred revenue and contract assets */
    const parts = o.split ? o.split.concat([{ rev: o.rev.map((x, t) => x - o.split.reduce((a, p) => a + p.rev[t], 0)), bill: o.bill.map((x, t) => x - o.split.reduce((a, p) => a + p.bill[t], 0)), days: 0, bd: 0 }]) : [{ rev: o.rev, bill: o.bill, days: o.days, bd: o.bd }];
    parts.forEach(p => {
      let cumB = 0, cumR = 0; const coll = p.bill.map(b => b * (1 - p.bd));
      for (let t = 0; t < N; t++) {
        cumB += p.bill[t]; cumR += p.rev[t];
        const diff = cumB - cumR; if (diff > 0) m.deferred[t] += diff; else m.contractAsset[t] += -diff;
        m.bad[t] += p.bill[t] * p.bd; m.ar[t] += lagBalance(coll, p.days, t); m.bill[t] += p.bill[t];
      }
    });
    /* receipts by activity, for gross receipts taxes that tax activities at different rates */
    for (let t = 0; t < N; t++) {
      if (st.type === "product") { const wh = o.whRev ? o.whRev[t] : 0; classRev[st.activity || "retailing"][t] += o.rev[t] - wh; classRev[st.storeActivity || "wholesaling"][t] += wh; }
      else classRev[st.activity || ACTIVITY_DEFAULT[st.type] || "service"][t] += o.rev[t];
    }
  });
  /* opening balances for an existing business */
  const O = S.existing ? (S.opening || {}) : {};
  if (S.existing) {
    if (O.equipNet > 0) assets.push({ name: "Equipment owned at the start", amount: O.equipNet, month: 0, life: Math.max(1, O.equipLife || 36), kind: "equipment", opening: true });
  }
  /* people (including location staff) */
  const roles = S.roles.concat(...flows.map(o => o.roles));
  const ytd = roles.map(() => 0), qPay = {}, owners = Math.max(1, S.roles.filter(r => r.owner).reduce((a, r) => a + r.count, 0));
  const pr = P && P.payroll ? P.payroll : { suiBase: 7000, suiRate: 0.027, other: [] };
  const prepaidExp = Z(), thrYtd = {};
  for (let t = 0; t < N; t++) {
    const mo = t + 1, y = Math.floor(t / 12), calM = (sm - 1 + t) % 12;
    if (calM === 0 || t === 0) ytd.fill(0);
    let wages = 0, ptax = 0, ben = 0, heads = 0, ownerPay = 0, contr = 0, spay = 0;
    roles.forEach((r, i) => {
      if (mo < r.start || r.count <= 0) return;
      const sal = r.salary * Math.pow(1 + (S.raisePct || 0), y), n = r.count, b = (S.benefits || 0) * Math.pow(1 + (S.inflation || 0), y) * n;
      heads += n;
      if (r.contractor) { contr += sal * n; return; }
      if (r.owner && !F.payroll) { ownerPay += sal * n + b; return; }
      const cap = (base) => Math.min(sal, Math.max(0, base - ytd[i]));
      ptax += (cap(FED.ssBase) * FED.ssRate + cap(FED.futaBase) * FED.futa + cap(pr.suiBase || 0) * (pr.suiRate || 0) + sal * FED.medicare) * n;
      (pr.other || []).forEach(p => {
        if (p.local && !(S.local && P && (P.locals || []).some(l => l.id === S.local && String(l.name).toLowerCase().includes(String(p.local).toLowerCase())))) return;
        const calYear = S.startYear + Math.floor((sm - 1 + t) / 12); if (p.startYear && calYear < p.startYear) return;
        if (p.annualThreshold) return; /* handled on total payroll below */
        spay += (p.cap ? cap(p.cap) : sal) * (p.rate || 0) * n;
      });
      wages += sal * n; ben += b; ytd[i] += sal;
    });
    (pr.other || []).filter(p => p.annualThreshold).forEach(p => { if (calM === 0 || t === 0) thrYtd[p.name] = 0; const before = thrYtd[p.name] || 0, after = before + wages; spay += Math.max(0, after - Math.max(before, p.annualThreshold)) * (p.rate || 0); thrYtd[p.name] = after; });
    m.wages[t] = wages; m.ptax[t] = ptax + spay; m.statePayroll[t] = spay; m.benefits[t] = ben; m.headcount[t] = heads; m.contractors[t] = contr;
    m.workcomp[t] = wages * (S.workersCompPct || 0);
    if (F.gp) m.gp[t] = ownerPay; else if (F.draw) m.draws[t] = ownerPay;
    const q = Math.floor(t / 3); qPay[q] = (qPay[q] || 0) + wages;
    m.rd[t] = mo <= (S.rdMonths || 0) ? (S.rdMonthly || 0) : 0;
    m.startup[t] = mo === 1 && !S.existing ? (S.startupCosts || 0) : 0;
    (S.fixed || []).forEach(f => {
      if (mo < f.start) return;
      const amt = f.amount * Math.pow(1 + (S.inflation || 0), y);
      if (!f.prepaid) { m.fixedCost[t] += amt; return; }
      if ((mo - f.start) % 12 === 0) { const k = Math.min(12, N - t); m.prepaidPay[t] += amt * k; for (let j = 0; j < k; j++) prepaidExp[t + j] += amt; }
    });
    m.fixedCost[t] += prepaidExp[t];
    m.fixedCost[t] += m.rentLoc[t] + m.otherLoc[t];
    if (mo === (S.secDepositMonth || 1)) m.secDep[t] += S.secDeposit || 0;
  }
  /* prepaid balance: paid ahead less used */
  { let bal = 0; for (let t = 0; t < N; t++) { bal += m.prepaidPay[t] - prepaidExp[t]; m.prepaid[t] = bal; } }
  /* assets: equipment and intangibles */
  const depOpen = Z();
  assets.forEach(a => {
    const em = a.opening ? 1 : Math.max(1, Math.round(a.month)), life = Math.max(1, Math.round(a.life || 36)), key = a.kind === "intangible" ? "amort" : "dep";
    if (!a.opening) m.capex[em - 1] += a.amount;
    for (let mo = em; mo < em + life && mo <= N; mo++) { m[key][mo - 1] += a.amount / life; if (a.opening) depOpen[mo - 1] += a.amount / life; }
  });
  const assetsOpening = assets.filter(a => a.opening).reduce((x, a) => x + a.amount, 0);
  for (let t = 0; t < N; t++) {
    m.grossProfit[t] = m.rev[t] - m.cogs[t] - m.cost[t] - m.ship[t] - m.fees[t];
    m.ebit[t] = m.grossProfit[t] - m.wages[t] - m.gp[t] - m.ptax[t] - m.benefits[t] - m.workcomp[t] - m.contractors[t] - m.comm[t] - m.mkt[t] - m.rd[t] - m.startup[t] - m.preopen[t] - m.fixedCost[t] - m.bad[t] - m.dep[t] - m.amort[t];
  }
  /* financing */
  const loans = srcs.filter(s => s.type === "loan").map(s => ({ s, bal: s.month === 0 ? s.amount : 0 }));
  const notes = srcs.filter(s => s.type === "note").map(s => ({ s, bal: 0, acc: 0, done: false }));
  const safes = srcs.filter(s => s.type === "safe").map(s => ({ s, bal: 0, done: false }));
  const rbfs = srcs.filter(s => s.type === "rbf").map(s => ({ s, bal: 0, paid: 0, cap: 0 }));
  const locs = srcs.filter(s => s.type === "loc");
  const rounds = srcs.filter(s => s.type === "equity" || s.type === "ecf").sort((a, b) => a.month - b.month);
  const lim = locs.reduce((a, s) => a + s.amount, 0), locRate = locs.length ? locs[0].rate : 0, locFrom = locs.length ? Math.min(...locs.map(s => s.month)) : 99;
  /* opening balance sheet */
  const openLoans = loans.reduce((a, o) => a + o.bal, 0);
  let cash = O.cash || 0, locBal = 0, taxPay = 0;
  const openAssets = (O.cash || 0) + (O.ar || 0) + (S.streams.reduce((a, st) => a + (st.type === "product" && S.existing ? (st.openingInventory || 0) : 0), 0)) + assetsOpening;
  const openLiab = (O.ap || 0) + openLoans;
  const openEquity = openAssets - openLiab, openPaidIn = S.existing ? (O.paidIn != null ? O.paidIn : openEquity) : 0;
  let paidIn = openPaidIn, distCum = 0, niCum = S.existing ? openEquity - openPaidIn : 0, eqG = 0, accD = 0, inG = 0, accA = 0;
  const C = S.existing ? 0 : (S.startupCosts || 0), immediate = Math.max(0, FED.startupImmediate - Math.max(0, C - FED.startupPhase)), rest = C - Math.min(C, immediate);
  const ctx = { nol: {}, nolUsed: {} };
  let fedNol = S.existing ? (O.fedNol || 0) : 0, ownerNol = S.existing ? (O.ownerNol || 0) : 0, prevRec = S.existing ? (O.priorRevenue || 0) : 0;
  if (S.existing && O.stateNol) (P ? P.taxes || [] : []).forEach(t => { if (t.kind === "income") ctx.nol[t.id] = O.stateNol; });
  const pending = {}, years = [];
  const openAR = S.existing ? (O.ar || 0) : 0, openAP = S.existing ? (O.ap || 0) : 0;
  for (let t = 0; t < N; t++) {
    const mo = t + 1, y = Math.floor(t / 12);
    let interest = locBal * locRate / 12;
    loans.forEach(o => interest += o.bal * o.s.rate / 12);
    let noteAccr = 0; notes.forEach(o => { if (!o.done && o.bal > 0) { const a = o.bal * o.s.rate / 12; o.acc += a; noteAccr += a; } });
    interest += noteAccr;
    let contrib = 0, eqIn = 0, safeIn = 0, noteIn = 0, loanIn = 0, loanRepay = 0, rbfIn = 0, rbfRepay = 0, other = 0;
    srcs.forEach(s => { if (s.month !== mo) return; if (s.type === "contribution") contrib += s.amount; else if (s.type === "grant") other += s.amount; });
    loans.forEach(o => {
      const s = o.s; if (mo === s.month) { o.bal += s.amount; loanIn += s.amount; }
      const k = mo - s.month;
      if (k >= 1 && o.bal > 1e-9 && k > (s.io || 0)) { const n = Math.max(1, s.term - (s.io || 0)), pay = pmt(s.amount, s.rate / 12, n), pr2 = Math.min(o.bal, pay - o.bal * s.rate / 12); o.bal -= pr2; loanRepay += pr2; }
    });
    notes.forEach(o => { if (mo === o.s.month) { o.bal += o.s.amount; noteIn += o.s.amount; } });
    safes.forEach(o => { if (mo === o.s.month) { o.bal += o.s.amount; safeIn += o.s.amount; } });
    rbfs.forEach(o => {
      const s = o.s; if (mo === s.month) { o.bal += s.amount; rbfIn += s.amount; o.cap = s.amount * s.multiple; }
      if (mo > s.month && o.paid < o.cap - 1e-9) { const pay = Math.min(o.cap - o.paid, m.rev[t] * s.share); o.paid += pay; const p2 = pay / s.multiple; o.bal = Math.max(0, o.bal - p2); rbfRepay += p2; interest += pay - p2; }
    });
    let conv = 0;
    rounds.forEach(r => {
      if (r.month !== mo) return;
      eqIn += r.amount * (1 - (r.type === "ecf" ? (r.fee || 0) : 0));
      safes.forEach(o => { if (!o.done && o.bal > 0 && o.s.month < mo) { conv += o.bal; o.bal = 0; o.done = true; } });
      notes.forEach(o => { if (!o.done && o.bal > 0 && o.s.month < mo) { conv += o.bal + o.acc; o.bal = 0; o.acc = 0; o.done = true; } });
    });
    m.interest[t] = interest; m.otherInc[t] = other; m.convert[t] = conv; m.noteAccr[t] = noteAccr;
    m.pretax[t] = m.ebit[t] - interest + other;
    /* year-end taxes */
    let taxExp = 0, ownerTax = 0;
    if (t % 12 === 11) {
      const span = (k) => sum(m[k], 12 * y, 12 * y + 12);
      const r = { y, label: yearLabel(S, y), revenue: span("rev"), bookPretax: span("pretax"), depY: span("dep"), capexY: sum(m.capex, 12 * y, 12 * y + 12) - 0, gpY: span("gp"), rdY: span("rd") };
      /* federal book-to-tax adjustments */
      const activeMonths = Math.max(0, Math.min(12 * y + 12, N) - Math.max(12 * y, L - 1));
      r.startAdj = (y === 0 ? C : 0) - ((y === 0 ? Math.min(C, immediate) : 0) + rest / FED.startupMonths * activeMonths);
      const capexEquip = assets.filter(a => !a.opening && a.kind !== "intangible" && Math.max(1, Math.round(a.month)) - 1 >= 12 * y && Math.max(1, Math.round(a.month)) - 1 < 12 * y + 12).reduce((a2, a) => a2 + a.amount, 0);
      /* federal: new equipment expensed in full (bonus), equipment owned at the start keeps its book schedule (simplified) */
      r.bonusAdj = (r.depY - sum(depOpen, 12 * y, 12 * y + 12)) - capexEquip * FED.bonus;
      r.fedPre = r.bookPretax + r.bonusAdj + r.startAdj;
      /* state taxable income from the federal base, with the state's conformity */
      const cf = P && P.conform ? P.conform : { bonus: true, rd: "expense" };
      let st = r.fedPre;
      if (cf.applicable !== false && !cf.bonus) st += -r.bonusAdj;
      if (cf.applicable !== false && (cf.rd === "amortize" || cf.rd === "addbackPct") && !(cf.rdAddbackReceiptsAbove && r.revenue <= cf.rdAddbackReceiptsAbove)) {
        const pctAdd = cf.rd === "addbackPct" ? (cf.rdAddbackPct || 1) : 1, months = cf.rdMonths || 60;
        let amort = 0; for (let tt = 0; tt < 12 * y + 12; tt++) if (m.rd[tt] > 0) { const from = Math.max(tt, 12 * y), to = Math.min(12 * y + 12, tt + months); amort += m.rd[tt] * pctAdd / months * Math.max(0, to - from); }
        st += r.rdY * pctAdd - amort;
      }
      r.stateIncome = st;
      const calYear = S.startYear + y + ((S.startMonth || 1) > 1 ? 1 : 0);
      const classReceipts = {}; Object.keys(classRev).forEach(c => classReceipts[c] = sum(classRev[c], 12 * y, 12 * y + 12));
      r.classReceipts = classReceipts;
      const yr = { year: y, calYear, classReceipts, ownerIncome: r.fedPre + r.gpY, receipts: r.revenue, priorReceipts: prevRec, stateIncome: st, entityIncome: st, netWorth: paidIn - distCum + niCum + m.pretax[t], payroll: span("wages"), ownerPayY: r.gpY, stateIncomeAfterNol: st };
      const stx = stateTaxes(S, P, F, yr, ctx, STATES);
      r.stateLines = stx.lines; r.state = stx.total; r.ownerLocal = stx.ownerLines;
      prevRec = r.revenue;
      r.fedTI = r.fedPre - r.state; r.fed = 0; r.fedNolUsed = 0;
      if (!F.pass) {
        if (r.fedTI < 0) fedNol += -r.fedTI;
        else { const use = Math.min(fedNol, FED.nolLimit * r.fedTI); fedNol -= use; r.fed = FED.rate * (r.fedTI - use); r.fedNolUsed = use; }
      }
      r.fedNolEnd = F.pass ? 0 : fedNol;
      r.entity = r.fed + r.state;
      r.ownerIncome = 0; r.se = 0; r.ownerIncomeTax = 0; r.ownerNolUsed = 0; r.ownerTotal = 0;
      if (F.pass) {
        const inc = r.fedTI + r.gpY; r.ownerIncome = inc;
        if (F.se && inc > 0) { const per = inc / owners * FED.seFactor; r.se = owners * (Math.min(per, FED.ssBase) * FED.seSS + per * FED.seMed); }
        let b = 0;
        if (inc < 0) ownerNol += -inc; else { const use = Math.min(ownerNol, FED.nolLimit * inc); ownerNol -= use; b = inc - use; r.ownerNolUsed = use; }
        r.ownerNolEnd = ownerNol;
        const ex = P && P.owner && P.owner.exemptBusinessIncome ? P.owner.exemptBusinessIncome * owners : 0;
        r.ownerLocalTax = (r.ownerLocal || []).reduce((a, l) => a + l.tax, 0);
        r.ownerIncomeTax = (S.ownerFedRate || 0) * Math.max(0, b - r.se / 2) * (1 - FED.qbi) + (S.ownerStateRate || 0) * Math.max(0, b - ex) + r.ownerLocalTax;
        r.ownerTotal = r.ownerIncomeTax + r.se; ownerTax = r.ownerTotal;
      }
      taxExp = r.entity; years.push(r);
      const payT = 12 * (y + 1) + 3;
      if (payT < N) { pending[payT] = pending[payT] || { tax: 0, dist: 0, div: 0 }; pending[payT].tax += r.entity; pending[payT].dist += ownerTax * (S.taxDistPct == null ? 1 : S.taxDistPct); }
      const ni = span("pretax") - r.entity;
      if (payT < N && (S.payoutPct || 0) > 0 && ni > 0) pending[payT].div += ni * S.payoutPct;
    }
    m.taxExp[t] = taxExp; m.ownerTax[t] = ownerTax; m.ni[t] = m.pretax[t] - taxExp;
    const pay = pending[t] || { tax: 0, dist: 0, div: 0 };
    m.distTax[t] = pay.dist; m.distOther[t] = pay.div;
    const prev = (k) => (t > 0 ? m[k][t - 1] : 0);
    const prevAR = t > 0 ? m.ar[t - 1] + 0 : openAR, prevAP = t > 0 ? m.ap[t - 1] : openAP;
    const prevTax = taxPay; taxPay = taxPay + taxExp - pay.tax;
    const prevInv = t > 0 ? m.inv[t - 1] : S.streams.reduce((a, st) => a + (st.type === "product" && S.existing ? (st.openingInventory || 0) : 0), 0);
    const cfo = m.ni[t] + m.dep[t] + m.amort[t] - (m.ar[t] - prevAR) - (m.contractAsset[t] - prev("contractAsset")) - (m.inv[t] - prevInv) - (m.deposits[t] - prev("deposits"))
      - (m.prepaid[t] - prev("prepaid")) - m.secDep[t] + (m.ap[t] - prevAP) + (taxPay - prevTax) + noteAccr + (m.deferred[t] - prev("deferred")) + (m.salesTax[t] - prev("salesTax"));
    const cfi = -m.capex[t];
    let cff = contrib + eqIn + safeIn + noteIn + loanIn - loanRepay + rbfIn - rbfRepay - m.draws[t] - pay.dist - pay.div;
    let draw = 0, repay = 0;
    if (lim > 0 && mo >= locFrom) {
      const pre = cash + cfo + cfi + cff;
      if (pre < S.cashBuffer && locBal < lim) draw = Math.min(lim - locBal, S.cashBuffer - pre);
      else if (pre > S.cashBuffer && locBal > 0) repay = Math.min(locBal, pre - S.cashBuffer);
    }
    locBal += draw - repay; cff += draw - repay;
    cash += cfo + cfi + cff;
    assets.forEach(a => { const em = a.opening ? 1 : Math.max(1, Math.round(a.month)); if (em === mo) { if (a.kind === "intangible") inG += a.amount; else eqG += a.amount; } });
    accD += m.dep[t]; accA += m.amort[t];
    paidIn += contrib + eqIn + conv; distCum += m.draws[t] + pay.dist + pay.div; niCum += m.ni[t];
    let safeBal = 0; safes.forEach(o => safeBal += o.bal);
    let notesBal = 0, notesAcc = 0; notes.forEach(o => { notesBal += o.bal; notesAcc += o.acc; });
    let loanBal = 0, loanCur = 0; loans.forEach(o => { loanBal += o.bal; loanCur += currentPortion(o, mo); });
    let rbfBal = 0; rbfs.forEach(o => rbfBal += o.bal);
    const secCum = sum(m.secDep, 0, t + 1);
    m.contrib[t] = contrib; m.equityIn[t] = eqIn; m.safeIn[t] = safeIn; m.noteIn[t] = noteIn; m.loanIn[t] = loanIn; m.loanRepay[t] = loanRepay;
    m.locDraw[t] = draw; m.locRepay[t] = repay; m.rbfIn[t] = rbfIn; m.rbfRepay[t] = rbfRepay; m.cfo[t] = cfo; m.cfi[t] = cfi; m.cff[t] = cff; m.cash[t] = cash;
    m.equipGross[t] = eqG; m.accDep[t] = accD; m.intanGross[t] = inG; m.accAmort[t] = accA; m.paidIn[t] = paidIn; m.distCum[t] = distCum; m.niCum[t] = niCum;
    m.safeBal[t] = safeBal; m.noteBal[t] = notesBal; m.noteInt[t] = notesAcc; m.loanBal[t] = loanBal; m.loanCur[t] = Math.min(loanCur, loanBal); m.locBal[t] = locBal; m.rbfBal[t] = rbfBal; m.taxPay[t] = taxPay;
    m.secCum = m.secCum || Z(); m.secCum[t] = secCum;
    m.assets[t] = cash + m.ar[t] + m.contractAsset[t] + m.inv[t] + m.deposits[t] + m.prepaid[t] + secCum + (eqG - accD) + (inG - accA);
    m.liab[t] = m.ap[t] + m.salesTax[t] + taxPay + m.deferred[t] + notesAcc + locBal + loanBal + rbfBal + notesBal + safeBal;
    m.equity[t] = paidIn - distCum + niCum;
    m.check[t] = m.assets[t] - m.liab[t] - m.equity[t];
  }
  return { m, years, owners, flows, remote: RS, opening: { assets: openAssets, liab: openLiab, equity: openEquity, paidIn: openPaidIn } };
}
function currentPortion(o, mo) {
  const s = o.s; if (o.bal <= 1e-9) return 0;
  let bal = o.bal, due = 0;
  for (let k = mo + 1; k <= mo + 12; k++) { const since = k - s.month; if (since < 1 || since <= (s.io || 0) || bal <= 1e-9) continue; const n = Math.max(1, s.term - (s.io || 0)), pay = pmt(s.amount, s.rate / 12, n), p = Math.min(bal, pay - bal * s.rate / 12); bal -= p; due += p; }
  return due;
}
function yearLabel(S, y) {
  const sm = S.startMonth || 1, endM = (sm - 2 + 12) % 12, endY = S.startYear + y + (sm === 1 ? 0 : 1);
  return sm === 1 ? String(S.startYear + y) : "FY ending " + MON[endM] + " " + endY;
}

/* ---------- Ownership ---------- */
function capTable(S) {
  const holders = [{ name: "Founders", shares: S.founderShares || 0, kind: "founder" }];
  let pool = 0; const events = [], pendS = [], pendN = [];
  (S.sources || []).filter(s => !s.opening).map(s => Object.assign({}, s)).sort((a, b) => a.month - b.month).forEach(s => {
    if (s.type === "safe") pendS.push(s);
    else if (s.type === "note") pendN.push(s);
    else if (s.type === "equity" || s.type === "ecf") {
      const before = holders.reduce((a, h) => a + h.shares, 0) + pool, target = s.type === "equity" ? (s.pool || 0) : 0;
      let Spre = before, price = 0, sS = [], nS = [], newPool = 0;
      for (let it = 0; it < 80; it++) {
        price = s.preMoney / Spre;
        sS = pendS.map(x => x.amount / Math.min(x.cap > 0 ? x.cap / Spre : Infinity, price * (1 - (x.discount || 0))));
        nS = pendN.map(x => { const owed = x.amount * (1 + x.rate * Math.max(0, s.month - x.month) / 12); return owed / Math.min(x.cap > 0 ? x.cap / before : Infinity, price * (1 - (x.discount || 0))); });
        const conv = sS.reduce((a, b) => a + b, 0) + nS.reduce((a, b) => a + b, 0), newSh = s.amount / price;
        newPool = Math.max(0, (target * (before + conv + newSh) - pool) / (1 - target));
        const next = before + conv + newPool; if (Math.abs(next - Spre) < 0.5) { Spre = next; break; } Spre = next;
      }
      price = s.preMoney / Spre;
      pendS.forEach((x, i) => holders.push({ name: x.who + ", SAFE, month " + x.month, shares: sS[i], kind: "safe" }));
      pendN.forEach((x, i) => holders.push({ name: x.who + ", note, month " + x.month, shares: nS[i], kind: "note" }));
      pool += newPool;
      holders.push({ name: s.who + ", " + (s.type === "ecf" ? "equity crowdfunding" : "priced round") + ", month " + s.month, shares: s.amount / price, kind: "round" });
      const total = holders.reduce((a, h) => a + h.shares, 0) + pool;
      events.push({ s, price, postMoney: price * total, preMoney: s.preMoney, total, founderPct: (S.founderShares || 0) / total });
      pendS.length = 0; pendN.length = 0;
    }
  });
  const total = holders.reduce((a, h) => a + h.shares, 0) + pool;
  return { holders, pool, total, events, pending: pendS.length + pendN.length };
}

/* ---------- Valuation by the venture capital method ---------- */
function vcMethod(S, A) {
  const V = S.valuation || {}, m = A.base.m, y = clamp(Math.round(V.exitYear || 5), 1, 5) - 1;
  const metric = V.metric === "ebitda" ? sum(m.ebit, 12 * y, 12 * y + 12) + sum(m.dep, 12 * y, 12 * y + 12) + sum(m.amort, 12 * y, 12 * y + 12) : sum(m.rev, 12 * y, 12 * y + 12);
  const exit = Math.max(0, metric) * (V.multiple || 0), yearsToExit = (V.yearsToExit || (y + 1)), retention = 1 - (V.laterDilution || 0);
  const target = V.targetMode === "irr" ? Math.pow(1 + (V.irr || 0), yearsToExit) : (V.targetMultiple || 10);
  const inv = V.investment || 0, need = target * inv;
  const ownExit = exit > 0 ? need / exit : Infinity, ownNow = ownExit / retention, post = ownNow > 0 && isFinite(ownNow) ? inv / ownNow : 0, pre = post - inv;
  return { y, metric, exit, target, ownExit, ownNow, post, pre, inv, retention };
}

/* ---------- Analysis ---------- */
function analyze(S, STATES) {
  const base = runModel(S, STATES), none = runModel(S, STATES, { noOutside: true });
  const minOf = (a) => { let i = 0; for (let t = 1; t < N; t++) if (a[t] < a[i]) i = t; return i; };
  const lowNone = minOf(none.m.cash), lowBase = minOf(base.m.cash);
  const need = Math.max(0, S.cashBuffer - none.m.cash[lowNone]);
  let byMonth = -1; for (let t = 0; t < N; t++) if (none.m.cash[t] < S.cashBuffer) { byMonth = t; break; }
  const L = S.existing ? 1 : S.launchMonth;
  const sustained = (a) => { for (let t = Math.max(0, L - 1); t < N; t++) { let ok = true; for (let j = t; j < Math.min(N, t + 3); j++) if (a[j] <= 0) ok = false; if (ok) return t; } return -1; };
  const maxGap = base.m.check.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  const A = { base, none, lowNone, lowBase, need, byMonth, be: sustained(base.m.ebit), cfoPos: sustained(base.m.cfo), maxGap, cap: capTable(S) };
  A.vc = vcMethod(S, A);
  return A;
}

global.Engine = { N, MON, FED, FORMS, runModel, analyze, capTable, vcMethod, stateTaxes, bracketsTax, tableFor, sum, pmt, yearLabel };
})(typeof window !== "undefined" ? window : globalThis);
