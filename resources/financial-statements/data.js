/* Templates, guidance, funding types, federal rules and the example rule set for sample 3. Example numbers are illustrative. */
(function (global) {
"use strict";
const yrs = (a) => a.slice();

/* ---------- Funding sources ---------- */
const SRC = {
  contribution: { label: "Owners' or founders' money", fields: ["amount", "month"], what: "Cash the owners put in. It becomes equity, with no repayment." },
  safe: { label: "SAFE", fields: ["amount", "month", "cap", "discount"], what: "Money now, shares at the next priced round, at the lower of the cap price or the discounted round price. No interest and no repayment date. Common for angels and accelerators. The cap here is a post-money cap." },
  note: { label: "Convertible note", fields: ["amount", "month", "rate", "maturity", "cap", "discount"], what: "A loan that turns into shares at the next priced round, with its interest. The cap here is a pre-money cap. If no round comes before maturity, it is due." },
  equity: { label: "Priced round of shares", fields: ["amount", "month", "preMoney", "pool"], what: "Investors buy shares at an agreed pre-money valuation. VCs and some angel groups invest this way. SAFEs and notes convert at the first one." },
  ecf: { label: "Equity crowdfunding", fields: ["amount", "month", "preMoney", "fee"], what: "Many small investors buy shares through a registered platform (Regulation CF). Platform fees come off the money raised." },
  loan: { label: "Loan", fields: ["amount", "month", "rate", "term", "io"], what: "Repaid in equal monthly payments after any interest-only months. Use it for bank and SBA loans, equipment financing, friends and family loans, owner loans and credit cards." },
  loc: { label: "Line of credit", fields: ["amount", "month", "rate"], what: "A credit limit drawn automatically when cash would fall below your buffer and repaid when cash allows. Interest is charged on what is drawn." },
  rbf: { label: "Revenue-based financing", fields: ["amount", "month", "share", "multiple"], what: "Repaid as a share of monthly revenue until a fixed multiple of the amount is paid back." },
  grant: { label: "Grant or prize", fields: ["amount", "month"], what: "Money that is not repaid and buys no ownership. Shown as other income when received, and usually taxable." },
  preorder: { label: "Pre-orders or rewards crowdfunding", fields: ["amount", "month", "fee"], what: "Customers pay before the product exists. It is a liability (deferred revenue) until the product ships at launch, then revenue. It attaches to the first physical product." }
};
const FIELD = {
  amount: ["Amount", "$", 1000], month: ["Month", "", 1], cap: ["Valuation cap", "$", 100000], discount: ["Discount", "%", 1], rate: ["Interest rate a year", "%", 0.25],
  maturity: ["Maturity, months", "", 1], preMoney: ["Pre-money valuation", "$", 100000], pool: ["Option pool after the round", "%", 1], fee: ["Platform fees", "%", 0.5],
  term: ["Term, months", "", 1], io: ["Interest-only months", "", 1], share: ["Share of revenue", "%", 0.5], multiple: ["Repay this multiple", "×", 0.05]
};
const PCT_FIELDS = ["discount", "rate", "pool", "fee", "share"];
const WHO = ["Founders or owners", "Friends and family", "Angel investors", "Venture capital fund", "Accelerator", "Bank or SBA lender", "Equipment lender", "Revenue-based lender", "Government grant", "Competition prize", "Crowdfunding backers", "Equity crowdfunding investors", "Credit card", "Other"];
const SRC_BLANK = {
  contribution: { who: "Founders or owners", amount: 10000, month: 1 }, safe: { who: "Angel investors", amount: 100000, month: 6, cap: 5000000, discount: 0.2 },
  note: { who: "Angel investors", amount: 100000, month: 6, rate: 0.06, maturity: 24, cap: 4000000, discount: 0.2 }, equity: { who: "Venture capital fund", amount: 1000000, month: 24, preMoney: 6000000, pool: 0.1 },
  ecf: { who: "Equity crowdfunding investors", amount: 250000, month: 18, preMoney: 4000000, fee: 0.07 }, loan: { who: "Bank or SBA lender", amount: 50000, month: 12, rate: 0.1, term: 60, io: 0 },
  loc: { who: "Bank or SBA lender", amount: 50000, month: 12, rate: 0.11 }, rbf: { who: "Revenue-based lender", amount: 100000, month: 18, share: 0.05, multiple: 1.4 },
  grant: { who: "Government grant", amount: 50000, month: 9 }, preorder: { who: "Crowdfunding backers", amount: 25000, month: 5, fee: 0.08 }
};

/* ---------- Revenue stream types and their fields ---------- */
const SEASON_FLAT = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
const STREAM_TYPES = {
  product: { label: "Physical product", what: "Goods you make or buy and hold in stock, sold online, through stores, or both." },
  subscription: { label: "Subscription", what: "Customers pay every month or every year, as for software, memberships or boxes." },
  marketplace: { label: "Marketplace", what: "You connect buyers and sellers and keep a share of each sale." },
  services: { label: "Services by the hour", what: "Billable time, as for consulting, design, agencies or trades." },
  contracts: { label: "Contracts and projects", what: "Larger deals delivered over months, as for business-to-business pilots, installations or custom work." },
  locations: { label: "Locations", what: "Each site has a build-out, a ramp-up, staff and rent, as for cafés, restaurants, shops and studios." },
  units: { label: "Other unit sales", what: "Anything sold as units at a price, such as advertising by the thousand impressions, licenses, usage or events." }
};
const STREAM_FIELDS = {
  product: [
    { k: "price", t: "usd2", label: "Price to the customer per unit" }, { k: "priceRise", t: "pct", label: "Price increase per year" }, { k: "discountPct", t: "pct", label: "Average discounts and promotions" },
    { k: "unitCost", t: "usd2", label: "Landed cost per unit" }, { k: "costRise", t: "pct", label: "Cost increase per year" }, { k: "shrinkPct", t: "pct", label: "Stock lost, damaged or written off" },
    { k: "coverMonths", t: "num", label: "Months of upcoming sales kept in stock", step: 0.5 }, { k: "leadMonths", t: "int", label: "Supplier lead time, months" },
    { k: "depositPct", t: "pct", label: "Deposit paid when ordering" }, { k: "supplierDays", t: "int", label: "Days after delivery to pay the rest" },
    { k: "salesTaxable", t: "check", label: "Sales tax applies to these sales" },
    { sub: "Online, direct to customers", k: "dtc.on", t: "check", label: "We sell online, direct to customers" },
    { k: "dtc.marketing", t: "years", label: "Marketing per month after launch" }, { k: "dtc.prelaunchMarketing", t: "usd", label: "Marketing per month in the two months before launch" },
    { k: "dtc.cac", t: "usd2", label: "Cost to win one new customer, year 1" }, { k: "dtc.cacRise", t: "pct", label: "Rise in that cost per year" },
    { k: "dtc.repeatRate", t: "pct", label: "Past customers who reorder each month" }, { k: "dtc.lapseRate", t: "pct", label: "Past customers lost each month" },
    { k: "dtc.unitsPerOrder", t: "num", label: "Units per order", step: 0.1 }, { k: "dtc.returnsPct", t: "pct", label: "Returns, share of online sales" },
    { k: "dtc.feesPct", t: "pct", label: "Payment and platform fees" }, { k: "dtc.shipPerOrder", t: "usd2", label: "Packing and shipping per order" },
    { k: "startCustomers", t: "num", label: "Active customers at the start", existing: true },
    { sub: "Through stores or wholesale", k: "wholesale.on", t: "check", label: "We sell through stores or wholesale" },
    { k: "wholesale.retailMargin", t: "pct", label: "Store margin, share of the shelf price" }, { k: "wholesale.start", t: "int", label: "Month the first store orders" },
    { k: "wholesale.newAccounts", t: "years", label: "New store accounts per month", isCount: true }, { k: "wholesale.unitsPerAccount", t: "num", label: "Units each store buys per month", step: 1 },
    { k: "wholesale.churn", t: "pct", label: "Stores that stop ordering each month" }, { k: "wholesale.allowancesPct", t: "pct", label: "Store promotions and chargebacks" },
    { k: "wholesale.termsDays", t: "int", label: "Days stores take to pay" }, { k: "wholesale.badDebtPct", t: "pct", label: "Store invoices never paid" },
    { k: "wholesale.commissionPct", t: "pct", label: "Sales rep commission on store sales" }, { k: "startAccounts", t: "num", label: "Store accounts at the start", existing: true },
    { k: "openingInventory", t: "usd", label: "Inventory on hand at the start, at cost", existing: true }
  ],
  subscription: [
    { k: "price", t: "usd2", label: "Price per subscriber per month" }, { k: "priceRise", t: "pct", label: "Price increase per year" },
    { k: "billing", t: "select", label: "Billing", opts: [["monthly", "Monthly"], ["annual", "Yearly, paid in advance"]] }, { k: "annualDiscountPct", t: "pct", label: "Discount for paying yearly" },
    { k: "marketing", t: "years", label: "Marketing per month" }, { k: "cac", t: "usd2", label: "Cost to win one subscriber, year 1" }, { k: "cacRise", t: "pct", label: "Rise in that cost per year" },
    { k: "organic", t: "years", label: "New subscribers per month without paid marketing", isCount: true }, { k: "churn", t: "pct", label: "Subscribers who cancel each month" },
    { k: "costPerSub", t: "usd2", label: "Cost to serve one subscriber per month" }, { k: "feesPct", t: "pct", label: "Payment fees" }, { k: "commissionPct", t: "pct", label: "Sales commission" },
    { k: "termsDays", t: "int", label: "Days customers take to pay invoices" }, { k: "badDebtPct", t: "pct", label: "Invoices never paid" }, { k: "salesTaxable", t: "check", label: "Sales tax applies to these sales" },
    { k: "startSubs", t: "num", label: "Subscribers at the start", existing: true }
  ],
  marketplace: [
    { k: "aov", t: "usd2", label: "Average order value paid by the buyer" }, { k: "priceRise", t: "pct", label: "Order value increase per year" }, { k: "takeRate", t: "pct", label: "Your share of each order (take rate)" },
    { k: "ordersPerBuyer", t: "num", label: "Orders per active buyer per month", step: 0.05 }, { k: "marketing", t: "years", label: "Marketing per month, both sides" },
    { k: "cac", t: "usd2", label: "Cost to win one buyer, year 1" }, { k: "cacRise", t: "pct", label: "Rise in that cost per year" }, { k: "organic", t: "years", label: "New buyers per month without paid marketing", isCount: true },
    { k: "churn", t: "pct", label: "Buyers lost each month" }, { k: "paymentCostPct", t: "pct", label: "Payment processing, share of order value" },
    { k: "reportGross", t: "check", label: "We are the seller of record (report the full order value as revenue)" }, { k: "startBuyers", t: "num", label: "Active buyers at the start", existing: true }
  ],
  services: [
    { k: "rate", t: "usd2", label: "Hourly rate" }, { k: "rateRise", t: "pct", label: "Rate increase per year" }, { k: "discountPct", t: "pct", label: "Discounts and write-downs" },
    { k: "hours", t: "years", label: "Billable hours per month", isCount: true }, { k: "costPerHour", t: "usd2", label: "Contractor cost per billable hour (0 if staff do the work)" },
    { k: "marketing", t: "years", label: "Marketing per month" }, { k: "commissionPct", t: "pct", label: "Referral or sales commission" },
    { k: "termsDays", t: "int", label: "Days clients take to pay" }, { k: "badDebtPct", t: "pct", label: "Invoices never paid" }, { k: "salesTaxable", t: "check", label: "Sales tax applies to these sales" }
  ],
  contracts: [
    { k: "value", t: "usd", label: "Average contract value" }, { k: "priceRise", t: "pct", label: "Contract value increase per year" }, { k: "duration", t: "int", label: "Months to deliver a contract" },
    { k: "start", t: "int", label: "Month the first contract is signed" }, { k: "newPerMonth", t: "years", label: "New contracts signed per month", isCount: true, step: 0.25 },
    { k: "billing", t: "select", label: "Billing", opts: [["monthly", "Monthly as work is delivered"], ["upfront", "All up front"], ["split", "Half up front, half at the end"]] },
    { k: "costPct", t: "pct", label: "Direct cost, share of contract revenue" }, { k: "marketing", t: "years", label: "Sales and marketing per month" },
    { k: "commissionPct", t: "pct", label: "Sales commission on signing" }, { k: "termsDays", t: "int", label: "Days clients take to pay" }, { k: "badDebtPct", t: "pct", label: "Invoices never paid" }
  ],
  locations: [
    { k: "opens", t: "text", label: "Months each location opens, such as 4, 28" }, { k: "buildOut", t: "usd", label: "Build-out and equipment per location" }, { k: "buildOutLife", t: "int", label: "Life of the build-out, months" },
    { k: "preOpening", t: "usd", label: "Pre-opening costs per location" }, { k: "deposit", t: "usd", label: "Security deposit per location" },
    { k: "salesMature", t: "usd", label: "Sales per month once a location is mature" }, { k: "rampMonths", t: "int", label: "Months to reach mature sales" }, { k: "priceRise", t: "pct", label: "Price increase per year" },
    { k: "costPct", t: "pct", label: "Cost of goods, share of sales" }, { k: "staff", t: "num", label: "Staff per location", step: 1 }, { k: "laborPerMonth", t: "usd", label: "Staff wages per location per month" },
    { k: "rentPerMonth", t: "usd", label: "Rent per location per month" }, { k: "otherPerMonth", t: "usd", label: "Utilities and other costs per location per month" },
    { k: "feesPct", t: "pct", label: "Card and delivery-app fees" }, { k: "marketing", t: "years", label: "Marketing per month" }, { k: "salesTaxable", t: "check", label: "Sales tax applies to these sales" }
  ],
  units: [
    { k: "unitsPerMonth", t: "years", label: "Units sold per month", isCount: true }, { k: "price", t: "usd2", label: "Price per unit" }, { k: "priceRise", t: "pct", label: "Price increase per year" },
    { k: "costPerUnit", t: "usd2", label: "Direct cost per unit" }, { k: "feesPct", t: "pct", label: "Fees, share of sales" }, { k: "marketing", t: "years", label: "Marketing per month" },
    { k: "termsDays", t: "int", label: "Days buyers take to pay" }, { k: "badDebtPct", t: "pct", label: "Invoices never paid" }, { k: "salesTaxable", t: "check", label: "Sales tax applies to these sales" }
  ]
};
const STREAM_BLANK = {
  product: { name: "New product", type: "product", price: 40, priceRise: 0.02, discountPct: 0, unitCost: 10, costRise: 0.03, shrinkPct: 0.01, coverMonths: 2, leadMonths: 2, depositPct: 0.3, supplierDays: 30, salesTaxable: true, seasonality: SEASON_FLAT.slice(),
    dtc: { on: true, marketing: [5000, 10000, 15000, 20000, 25000], prelaunchMarketing: 2000, cac: 30, cacRise: 0.1, repeatRate: 0.05, lapseRate: 0.05, unitsPerOrder: 1.2, returnsPct: 0.04, feesPct: 0.03, shipPerOrder: 7 },
    wholesale: { on: false, retailMargin: 0.5, start: 12, newAccounts: [1, 3, 5, 6, 8], unitsPerAccount: 12, churn: 0.02, allowancesPct: 0.05, termsDays: 30, badDebtPct: 0.01, commissionPct: 0 } },
  subscription: { name: "New subscription", type: "subscription", price: 30, priceRise: 0.03, billing: "monthly", annualDiscountPct: 0.15, marketing: [3000, 8000, 15000, 25000, 35000], cac: 150, cacRise: 0.1, organic: [5, 10, 15, 20, 25], churn: 0.03, costPerSub: 3, feesPct: 0.03, commissionPct: 0, termsDays: 0, badDebtPct: 0, salesTaxable: false, seasonality: SEASON_FLAT.slice() },
  marketplace: { name: "New marketplace", type: "marketplace", aov: 80, priceRise: 0.02, takeRate: 0.15, ordersPerBuyer: 0.5, marketing: [5000, 15000, 30000, 45000, 60000], cac: 40, cacRise: 0.1, organic: [20, 80, 150, 250, 350], churn: 0.06, paymentCostPct: 0.03, reportGross: false, seasonality: SEASON_FLAT.slice() },
  services: { name: "New service", type: "services", rate: 120, rateRise: 0.03, discountPct: 0.03, hours: [120, 250, 400, 500, 600], costPerHour: 0, marketing: [500, 1000, 1500, 2000, 2500], commissionPct: 0, termsDays: 30, badDebtPct: 0.01, salesTaxable: false, seasonality: SEASON_FLAT.slice() },
  contracts: { name: "New contract line", type: "contracts", value: 50000, priceRise: 0.03, duration: 6, start: 6, newPerMonth: [0.25, 0.5, 1, 1.5, 2], billing: "split", costPct: 0.35, marketing: [2000, 4000, 6000, 8000, 10000], commissionPct: 0.05, termsDays: 45, badDebtPct: 0.01, seasonality: SEASON_FLAT.slice() },
  locations: { name: "New location", type: "locations", opens: "6", buildOut: 150000, buildOutLife: 120, preOpening: 10000, deposit: 10000, salesMature: 50000, rampMonths: 6, priceRise: 0.03, costPct: 0.3, staff: 6, laborPerMonth: 16000, rentPerMonth: 7000, otherPerMonth: 3000, feesPct: 0.03, marketing: [1000, 1000, 1500, 1500, 2000], salesTaxable: true, seasonality: SEASON_FLAT.slice() },
  units: { name: "New unit line", type: "units", unitsPerMonth: [100, 300, 600, 900, 1200], price: 20, priceRise: 0.02, costPerUnit: 5, feesPct: 0.03, marketing: [0, 0, 0, 0, 0], termsDays: 0, badDebtPct: 0, salesTaxable: false, seasonality: SEASON_FLAT.slice() }
};

/* ---------- Templates (illustrative examples) ---------- */
const base = {
  startYear: 2027, startMonth: 1, existing: false, state: "NY", local: "", homeShare: 1, launchMonth: 7, cashBuffer: 25000,
  ownerFedRate: 0.24, ownerStateRate: null, taxDistPct: 1, payoutPct: 0, founderShares: 8000000, benefits: 350, raisePct: 0.03, workersCompPct: 0.01,
  startupCosts: 10000, rdMonthly: 0, rdMonths: 0, inflation: 0.03, secDeposit: 0, secDepositMonth: 1, salesTax: { on: false, rate: 0.08 }, ruleSet: null,
  opening: { cash: 50000, ar: 0, ap: 0, equipNet: 0, equipLife: 36, paidIn: null, fedNol: 0, stateNol: 0, ownerNol: 0, priorRevenue: 0 },
  valuation: { exitYear: 5, metric: "revenue", multiple: 3, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.3, investment: 500000 }, ev: {}
};
const T = (o) => Object.assign(JSON.parse(JSON.stringify(base)), o);
const TEMPLATES = {
  consumer: { label: "Consumer product, online and in stores", model: T({
    company: "Harbor Goods", form: "c", homeShare: 0.35, launchMonth: 7, startupCosts: 12000, rdMonthly: 3000, rdMonths: 6,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.product)), { name: "Insulated food container", price: 42, discountPct: 0, unitCost: 9, shrinkPct: 0, seasonality: [0.8, 0.8, 0.9, 0.9, 1, 1, 0.9, 1, 1.1, 1.1, 1.3, 1.4],
      dtc: { on: true, marketing: [8000, 18000, 30000, 42000, 50000], prelaunchMarketing: 3000, cac: 28, cacRise: 0.1, repeatRate: 0.06, lapseRate: 0.05, unitsPerOrder: 1.3, returnsPct: 0.04, feesPct: 0.03, shipPerOrder: 6.5 },
      wholesale: { on: true, retailMargin: 0.5, start: 12, newAccounts: [2, 5, 8, 10, 12], unitsPerAccount: 15, churn: 0.015, allowancesPct: 0.05, termsDays: 30, badDebtPct: 0.01, commissionPct: 0 } })],
    roles: [{ name: "Founders", count: 2, salary: 4000, start: 1, owner: true }, { name: "Operations lead", count: 1, salary: 5500, start: 13 }, { name: "Marketing and customer care", count: 1, salary: 5000, start: 19 }, { name: "Sales to stores", count: 1, salary: 5000, start: 31 }],
    fixed: [{ name: "Software and tools", amount: 400, start: 1 }, { name: "Accounting and legal", amount: 600, start: 1 }, { name: "Insurance, including product liability", amount: 400, start: 5, prepaid: true }, { name: "Warehouse and workspace", amount: 1500, start: 13 }, { name: "Other", amount: 300, start: 1 }],
    assets: [{ name: "Molds and tooling", amount: 18000, month: 4, life: 36, kind: "equipment" }, { name: "Computers", amount: 4000, month: 1, life: 36, kind: "equipment" }, { name: "Trademark and design patent", amount: 6000, month: 3, life: 120, kind: "intangible" }],
    sources: [{ type: "contribution", who: "Founders or owners", amount: 75000, month: 1 }, { type: "safe", who: "Angel investors", amount: 230000, month: 3, cap: 4000000, discount: 0.2 },
      { type: "preorder", who: "Crowdfunding backers", amount: 30000, month: 5, fee: 0.08 }, { type: "loan", who: "Bank or SBA lender", amount: 60000, month: 12, rate: 0.105, term: 84, io: 6 },
      { type: "loc", who: "Bank or SBA lender", amount: 50000, month: 12, rate: 0.11 }, { type: "equity", who: "Venture capital fund", amount: 250000, month: 30, preMoney: 4500000, pool: 0.1 }],
    salesTax: { on: true, rate: 0.08 }, valuation: { exitYear: 5, metric: "revenue", multiple: 2, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.3, investment: 250000 } }) },
  saas: { label: "Software subscription (SaaS)", model: T({
    company: "Ledgerlight", form: "c", homeShare: 0.15, launchMonth: 5, startupCosts: 8000,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.subscription)), { name: "Team plan", price: 49, billing: "monthly", marketing: [5000, 15000, 30000, 45000, 60000], cac: 280, cacRise: 0.1, organic: [8, 15, 25, 35, 45], churn: 0.025, costPerSub: 4, feesPct: 0.03 }),
      Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.services)), { name: "Onboarding and setup", rate: 150, hours: [20, 50, 90, 130, 170], marketing: [0, 0, 0, 0, 0], discountPct: 0, termsDays: 30 })],
    roles: [{ name: "Founders", count: 2, salary: 5000, start: 1, owner: true }, { name: "Software engineer", count: 1, salary: 9000, start: 4 }, { name: "Customer success", count: 1, salary: 5500, start: 10 }, { name: "Second engineer", count: 1, salary: 9500, start: 16 }, { name: "Account executive", count: 1, salary: 6500, start: 19 }],
    fixed: [{ name: "Cloud hosting base and tools", amount: 900, start: 1 }, { name: "Accounting and legal", amount: 700, start: 1 }, { name: "Insurance", amount: 250, start: 1, prepaid: true }, { name: "Office", amount: 2000, start: 13 }],
    assets: [{ name: "Computers", amount: 9000, month: 1, life: 36, kind: "equipment" }],
    sources: [{ type: "contribution", who: "Founders or owners", amount: 65000, month: 1 }, { type: "safe", who: "Angel investors", amount: 720000, month: 2, cap: 8000000, discount: 0.2 }, { type: "equity", who: "Venture capital fund", amount: 2000000, month: 22, preMoney: 12000000, pool: 0.12 }],
    valuation: { exitYear: 5, metric: "revenue", multiple: 5, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.35, investment: 500000 } }) },
  marketplace: { label: "Marketplace", model: T({
    company: "Fixwell", form: "c", homeShare: 0.6, launchMonth: 5, startupCosts: 8000,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.marketplace)), { name: "Home repair bookings", aov: 160, takeRate: 0.15, ordersPerBuyer: 0.35, marketing: [8000, 20000, 35000, 50000, 65000], cac: 45, organic: [40, 120, 250, 400, 550], churn: 0.05 })],
    roles: [{ name: "Founders", count: 2, salary: 4500, start: 1, owner: true }, { name: "Engineer", count: 1, salary: 8500, start: 3 }, { name: "Supply and operations", count: 1, salary: 5000, start: 7 }, { name: "Support", count: 1, salary: 4200, start: 13 }],
    fixed: [{ name: "Software and hosting", amount: 1200, start: 1 }, { name: "Accounting and legal", amount: 700, start: 1 }, { name: "Insurance", amount: 400, start: 1, prepaid: true }],
    assets: [{ name: "Computers", amount: 7000, month: 1, life: 36, kind: "equipment" }],
    sources: [{ type: "contribution", who: "Founders or owners", amount: 60000, month: 1 }, { type: "safe", who: "Accelerator", amount: 125000, month: 2, cap: 6000000, discount: 0 }, { type: "safe", who: "Angel investors", amount: 620000, month: 3, cap: 8000000, discount: 0.2 }, { type: "equity", who: "Venture capital fund", amount: 2500000, month: 20, preMoney: 12000000, pool: 0.12 }],
    valuation: { exitYear: 5, metric: "revenue", multiple: 4, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.35, investment: 400000 } }) },
  services: { label: "Professional services firm", model: T({
    company: "Northfield Studio", form: "mmllc", homeShare: 0.8, launchMonth: 1, startupCosts: 6000, cashBuffer: 20000,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.services)), { name: "Design and branding work", rate: 125, hours: [260, 400, 520, 600, 660], costPerHour: 45, termsDays: 45, badDebtPct: 0.01 })],
    roles: [{ name: "Owners", count: 2, salary: 5000, start: 1, owner: true }, { name: "Designer", count: 1, salary: 5500, start: 7 }, { name: "Project manager", count: 1, salary: 6000, start: 19 }],
    fixed: [{ name: "Software", amount: 500, start: 1 }, { name: "Insurance", amount: 250, start: 1, prepaid: true }, { name: "Studio rent", amount: 1800, start: 1 }, { name: "Accounting", amount: 400, start: 1 }],
    assets: [{ name: "Computers and screens", amount: 8000, month: 1, life: 36, kind: "equipment" }], secDeposit: 3600,
    sources: [{ type: "contribution", who: "Founders or owners", amount: 50000, month: 1 }, { type: "loan", who: "Bank or SBA lender", amount: 90000, month: 1, rate: 0.095, term: 60, io: 6 }, { type: "loc", who: "Bank or SBA lender", amount: 40000, month: 1, rate: 0.11 }],
    valuation: { exitYear: 5, metric: "ebitda", multiple: 4, targetMode: "multiple", targetMultiple: 3, irr: 0.25, laterDilution: 0, investment: 100000 } }) },
  b2b: { label: "Business-to-business contracts", model: T({
    company: "Sensora Systems", form: "c", homeShare: 0.3, launchMonth: 4, startupCosts: 10000, rdMonthly: 12000, rdMonths: 9,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.contracts)), { name: "Sensor pilot projects", value: 60000, duration: 6, start: 7, newPerMonth: [0.33, 0.75, 1.25, 1.75, 2.25], billing: "split", costPct: 0.35, termsDays: 60, commissionPct: 0.05 }),
      Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.subscription)), { name: "Monitoring subscriptions", price: 400, billing: "annual", annualDiscountPct: 0.1, marketing: [0, 0, 0, 0, 0], cac: 0, organic: [0.5, 1.5, 3, 4, 5], churn: 0.01, costPerSub: 25, termsDays: 30 })],
    roles: [{ name: "Founders", count: 2, salary: 5500, start: 1, owner: true }, { name: "Hardware engineer", count: 1, salary: 9000, start: 3 }, { name: "Field engineer", count: 1, salary: 7000, start: 10 }, { name: "Sales lead", count: 1, salary: 8000, start: 13 }],
    fixed: [{ name: "Lab and office", amount: 3000, start: 1 }, { name: "Insurance", amount: 600, start: 1, prepaid: true }, { name: "Accounting and legal", amount: 900, start: 1 }],
    assets: [{ name: "Lab equipment", amount: 40000, month: 2, life: 60, kind: "equipment" }, { name: "Patent filings", amount: 25000, month: 6, life: 180, kind: "intangible" }],
    sources: [{ type: "contribution", who: "Founders or owners", amount: 90000, month: 1 }, { type: "grant", who: "Government grant", amount: 275000, month: 5 }, { type: "note", who: "Angel investors", amount: 560000, month: 2, rate: 0.06, maturity: 30, cap: 6000000, discount: 0.2 },
      { type: "equity", who: "Venture capital fund", amount: 2000000, month: 18, preMoney: 10000000, pool: 0.12 }],
    valuation: { exitYear: 5, metric: "revenue", multiple: 4, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.35, investment: 300000 } }) },
  restaurant: { label: "Restaurant, café or shop", model: T({
    company: "Corner Bakehouse", form: "mmllc", homeShare: 1, launchMonth: 5, startupCosts: 8000, cashBuffer: 40000,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.locations)), { name: "Café", opens: "5, 29", buildOut: 220000, preOpening: 15000, deposit: 12000, salesMature: 85000, rampMonths: 6, costPct: 0.28, staff: 8, laborPerMonth: 21000, rentPerMonth: 8500, otherPerMonth: 3500, feesPct: 0.03, seasonality: [0.85, 0.85, 0.95, 1, 1.05, 1.05, 1, 1, 1.05, 1.05, 1.05, 1.1] }),
      Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.contracts)), { name: "Catering orders", value: 1800, duration: 1, start: 8, newPerMonth: [4, 8, 12, 16, 18], billing: "monthly", costPct: 0.38, marketing: [300, 500, 500, 700, 700], commissionPct: 0, termsDays: 15, badDebtPct: 0.005 })],
    roles: [{ name: "Owners", count: 2, salary: 4500, start: 1, owner: true }, { name: "General manager", count: 1, salary: 5500, start: 4 }],
    fixed: [{ name: "Insurance", amount: 600, start: 4, prepaid: true }, { name: "Accounting and payroll service", amount: 600, start: 1 }, { name: "Software and point of sale", amount: 350, start: 4 }],
    assets: [], salesTax: { on: true, rate: 0.08 },
    sources: [{ type: "contribution", who: "Founders or owners", amount: 150000, month: 1 }, { type: "loan", who: "Bank or SBA lender", amount: 350000, month: 3, rate: 0.11, term: 120, io: 6 },
      { type: "loan", who: "Equipment lender", amount: 80000, month: 3, rate: 0.09, term: 60, io: 0 }, { type: "loan", who: "Bank or SBA lender", amount: 200000, month: 26, rate: 0.11, term: 120, io: 6 }, { type: "loc", who: "Bank or SBA lender", amount: 60000, month: 4, rate: 0.115 }],
    valuation: { exitYear: 5, metric: "ebitda", multiple: 3, targetMode: "multiple", targetMultiple: 3, irr: 0.25, laterDilution: 0, investment: 120000 } }) },
  app: { label: "Mobile app with subscriptions and ads", model: T({
    company: "Pocket Trails", form: "c", homeShare: 0.1, launchMonth: 6, startupCosts: 7000,
    streams: [Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.subscription)), { name: "Premium subscriptions", price: 6.99, billing: "annual", annualDiscountPct: 0.3, marketing: [4000, 12000, 20000, 30000, 40000], cac: 18, cacRise: 0.1, organic: [150, 400, 800, 1200, 1500], churn: 0.04, costPerSub: 0.3, feesPct: 0.15 }),
      Object.assign(JSON.parse(JSON.stringify(STREAM_BLANK.units)), { name: "Advertising, per thousand impressions", unitsPerMonth: [200, 900, 2500, 5000, 8000], price: 9, costPerUnit: 0, feesPct: 0.3, termsDays: 45 })],
    roles: [{ name: "Founders", count: 2, salary: 4500, start: 1, owner: true }, { name: "Mobile developer", count: 1, salary: 8500, start: 3 }, { name: "Growth marketer", count: 1, salary: 6000, start: 12 }],
    fixed: [{ name: "Cloud, maps and tools", amount: 1100, start: 1 }, { name: "Accounting and legal", amount: 600, start: 1 }],
    assets: [{ name: "Computers and test phones", amount: 9000, month: 1, life: 36, kind: "equipment" }],
    sources: [{ type: "contribution", who: "Founders or owners", amount: 55000, month: 1 }, { type: "safe", who: "Angel investors", amount: 450000, month: 2, cap: 6000000, discount: 0.2 }, { type: "equity", who: "Venture capital fund", amount: 1500000, month: 22, preMoney: 9000000, pool: 0.12 }],
    valuation: { exitYear: 5, metric: "revenue", multiple: 4, targetMode: "multiple", targetMultiple: 10, irr: 0.5, laterDilution: 0.35, investment: 350000 } }) }
};

/* ---------- Evidence labels: default by field name ---------- */
const EV_DEFAULT = { price: "e", rate: "e", aov: "e", value: "e", unitCost: "e", costPerUnit: "e", costPerSub: "e", costPct: "e", costPerHour: "e", salesMature: "u", hours: "u", newPerMonth: "u", unitsPerMonth: "u",
  "dtc.cac": "u", cac: "u", "dtc.repeatRate": "u", "dtc.lapseRate": "u", churn: "u", organic: "u", takeRate: "e", ordersPerBuyer: "u", "wholesale.newAccounts": "u", "wholesale.unitsPerAccount": "u",
  "dtc.marketing": "e", marketing: "e", "wholesale.retailMargin": "e", "dtc.unitsPerOrder": "u", rampMonths: "u", laborPerMonth: "e", rentPerMonth: "e", buildOut: "e" };
const EV_KEYS_TOP = ["homeShare", "launchMonth", "roles", "benefits", "startupCosts", "rdMonthly", "fixed", "assets", "sources", "ownerFedRate", "workersCompPct"];

/* ---------- Guidance ---------- */
const G = {
  template: ["A starting example for a type of business. Loading one replaces every input with its example numbers.", "Pick the closest type, then change the revenue streams, people and costs to yours. A business can combine several streams.", "Keeping the example numbers. They are illustrative."],
  form: ["How the business is organized for law and tax. It decides who pays income tax, how owners are paid, and what the equity section is called.", "Founders who plan to raise from angels or VCs usually form a C corporation. Many small businesses start as an LLC. Compare forms here, then confirm with a CPA and a lawyer.", "Choosing a form that blocks the money you plan to raise. VC funds generally cannot invest in an S corporation, and a sole proprietorship cannot sell shares."],
  state: ["The state where the business is based. Its taxes, payroll rates and rules load from the research files.", "Use the state of incorporation only if you also operate there. Taxes follow where you do business.", "Assuming one state's rules apply everywhere."],
  local: ["A city or district with its own business tax, if you are based there.", "Check your city's finance department.", "Leaving out a city tax, such as New York City's or San Francisco's."],
  homeShare: ["The share of your sales to customers in your home state. Most states tax only their share of income and receipts.", "Look at where your customers are. A café is close to 100%, and a company that ships nationwide may be far lower.", "Using 100% for a business that sells across the country. Selling into other states can also create tax filings there, which the Taxes and rules tab shows for sales tax."],
  startMonth: ["The month the plan starts. Each model year runs 12 months from here, and taxes are worked out on the same years.", "", "Pass-through businesses usually file on the calendar year, so a non-January start is an approximation for them."],
  activity: ["The activity this revenue counts as for a gross receipts tax that taxes activities at different rates, such as Washington's B&O tax. Selling goods to consumers is retailing, selling to stores for resale is wholesaling, and making goods is manufacturing.", "Washington's Department of Revenue lists the classifications. Software subscriptions (remote access software) and, from October 2025, most information technology services count as retailing.", "Using the service rate for sales of goods. In Washington it is about three times the retailing rate."],
  storeActivity: ["The activity your sales to stores count as. Selling goods to stores for resale is wholesaling.", "", ""],
  incDE: ["Many startups form in Delaware but operate elsewhere. Delaware then charges its annual franchise tax or LLC tax, on top of the taxes where you operate.", "Your formation documents show the state.", "Forming in Delaware and forgetting to register and pay tax in the state where you actually work."],
  existing: ["Tick this for a business that is already running. You then enter what it owns and owes today, and the plan starts from there.", "Use your latest balance sheet from your bookkeeping.", "Starting an existing business from zero, which hides its debts and its cash."],
  launchMonth: ["The month the first customer is served. Month 1 is the first month of the plan.", "Count back from your supplier, build or hiring plan.", "Booking a full year of sales in year 1."],
  ownerFedRate: ["The federal income tax rate on the owners' last dollars of income, for pass-through forms.", "Ask the owners' tax preparer. Example only.", "Forgetting that owners owe tax on profit even when they take no cash out."],
  ownerStateRate: ["The owners' state and city income tax rate on business profit, for pass-through forms. It starts from the state's typical rate.", "From the owners' state brackets.", "Leaving out state tax on owners."],
  taxDistPct: ["The share of the owners' tax on business profit that the company pays out to them so they can pay it.", "Many operating agreements require tax distributions.", "Treating tax distributions as an expense. They reduce equity."],
  payoutPct: ["Dividends or extra distributions, as a share of last year's profit, paid each April.", "Usually 0 while the business is growing.", "Paying out cash the plan needs."],
  founderShares: ["Shares or units the founders hold before outside investors, used for the ownership table.", "From the incorporation documents.", "Using a tiny number of shares."],
  cashBuffer: ["The least cash you want in the bank at the worst month. A line of credit also draws to keep this amount.", "Many founders use two to three months of fixed costs. Example only.", "Raising exactly the lowest balance, with nothing for surprises."],
  roles: ["Everyone who works in the business, with pay per person per month. Tick Owner for owners and Contractor for people paid on invoices. In a corporation owners are on payroll. In a sole proprietorship or single-member LLC owner pay is a draw, and in a partnership LLC it is a guaranteed payment, with no payroll tax in either case. Location staff are added from each location.", "Use market pay for each role, then decide what the owners can live on.", "Leaving owners unpaid. In an S corporation the IRS expects a reasonable salary for owners who work in the business."],
  benefits: ["Health insurance and other benefits per employee per month.", "Get a quote for a small group plan or a stipend.", "Folding benefits into payroll taxes."],
  workersCompPct: ["Workers' compensation insurance as a share of wages. Rates depend on the state and the type of work.", "Get a quote from an insurer. Office work is far cheaper than kitchens or construction.", "Leaving it out. Most states require it once you have employees."],
  raisePct: ["Annual raise for everyone."],
  startupCosts: ["One-time set-up costs, such as forming the company, legal work and brand design, paid in month 1.", "Get quotes.", "Calling these assets. They are expenses."],
  rdMonthly: ["Product development, such as prototypes, testing and certification, per month, from month 1.", "Quotes from designers, engineers and test labs.", "Leaving development out because no sales come in yet."],
  rdMonths: ["How many months development runs."],
  fixed: ["Monthly costs that do not move with sales, and the month each starts. Tick Paid yearly for costs paid 12 months ahead, such as insurance.", "Quotes, leases and price lists.", "Leaving out insurance."],
  inflation: ["Annual increase in fixed costs and benefits."],
  secDeposit: ["A security deposit for your space, paid once. It is an asset you get back when the lease ends.", "From the lease.", "Treating the deposit as rent."],
  assets: ["Things that last more than a year. Equipment, such as molds, tooling and computers, is depreciated. Intangibles, such as patents and trademarks, are amortized.", "Quotes from suppliers and lawyers.", "Expensing them all at once on the income statement."],
  salesTax: ["Sales tax you collect from customers and pay to the state the next month. It is not your revenue or your cost.", "Find the combined state and local rate for where you sell.", "Counting sales tax as revenue."],
  sources: ["Every source of money, when it arrives and on what terms. Start with the owners' own money. Outside money the plan needs, at the top, shows the gap, and you add loans, investors or grants to cover it.", "Talk to the lenders and investors you would approach. Fundraising usually takes several months.", "Planning money to arrive after cash runs out."],
  opening: ["What the business owns and owes on the first day of the plan. Equity is worked out as what it owns minus what it owes.", "From your latest balance sheet.", "Leaving out loans or money owed to suppliers."],
  /* stream fields */
  price: ["What a customer pays you for one unit, before sales tax.", "Use prices people actually paid in a test, or compare the products they would buy instead.", "Using the price people said they would pay in an interview."],
  priceRise: ["How much you raise the price each year.", "", "Raising costs every year but never the price."],
  discountPct: ["Average discounts, promotions and write-downs, as a share of the list price.", "From your test sales and promotion plan.", "Planning at list price when most sales are discounted."],
  unitCost: ["Landed cost of one unit, meaning the factory price plus freight, duties and packaging.", "Get written quotes from at least two manufacturers at your first order size.", "Using the price at large volume for your first, small order."],
  shrinkPct: ["Stock lost, damaged or written off, as a share of units sold.", "From your warehouse and your category.", "Assuming every unit bought gets sold."],
  coverMonths: ["Months of upcoming sales you keep in stock.", "Set it from the lead time and the cost of a stock-out.", "Keeping too little and losing sales, or too much and running out of cash."],
  leadMonths: ["Months between placing an order and receiving the goods.", "Ask the factory for production time and add shipping.", "Paying for stock the month you sell it."],
  depositPct: ["The share of each order you pay the supplier when you place it.", "Read the supplier's quote.", "Leaving deposits out."],
  supplierDays: ["Days after delivery that you pay the rest.", "New companies often pay on delivery, which is 0.", "Assuming long credit terms before the supplier knows you."],
  "dtc.cac": ["What it costs in marketing to win one new customer in year 1.", "Divide test ad spend by the customers it produced. Use orders, not clicks or sign-ups.", "Using early results from friends and followers."],
  cac: ["What it costs in marketing to win one new customer in year 1.", "Divide test ad spend by the customers it produced.", "Using early results from friends and followers."],
  "dtc.repeatRate": ["The share of past customers who order again in a given month.", "Track reorders from your first customers.", "Copying a subscription company's repeat rate for a product people buy once."],
  "dtc.lapseRate": ["The share of past customers who stop buying from you each month.", "From your reorder data.", "Assuming customers stay forever."],
  "wholesale.retailMargin": ["The store's share of the shelf price. You receive the rest.", "Ask buyers in your category, or check a distributor's terms sheet.", "Using your online price as store revenue."],
  "wholesale.termsDays": ["Days stores take to pay you.", "Read the payment terms in the vendor agreement.", "Treating store sales as cash in the month you ship."],
  churn: ["The share of subscribers or buyers who leave each month.", "From your first cohorts. Yearly plans lose subscribers only at renewal.", "Using an industry average with no evidence from your own customers."],
  organic: ["New customers per month who find you without paid marketing, such as referrals, search and word of mouth.", "From your sign-ups that came without ads.", "Counting on word of mouth that has not happened yet."],
  billing: ["How customers pay. Yearly billing brings cash in early, which sits as deferred revenue until it is earned month by month.", "", "Counting a yearly payment as revenue in the month it arrives."],
  takeRate: ["Your share of each order. With most marketplaces only this share is your revenue.", "Compare what similar marketplaces charge each side.", "Reporting the full order value as revenue when you are only the agent."],
  reportGross: ["Tick only if you control the goods or service and set the price, so you are the seller (principal) under the accounting rules. Otherwise only your take is revenue.", "Ask your accountant.", "Ticking it to make revenue look larger."],
  hours: ["Hours billed to clients per month, by year.", "Start from the hours your team can sell. 60% to 75% of working hours is a common target for consultants. Example only.", "Assuming every working hour is billable."],
  value: ["Average value of one contract.", "From proposals and signed deals so far.", "Using the biggest deal as the average."],
  duration: ["Months to deliver one contract. Revenue is earned evenly over these months.", "", "Booking the whole contract as revenue at signing."],
  opens: ["The plan months when each location opens, separated by commas. Build-out, deposit and pre-opening costs come the month before.", "", "Opening a second site before the first one works."],
  salesMature: ["Sales per month once a location has ramped up.", "From similar sites, landlord data or a test pop-up.", "Using a busy month as the average."],
  rampMonths: ["Months for a new location to reach mature sales.", "", "Assuming full sales on day one."],
  laborPerMonth: ["Total staff wages per location per month. Payroll taxes are added.", "Build it from a shift schedule.", "Leaving the owner's own hours out of the schedule."],
  unitsPerMonth: ["Units sold per month, by year.", "", "Growing units without the marketing or sales that would produce them."]
};

/* ---------- Federal rules shown with sources (WT-20) ---------- */
const FED_RULES = [
  ["Federal corporate income tax", "21%", "26 U.S.C. 11(b)", "https://www.law.cornell.edu/uscode/text/26/11", "v", "c"],
  ["Federal losses carried forward", "Indefinitely, up to 80% of a later year's taxable income, no carryback", "26 U.S.C. 172", "https://www.law.cornell.edu/uscode/text/26/172", "v", ""],
  ["Start-up costs, federal", "$5,000 at once (reduced above $50,000), the rest over 180 months from the first sale", "26 U.S.C. 195", "https://www.law.cornell.edu/uscode/text/26/195", "v", ""],
  ["Equipment, federal", "100% bonus depreciation for property acquired after January 19, 2025", "26 U.S.C. 168(k), IRS Notice 2026-11", "https://www.irs.gov/pub/irs-drop/n-26-11.pdf", "v", ""],
  ["Product development (research), federal", "Deducted in the year paid (section 174A, from 2025)", "26 U.S.C. 174A", "https://www.law.cornell.edu/uscode/text/26/174A", "v", ""],
  ["Pass-through income", "No federal tax on the business. Owners pay income tax on their share, with the 20% qualified business income deduction", "26 U.S.C. 199A", "https://www.law.cornell.edu/uscode/text/26/199A", "v", "s mmllc smllc sp"],
  ["Self-employment tax", "12.4% Social Security (to $184,500 in 2026) and 2.9% Medicare, on 92.35% of net earnings, half deductible", "IRS Topic 554", "https://www.irs.gov/taxtopics/tc554", "v", "mmllc smllc sp"],
  ["Social Security, employer", "6.2% on wages up to $184,500 per person in 2026", "IRS Publication 15 (2026)", "https://www.irs.gov/pub/irs-pdf/p15.pdf", "v", ""],
  ["Medicare, employer", "1.45% on all wages", "IRS Publication 15 (2026)", "https://www.irs.gov/pub/irs-pdf/p15.pdf", "v", ""],
  ["Federal unemployment tax", "0.6% on the first $7,000 per person, after the state credit", "IRS Publication 15 (2026)", "https://www.irs.gov/pub/irs-pdf/p15.pdf", "v", ""]
];
const LEFT_OUT = [
  "Income and gross receipts taxes in other states where you sell. Sales tax in other states is modeled, at each state's general rate, on the Taxes and rules tab.",
  "Sales tax rates by product and place. One combined rate is used for taxable sales in your home state, and each other state's general rate once you must collect there.",
  "Deferred taxes from timing differences between the books and the tax return, and the elective pass-through entity taxes.",
  "Estimated tax payments. Each year's tax is paid in April after the year ends, by the company or through distributions to owners.",
  "Owners' personal taxes beyond the business. Owner losses carry to later years rather than offsetting other income.",
  "Pre-launch wages and rent that may also count as start-up costs for tax.",
  "The research credit and its payroll tax offset.",
  "SAFE and convertible note accounting at fair value. Both are carried at the cash received (plus interest for notes) until they convert.",
  "Liquidation preferences, warrants and option exercises on the cap table.",
  "Leases as assets and liabilities under ASC 842. Rent is expensed as paid, which most small private companies may choose for short leases.",
  "For an existing business, the last year's actual results, and timing differences already on its books."
];

/* ---------- Rule sets ---------- */
const RULE_METRICS = {
  revenueInYear: "Revenue in a year", netIncomeInYear: "Net income in a year", outsideEquity: "Money raised from investors (SAFEs, notes, rounds, crowdfunding)", fundingTypes: "Funding types allowed",
  forms: "Legal forms allowed", ownerPayMin: "Owner pay per owner per year", cashFloor: "Lowest cash", balance: "Statements balance", profitByYear: "Operating profit by the end of a year", founderShareMin: "Founders' share after the last round"
};
const EXAMPLE_RULESET = {
  name: "Example business plan competition (illustrative, not a real competition's rules)",
  layout: "plan",
  checks: [
    { metric: "balance", label: "The statements balance in every period" },
    { metric: "revenueInYear", year: 5, min: 3000000, label: "Revenue of at least $3,000,000 in year 5" },
    { metric: "outsideEquity", min: 250000, max: 1000000, label: "Investor money between $250,000 and $1,000,000" },
    { metric: "ownerPayMin", min: 40000, label: "Each owner paid at least $40,000 a year" },
    { metric: "cashFloor", min: 0, label: "Cash never below zero" },
    { metric: "profitByYear", year: 3, label: "Operating profit by the end of year 3" }
  ]
};

/* ---------- Plain explanations for every input (2026-12-02). The first item of each G entry shows under the input; the rest opens with the i button. ---------- */
Object.assign(G, {
  company: ["The name shown at the top of the statements. It changes no numbers."],
  name: ["A name for this revenue stream, used in the tables. It changes no numbers."],
  startYear: ["The calendar year of the plan's first month. It sets the dates in the tables."],
  secDepositMonth: ["The plan month you pay the security deposit, usually when you sign the lease. Month 1 is the first month of the plan."],
  "salesTax.on": ["Tick this if you charge customers sales tax. The tax passes through your bank account to the state and is never your revenue.", "Most states tax sales of physical goods. Many services and software sales are exempt, depending on the state.", "Leaving it unticked for taxable goods, so the cash you owe the state looks like yours."],
  "salesTax.rate": ["The combined state and local sales tax rate you charge, as a percentage of the sale.", "Look up the rate for the address where your customers receive the goods.", "Using only the state rate and leaving out the county and city."],
  "opening.cash": ["Money in the business bank accounts on the first day of the plan.", "From your bank statements or your latest balance sheet.", ""],
  "opening.ar": ["Money customers owe you for sales already made. The plan collects it in month 1.", "Accounts receivable on your balance sheet.", "Counting invoices that will never be paid."],
  "opening.ap": ["Money you owe suppliers for goods or services already received. The plan pays it in month 1.", "Accounts payable on your balance sheet.", "Leaving out credit card balances owed to suppliers."],
  "opening.equipNet": ["What you paid for equipment you already own, minus the depreciation already taken.", "Equipment, net of accumulated depreciation, on your balance sheet.", "Using what the equipment would sell for today."],
  "opening.equipLife": ["How many more months that equipment will be depreciated.", "From your depreciation schedule or your accountant.", ""],
  "opening.paidIn": ["The total the owners have put into the business so far, as equity rather than loans.", "Paid-in capital or contributed capital on your balance sheet.", "Including loans from owners. Enter those under Money in as loans already borrowed."],
  "opening.priorRevenue": ["Sales in the 12 months before the plan starts. Some state taxes use last year's sales to decide whether you owe them and at what rate.", "From your income statement.", ""],
  "opening.fedNol": ["Past tax losses the corporation can still use to cut its federal tax. The plan uses up to 80% of each year's taxable income.", "From your last federal tax return or your accountant.", "Entering the total of all past losses, including ones already used."],
  "opening.stateNol": ["Past tax losses the corporation can still use against state tax.", "From your last state tax return or your accountant.", ""],
  "opening.ownerNol": ["Past business losses the owners can still use against their own tax on the business's profit.", "From the owners' tax returns or their tax preparer.", ""],
  costRise: ["How much your cost per unit goes up each year.", "Ask suppliers how often they change prices.", "Keeping costs flat for five years."],
  salesTaxable: ["Tick this if customers pay sales tax on this stream. It only works when We collect sales tax is ticked under Other costs.", "", ""],
  "dtc.on": ["Tick this if you sell online straight to customers, through your own site or a platform. The boxes below then apply."],
  "dtc.marketing": ["Ad and promotion spend per month, for each year. New customers each month equal this spend divided by the cost to win one customer.", "Start from a test budget and the customers it produced.", "Planning growth with no marketing money behind it."],
  "dtc.prelaunchMarketing": ["Marketing spend in each of the two months before the first sale, to build a waiting list. It wins no customers in the plan by itself.", "", ""],
  cacRise: ["How much the cost to win a customer goes up each year. It usually rises as the easiest customers are already won.", "", "Assuming the year 1 cost holds as you spend more."],
  "dtc.unitsPerOrder": ["The average number of units in one online order.", "From your test orders.", ""],
  "dtc.returnsPct": ["The share of online sales refunded because customers send the goods back.", "From your test orders or your category.", ""],
  "dtc.feesPct": ["Card, payment and online store fees, as a share of online sales.", "Read your payment processor's and store platform's fee pages.", "Leaving out the platform's own share on top of card fees."],
  "dtc.shipPerOrder": ["What you pay to pack and ship one order. Leave out any shipping the customer pays you.", "Get rates from your shipping carrier or fulfillment company.", ""],
  startCustomers: ["Customers who already buy from you when the plan starts.", "From your sales records.", ""],
  "wholesale.on": ["Tick this if stores or distributors buy your product to resell it. The boxes below then apply."],
  "wholesale.start": ["The plan month the first store order arrives. Month 1 is the first month of the plan.", "Stores often plan their shelves months ahead.", "Expecting store orders in the month you launch."],
  "wholesale.newAccounts": ["New stores that start ordering each month, for each year.", "From buyer meetings and trade shows.", ""],
  "wholesale.unitsPerAccount": ["Units an average store buys from you each month.", "Ask buyers how fast similar products sell in their stores.", ""],
  "wholesale.churn": ["The share of stores that stop ordering each month."],
  "wholesale.allowancesPct": ["What stores take back for promotions, damaged goods and penalties, as a share of what they owe you.", "Read the vendor agreement.", "Leaving these out. In grocery and big-box stores they can be large."],
  "wholesale.badDebtPct": ["The share of store invoices that are never paid.", "", ""],
  "wholesale.commissionPct": ["What a sales representative earns, as a share of store sales they bring in.", "", ""],
  startAccounts: ["Stores that already order from you when the plan starts."],
  openingInventory: ["What you paid for the stock you already hold when the plan starts.", "From your inventory records or balance sheet.", ""],
  annualDiscountPct: ["The discount a subscriber gets for paying a year in advance, as a share of 12 monthly payments."],
  marketing: ["Marketing spend per month, for each year. Where there is a cost to win a customer, new customers each month equal this spend divided by that cost.", "Start from a test budget and what it produced.", "Planning growth with no marketing money behind it."],
  costPerSub: ["What it costs each month to serve one subscriber, such as hosting, support or the goods in a box.", "Add up the monthly costs that grow with each subscriber.", "Leaving out customer support."],
  feesPct: ["Card, payment and platform fees, as a share of these sales.", "Read your payment processor's fee page.", ""],
  commissionPct: ["What salespeople or referrers earn, as a share of the sales they bring in.", "", ""],
  termsDays: ["How many days customers take to pay an invoice. Cash arrives that much later than the sale.", "Read your payment terms, then allow for late payers.", "Treating invoiced sales as cash in the month of the sale."],
  badDebtPct: ["The share of invoices that are never paid.", "", ""],
  startSubs: ["Subscribers who are already paying when the plan starts."],
  aov: ["The average amount a buyer pays for one order, before your share is taken out."],
  ordersPerBuyer: ["How many orders an active buyer places in a month, on average. 0.5 means one order every two months.", "From your test buyers.", ""],
  paymentCostPct: ["What you pay to process payments, as a share of each order's full value."],
  startBuyers: ["Buyers already active when the plan starts."],
  rate: ["What you charge clients for one hour of work."],
  rateRise: ["How much you raise the hourly rate each year."],
  costPerHour: ["What you pay a contractor for each hour billed to a client. Enter 0 if your own staff, listed under People, do the work."],
  start: ["The plan month the first contract is signed. Month 1 is the first month of the plan."],
  newPerMonth: ["New contracts signed per month, for each year. 0.25 means one contract every four months.", "From your sales pipeline and how many proposals turn into deals.", "Counting every proposal as a deal."],
  costPct: ["Direct costs as a share of this stream's revenue, such as materials, food or subcontractors.", "Price your direct costs on a real order or project.", "Leaving out waste and rework."],
  buildOut: ["Construction, fit-out and equipment for one location, paid the month before it opens and depreciated over the life below.", "Get quotes from contractors and equipment suppliers.", "Leaving out permits and design fees."],
  buildOutLife: ["Months over which the build-out is depreciated, often the length of the lease."],
  preOpening: ["One-time costs before a location opens, such as hiring, training and opening supplies. They are expenses."],
  deposit: ["The security deposit on each location's lease. It is an asset you get back when the lease ends."],
  staff: ["How many people work at each location. Their pay is set by the next box."],
  rentPerMonth: ["Rent for one location each month."],
  otherStates: ["The states outside your home state where your customers are, with each one's share of all your sales. Leave it empty and the sales outside your home state are spread over the other states by population. Any share you do not list is spread the same way.", "Use the shipping addresses of your orders, or your target markets. A business that ships nationwide can leave it empty.", "Forgetting that passing a state's threshold means registering, collecting and filing there, even with no office in that state."],
  otherPerMonth: ["Utilities, cleaning, repairs and other running costs for one location each month."],
  costPerUnit: ["What one more unit costs you to deliver, such as hosting, licensing fees or materials.", "Add up the costs that grow with each unit sold.", "Leaving out costs that seem small per unit but add up at volume."]
});

/* Money in: what each box on a source card means. TYPE overrides the general meaning for one kind of source. */
const FIELD_HELP = {
  who: "Who provides the money. It names the source in the tables and in the ownership table.",
  amount: "How much money comes in, in dollars.",
  month: "The plan month the money arrives. Month 1 is the first month of the plan, and month 13 is the first month of year 2.",
  cap: "The most the company can be valued at when this money turns into shares. A lower cap gives the investor more shares.",
  discount: "The investor's discount on the next round's share price. They get the cheaper of the cap price and the discounted price.",
  rate: "Interest a year, as a percentage of what is owed.",
  maturity: "Months until the note is due if no priced round has happened.",
  preMoney: "What the company is worth just before this money comes in. The investors' share is about the amount divided by the pre-money valuation plus the amount.",
  pool: "Shares set aside for future employees, as a share of the company right after the round.",
  fee: "The share of the money raised that the platform keeps.",
  term: "Months to repay the loan in full, counting any interest-only months.",
  io: "Months at the start when you pay only the interest. Repaying the amount starts after them.",
  share: "The share of each month's revenue paid to the lender until the full repayment is reached.",
  multiple: "The total you repay as a multiple of the amount. 1.4 means you repay $1.40 for every $1."
};
const SRC_FIELD_HELP = {
  loc: { amount: "The credit limit, meaning the most you can draw. Money is drawn only when cash would fall below the buffer.", month: "The plan month the line of credit becomes available." },
  note: { rate: "Interest a year. It is not paid in cash. It adds to what turns into shares." },
  preorder: { amount: "What customers pay before launch, in total.", fee: "The share the crowdfunding platform and payment processor keep." },
  safe: { cap: "The post-money valuation cap. A lower cap gives the investor more shares." },
  grant: { amount: "The grant or prize, in dollars. It is not repaid and buys no ownership." }
};

/* Columns of the input tables. */
const COL_HELP = {
  roles: "Role is the job title. People is how many hold it. Pay a month is the pay for one person. From month is the plan month they start. Tick Owner for owners of the business and Contractor for people paid on invoices, with no payroll taxes or benefits.",
  fixed: "Cost is a name for it. Per month is the amount each month. From month is the plan month it starts. Tick Paid yearly to pay 12 months at once, as insurance is.",
  otherStates: "State is where the customers are. Share of all sales is that state's part of your total sales, so 10 means 10%. Together with your home state's share it should not pass 100.",
  assets: "Item is a name. Cost is the price paid. Month bought is the plan month you pay for it. Life is the months over which its cost is spread on the income statement. Equipment is depreciated, and intangibles such as patents are amortized."
};

/* Valuation inputs on the Funding and valuation tab. */
const VC_HELP = [
  ["Investment in this round", "The money the investor puts in now."],
  ["Exit value based on", "Whether the future sale price is a multiple of revenue or of EBITDA (profit before interest, tax, depreciation and amortization)."],
  ["Using year", "The plan year, 1 to 5, whose revenue or EBITDA sets the sale price."],
  ["Multiple from comparable sales", "What buyers have paid for similar companies, as a multiple of revenue or EBITDA. 3 means a sale price of three times that year's figure."],
  ["Years to exit", "Years from this investment until the company is sold. It matters when the target is an annual return."],
  ["Target return", "What the investor needs back, as a multiple of the money (10 means ten times) or as an annual return."],
  ["Dilution from later rounds", "The share of the investor's stake that later rounds will take away before the sale."]
];

/* How to use the inputs, shown above the steps. */
const HOW_TO = [
  "Work through the steps from top to bottom. The example numbers are already filled in, so replace them with yours. Every result updates as you type.",
  "The line under each box says what it means. Press <b>i</b> for how to find the number and the most common mistake.",
  "Months are plan months. Month 1 is the first month of the plan, month 13 is the first month of year 2, and month 60 is the last.",
  "Enter percentages as whole numbers, so 5 means 5%. Boxes split into Year 1 to Year 5 take the monthly figure for each year.",
  "<b>Obs</b>, <b>Est</b> and <b>Unk</b> say how sure you are of a number. Observed means measured from real customers, quotes or records. Estimated means a reasoned guess from research or similar businesses. Unknown means a placeholder. They change no numbers. The bar at the top counts them, and the What moves it tab shows which ones matter most."
];

global.AppData = { SRC, FIELD, PCT_FIELDS, WHO, SRC_BLANK, STREAM_TYPES, STREAM_FIELDS, STREAM_BLANK, TEMPLATES, EV_DEFAULT, EV_KEYS_TOP, G, FED_RULES, LEFT_OUT, RULE_METRICS, EXAMPLE_RULESET, SEASON_FLAT, FIELD_HELP, SRC_FIELD_HELP, COL_HELP, VC_HELP, HOW_TO };
})(typeof window !== "undefined" ? window : globalThis);
