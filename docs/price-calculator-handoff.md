# Price Calculator: handoff for adding it to the management tool

**Give this whole file to Claude in the management tool's project.** Everything it needs is below: the instructions, the pricing rules, the pricing code, test cases, and a complete working reference page.

---

## Instructions for Claude

Add a **Price Calculator** to this management tool for Aurora Promotions, a promotional products company. Staff enter the **net costs** of an order and get the selling price.

1. Look at how this project is built (framework, routing, navigation, styling, components) and add the calculator as a new page or tool that matches the existing look and patterns. Add it to the main navigation.
2. Use the `priceQuote` function in Part 2 for **all** math. Copy it in as is, converting to TypeScript or the project's language if needed, without changing the formulas. Don't do pricing math inside UI components.
3. Build the screen from the requirements in Part 3. Part 5 is a working standalone version to use as a reference for layout and behavior. Don't embed it as an iframe; rebuild it with the project's own components.
4. Add the test cases in Part 4 as automated tests if the project has a test setup. Otherwise check them by hand. Every number must match.
5. Don't change any existing features. Don't save anything to the database unless asked; this is a calculator only.
6. Tell me where to find it when done, and which test cases passed.

---

## Part 1: Pricing rules (must match exactly)

All inputs are **net costs**. Margin is applied per cost type with: **sell price = net cost ÷ (1 − margin)**.

| Cost | Entered as | Margin | Formula |
|---|---|---|---|
| Net unit cost | per unit | 40% (default) | ÷ 0.6 |
| Net run charge | per unit | 40% (same as unit) | ÷ 0.6 |
| Net setup cost | whole order | 20% (default) | ÷ 0.8 |
| Other fixed costs (LTM, second setup, etc.) | whole order | 20% (same as setup) | ÷ 0.8 |
| Shipping | whole order | **none** | at cost |

- **Unit price before shipping** = unit sell + run sell + (setup sell + other fixed sell) ÷ quantity
- **Final unit price** = unit price before shipping + shipping ÷ quantity
- **Total price** = (unit sell + run sell) × quantity + setup sell + other fixed sell + shipping
- **Margin amount** = total price before shipping − total net cost before shipping (shipping is never part of margin)
- **Overall margin %** = margin amount ÷ price before shipping × 100

Input handling:
- A quantity that's blank or 0 is treated as 1. Decimals are rounded down.
- Blank or negative costs are treated as 0.
- Margins can be edited. A blank margin uses the default, and margins are capped at 95%.
- Quick-pick buttons set the unit and run margin to **40%, 35%, 30% or 25%**. The fixed-cost margin stays at 20% unless edited.

---

## Part 2: Pricing code (`priceQuote.js`)

```js
/**
 * Promo product pricing (Aurora Promotions).
 * All cost inputs are NET costs. Margin is applied per cost type:
 *   sell = net / (1 - margin)     e.g. 40% -> net / 0.6, 20% -> net / 0.8
 *   - Unit cost and run charge (per unit): unitMargin, default 40%
 *   - Setup and other fixed costs (LTM, second setup), whole order: fixedMargin, default 20%
 *   - Shipping, whole order: no margin, passed through at cost
 * Final unit price = unit sell + run sell + (setup sell + other fixed sell) / qty + shipping / qty
 */
export const DEFAULT_UNIT_MARGIN = 0.40;
export const DEFAULT_FIXED_MARGIN = 0.20;
export const MARGIN_OPTIONS = [0.40, 0.35, 0.30, 0.25]; // quick picks for unit & run margin
export const MAX_MARGIN = 0.95;

const money = v => Math.max(0, Number(v) || 0);                        // blank/negative -> 0
const clampMargin = (v, def) =>
  Math.min(MAX_MARGIN, Math.max(0, v === undefined || v === null || v === "" ? def : Number(v) || 0));

export function priceQuote({
  qty, unitNet, runCharge, setup, otherFixed, shipping,
  unitMargin = DEFAULT_UNIT_MARGIN, fixedMargin = DEFAULT_FIXED_MARGIN,
} = {}) {
  const q = Math.max(1, Math.floor(Number(qty) || 0));                  // 0/blank -> 1
  const mU = clampMargin(unitMargin, DEFAULT_UNIT_MARGIN);
  const mF = clampMargin(fixedMargin, DEFAULT_FIXED_MARGIN);
  const net = { unit: money(unitNet), run: money(runCharge), setup: money(setup), otherFixed: money(otherFixed), shipping: money(shipping) };

  const sell = {
    unit: net.unit / (1 - mU),
    run: net.run / (1 - mU),
    setup: net.setup / (1 - mF),
    otherFixed: net.otherFixed / (1 - mF),
    shipping: net.shipping,                                            // no margin
  };

  const priceBeforeShipping = (sell.unit + sell.run) * q + sell.setup + sell.otherFixed;
  const costBeforeShipping = (net.unit + net.run) * q + net.setup + net.otherFixed;
  const totalPrice = priceBeforeShipping + sell.shipping;
  const marginAmount = priceBeforeShipping - costBeforeShipping;       // shipping excluded

  return {
    qty: q, unitMargin: mU, fixedMargin: mF, net, sell,
    unitPriceBeforeShipping: priceBeforeShipping / q,
    shippingPerUnit: sell.shipping / q,
    finalUnitPrice: totalPrice / q,
    priceBeforeShipping, costBeforeShipping, totalPrice, marginAmount,
    overallMarginPct: priceBeforeShipping > 0 ? (marginAmount / priceBeforeShipping) * 100 : 0,
  };
}
```

Example:
```js
const r = priceQuote({ qty: 100, unitNet: 2, runCharge: 0.5, setup: 50, otherFixed: 25, shipping: 40 });
r.finalUnitPrice   // 5.504166...  -> show as $5.5042
r.totalPrice       // 550.4166...  -> show as $550.42
```

---

## Part 3: Screen requirements

**Inputs (left column, or top on phones):**
- Quantity ordered
- Per-unit costs, labeled "40% margin": Net unit cost ($), Net run charge per unit ($), Margin on unit and run (%, default 40) with quick-pick buttons for 40%, 35%, 30% and 25%
- Fixed costs for the whole order, labeled "20% margin": Net setup cost ($), Other fixed costs ($, hint "LTM, second setup, etc."), Margin on fixed costs (%, default 20)
- Shipping for the whole order, labeled "No margin": Shipping cost ($)
- Buttons: **Load example**, **Reset margins** (back to 40% and 20%), **Clear all**
- A warning "Margins are capped at 95%." when a margin over 95 is typed

**Results (update live as the user types):**
- Four summary tiles:
  - **Final unit price**, the main highlighted figure, with "incl. setup & shipping" underneath
  - **Total price**, with the number of units
  - **Overall margin %**, with "shipping excluded"
  - **Margin amount**
- **Price build-up table** with columns Item, Net cost, Margin, Sell price, Sell per unit and Order total. Rows: Unit cost, Run charge, Setup, Other fixed, **Subtotal (before shipping)**, Shipping (margin shown as "none"), **Total**.
- **Compare unit & run margins table**: one column each for 40% (marked "standard"), 35%, 30% and 25%, with the fixed margin held at its current value. Rows: Unit sell price, Run charge sell price, Unit price before shipping, **Final unit price**, **Total price**, Margin amount, Overall margin. Highlight the column for the currently selected margin.
- A short formula note: "Sell price = net cost ÷ (1 − margin). 40% → ÷ 0.6, 20% → ÷ 0.8"

**Formatting:**
- US dollar format. Per-unit amounts show up to 4 decimals (e.g. $3.3333). Order totals show 2 decimals.
- Line up numbers in tables using tabular digits.
- Must work on phones. Wide tables scroll sideways inside their own box; the page itself never scrolls sideways.
- Optional: remember the last entries in the browser (localStorage, wrapped in try/catch).

---

## Part 4: Test cases (all must pass)

| # | Inputs | Expected |
|---|---|---|
| A | qty 100, unit 2.00, run 0.50, setup 50, other fixed 25, shipping 40 (default margins) | unit sell 3.3333, run sell 0.8333, setup sell 62.50, other sell 31.25, **final unit 5.5042**, **total 550.42**, margin amount 185.42, overall margin 36.3% |
| B | Same as A, unit margin 30% | unit sell 2.8571, run sell 0.7143, **final unit 4.9089**, **total 490.89**, margin amount 125.89, overall 27.9% |
| C | qty 250, unit 3.10, run 0.85, setup 60, other fixed 40, shipping 85 | unit sell 5.1667, run sell 1.4167, setup sell 75.00, other sell 50.00, **final unit 7.4233**, **total 1,855.83**, margin amount 683.33, overall 38.6% |
| D | qty 0, unit 5.00, everything else blank | qty treated as 1, **final unit 8.3333**, **total 8.33**, margin amount 3.33, overall 40.0% |
| E | qty 50, unit −3, setup 100, unit margin 120% | unit treated as 0, unit margin capped at 95%, setup sell 125.00, **final unit 2.50**, **total 125.00**, margin amount 25.00, overall 20.0% |

Compare values rounded to the shown decimals.

---

## Part 5: Reference page (complete, working, standalone)

This is the live version at https://auroraswapro.github.io/Aurora-Promotions/price-calculator/. Use it as the reference for layout and behavior, and rebuild it with the management tool's own components and styles.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="../favicon.png">
<title>Price Calculator</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=Public+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;600&display=swap">
<style>
  /* Layout: net-cost quote sheet on the left, priced results on the right; stacks on phones. */
  :root {
    --bg: #f3f5f7; --card: #ffffff; --ink: #18202b; --muted: #5d6878;
    --line: #dce2e9; --field: #f7f9fb; --accent: #0b6e8a; --accent-soft: #e2f1f5;
    --accent-ink: #ffffff; --good: #18794e; --warn: #9a5b00;
    --display: "Archivo", "Helvetica Neue", Arial, sans-serif;
    --body: "Public Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
    --mono: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --bg: #10161d; --card: #18212b; --ink: #e5ebf1; --muted: #96a3b3;
      --line: #2a3644; --field: #121a22; --accent: #4cb8d6; --accent-soft: #15303b;
      --accent-ink: #0b1a20; --good: #4fd18f; --warn: #f0b45a; color-scheme: dark;
    }
  }
  :root[data-theme="dark"] {
    --bg: #10161d; --card: #18212b; --ink: #e5ebf1; --muted: #96a3b3;
    --line: #2a3644; --field: #121a22; --accent: #4cb8d6; --accent-soft: #15303b;
    --accent-ink: #0b1a20; --good: #4fd18f; --warn: #f0b45a; color-scheme: dark;
  }
  * { box-sizing: border-box; }
  body { background: var(--bg); color: var(--ink); font: 15px/1.5 var(--body); }
  .wrap { max-width: 1160px; margin: 0 auto; padding-block: 28px 56px;
    padding-left: max(16px, env(safe-area-inset-left, 0px));
    padding-right: max(16px, env(safe-area-inset-right, 0px)); }
  header { display: grid; gap: 4px; margin-bottom: 22px; }
  h1 { font: 800 1.75rem/1.15 var(--display); letter-spacing: -0.01em; margin: 0; text-wrap: balance; }
  .sub { color: var(--muted); margin: 0; max-width: 70ch; }
  .grid { display: grid; grid-template-columns: minmax(0, 360px) minmax(0, 1fr); gap: 20px; align-items: start; }
  @media (max-width: 900px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 18px; min-width: 0; }
  h2 { font: 700 1rem/1.3 var(--display); margin: 0 0 12px; }
  .inputs { display: grid; gap: 18px; }
  fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }
  legend { font: 600 .72rem/1 var(--body); text-transform: uppercase; letter-spacing: .07em;
    color: var(--muted); padding: 0; margin-bottom: 8px; width: 100%; }
  legend b { float: right; font-weight: 600; color: var(--accent); letter-spacing: .04em; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .row label { flex: 1; min-width: 0; }
  .row label small { display: block; color: var(--muted); font-size: .78rem; }
  .field { position: relative; width: 132px; flex: none; }
  .field.sm { width: 92px; }
  .field span { position: absolute; top: 50%; transform: translateY(-50%);
    color: var(--muted); font: 400 .9rem var(--mono); pointer-events: none; }
  .field span.pre { left: 10px; }
  .field span.post { right: 10px; }
  input { width: 100%; padding: 8px 10px 8px 24px; border: 1px solid var(--line); border-radius: 6px;
    background: var(--field); color: var(--ink); font: 400 .95rem var(--mono); text-align: right; }
  input.plain { padding-left: 10px; }
  input.pct { padding-left: 10px; padding-right: 26px; }
  input:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .hint { font-size: .8rem; color: var(--muted); margin: 0; }
  .btns { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn { padding: 9px 12px; border: 1px solid var(--line); border-radius: 6px; background: transparent;
    color: var(--ink); font: 500 .9rem var(--body); cursor: pointer; }
  .btn:hover { background: var(--accent-soft); }
  .results { display: grid; gap: 20px; min-width: 0; }
  .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  @media (max-width: 680px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .kpi { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 14px; min-width: 0; }
  .kpi .k { color: var(--muted); font-size: .78rem; }
  .kpi .v { font: 600 1.3rem/1.2 var(--mono); margin-top: 6px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .kpi .s { color: var(--muted); font-size: .75rem; margin-top: 4px; }
  .kpi.main { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .kpi.main .k, .kpi.main .s { color: var(--accent-ink); opacity: .85; }
  .good { color: var(--good); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { padding: 5px 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent;
    color: var(--ink); font: 500 .85rem var(--body); cursor: pointer; }
  .chip[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { padding: 9px 10px; border-bottom: 1px solid var(--line); text-align: right; white-space: nowrap; }
  td { font: 400 .9rem var(--mono); }
  th:first-child, td:first-child { text-align: left; font-family: var(--body); }
  thead th { color: var(--muted); font: 600 .8rem var(--body); }
  .sel { background: var(--accent-soft); }
  tr.strong td { font-weight: 600; }
  tr.top td { border-top: 2px solid var(--line); }
  td .tag { display: inline-block; font: 600 .72rem var(--body); padding: 1px 7px; border-radius: 999px;
    background: var(--accent-soft); color: var(--accent); }
  td .tag.none { background: transparent; border: 1px solid var(--line); color: var(--muted); }
  .formula { margin: 14px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; color: var(--muted); font-size: .85rem; }
  .formula code { font: 400 .82rem var(--mono); color: var(--ink); white-space: normal; }
  .warn { color: var(--warn); font-size: .82rem; margin: 0; }
</style>
</head>
<body style="margin:0">

<div class="wrap">
  <header>
    <h1>Price Calculator</h1>
    <p class="sub">Enter net costs. Unit cost and run charges get 40% margin, setup and other fixed costs get 20%, and shipping is passed through with no margin.</p>
  </header>

  <div class="grid">
    <form class="card inputs" id="form" autocomplete="off">
      <h2>Net costs</h2>

      <fieldset>
        <legend>Quantity</legend>
        <div class="row"><label for="qty">Quantity ordered</label>
          <div class="field"><input id="qty" class="plain" type="number" inputmode="numeric" min="1" step="1"></div></div>
      </fieldset>

      <fieldset>
        <legend>Per-unit costs <b id="lgUnit">40% margin</b></legend>
        <div class="row"><label for="unitNet">Net unit cost</label>
          <div class="field"><span class="pre">$</span><input id="unitNet" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
        <div class="row"><label for="runCharge">Net run charge / unit</label>
          <div class="field"><span class="pre">$</span><input id="runCharge" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
        <div class="row"><label for="mUnit">Margin on unit &amp; run<small>Default 40% (÷ 0.6)</small></label>
          <div class="field sm"><input id="mUnit" class="pct" type="number" inputmode="decimal" min="0" max="95" step="1"><span class="post">%</span></div></div>
        <div class="chips" id="chips" role="group" aria-label="Unit margin"></div>
      </fieldset>

      <fieldset>
        <legend>Fixed costs, whole order <b id="lgFixed">20% margin</b></legend>
        <div class="row"><label for="setup">Net setup cost</label>
          <div class="field"><span class="pre">$</span><input id="setup" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
        <div class="row"><label for="otherFixed">Other fixed costs<small>LTM, second setup, etc.</small></label>
          <div class="field"><span class="pre">$</span><input id="otherFixed" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
        <div class="row"><label for="mFixed">Margin on fixed costs<small>Default 20% (÷ 0.8)</small></label>
          <div class="field sm"><input id="mFixed" class="pct" type="number" inputmode="decimal" min="0" max="95" step="1"><span class="post">%</span></div></div>
      </fieldset>

      <fieldset>
        <legend>Shipping, whole order <b>No margin</b></legend>
        <div class="row"><label for="shipping">Shipping cost</label>
          <div class="field"><span class="pre">$</span><input id="shipping" type="number" inputmode="decimal" min="0" step="0.01"></div></div>
      </fieldset>

      <p class="warn" id="warn" hidden>Margins are capped at 95%.</p>

      <div class="btns">
        <button class="btn" type="button" id="example">Load example</button>
        <button class="btn" type="button" id="defaults">Reset margins</button>
        <button class="btn" type="button" id="clear">Clear all</button>
      </div>
    </form>

    <div class="results">
      <div class="kpis">
        <div class="kpi main"><div class="k">Final unit price</div><div class="v" id="kUnit">$0.00</div><div class="s">incl. setup &amp; shipping</div></div>
        <div class="kpi"><div class="k">Total price</div><div class="v" id="kTotal">$0.00</div><div class="s" id="kQty">0 units</div></div>
        <div class="kpi"><div class="k">Overall margin</div><div class="v" id="kMargin">0%</div><div class="s">shipping excluded</div></div>
        <div class="kpi"><div class="k">Margin amount</div><div class="v good" id="kMarginAmt">$0.00</div><div class="s">profit on order</div></div>
      </div>

      <section class="card">
        <h2>Price build-up</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Item</th><th>Net cost</th><th>Margin</th><th>Sell price</th><th>Sell / unit</th><th>Order total</th></tr></thead>
            <tbody id="build"></tbody>
          </table>
        </div>
        <ul class="formula">
          <li><code>Sell price = net cost ÷ (1 − margin)</code>  40% → ÷ 0.6, 20% → ÷ 0.8</li>
          <li><code>Final unit price = unit sell + run sell + (setup sell + other fixed sell) ÷ qty + shipping ÷ qty</code></li>
        </ul>
      </section>

      <section class="card">
        <h2>Compare unit &amp; run margins</h2>
        <p class="hint" id="cmpHint" style="margin-bottom:10px">Fixed costs stay at 20% margin in every column. Shipping has no margin.</p>
        <div class="scroll">
          <table>
            <thead><tr id="head"></tr></thead>
            <tbody id="cmp"></tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</div>

<script>
  const OPTIONS = [40, 35, 30, 25];
  const DEF_UNIT = 40, DEF_FIXED = 20;
  const IDS = ["qty", "unitNet", "runCharge", "mUnit", "setup", "otherFixed", "mFixed", "shipping"];
  const EXAMPLE = { qty: 100, unitNet: 2, runCharge: 0.5, mUnit: 40, setup: 50, otherFixed: 25, mFixed: 20, shipping: 40 };
  const KEY = "promo-pricing-v2";

  const $ = id => document.getElementById(id);
  const fmt = (n, max) => (isFinite(n) ? n : 0).toLocaleString("en-US",
    { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: max });
  const money = n => fmt(n, 2);
  const unit = n => fmt(n, 4);
  const pctTxt = n => (isFinite(n) ? Math.round(n * 10) / 10 : 0) + "%";
  const val = id => Math.max(0, parseFloat($(id).value) || 0);
  const qty = () => Math.max(1, Math.floor(val("qty")) || 1);
  // Margin as a fraction; blank falls back to the default, capped at 95%.
  const marginOf = (id, def) => {
    const raw = $(id).value.trim();
    const n = raw === "" ? def : Math.max(0, parseFloat(raw) || 0);
    return Math.min(n, 95) / 100;
  };

  function calc(mU, mF) {
    const q = qty();
    const net = { unit: val("unitNet"), run: val("runCharge"), setup: val("setup"), other: val("otherFixed"), ship: val("shipping") };
    const sell = {
      unit: net.unit / (1 - mU),
      run: net.run / (1 - mU),
      setup: net.setup / (1 - mF),
      other: net.other / (1 - mF),
      ship: net.ship,
    };
    const priceExShip = (sell.unit + sell.run) * q + sell.setup + sell.other;
    const costExShip = (net.unit + net.run) * q + net.setup + net.other;
    const total = priceExShip + sell.ship;
    const marginAmt = priceExShip - costExShip;
    return {
      q, net, sell, priceExShip, costExShip, total, marginAmt,
      marginPct: priceExShip > 0 ? marginAmt / priceExShip * 100 : 0,
      unitExShip: priceExShip / q,
      shipPerUnit: sell.ship / q,
      finalUnit: total / q,
    };
  }

  function render() {
    const mU = marginOf("mUnit", DEF_UNIT), mF = marginOf("mFixed", DEF_FIXED);
    $("warn").hidden = !(parseFloat($("mUnit").value) > 95 || parseFloat($("mFixed").value) > 95);
    const r = calc(mU, mF), q = r.q;

    $("kUnit").textContent = unit(r.finalUnit);
    $("kTotal").textContent = money(r.total);
    $("kQty").textContent = q.toLocaleString("en-US") + (q === 1 ? " unit" : " units");
    $("kMargin").textContent = pctTxt(r.marginPct);
    $("kMarginAmt").textContent = money(r.marginAmt);
    $("lgUnit").textContent = pctTxt(mU * 100) + " margin";
    $("lgFixed").textContent = pctTxt(mF * 100) + " margin";

    $("chips").innerHTML = OPTIONS.map(o =>
      `<button type="button" class="chip" data-m="${o}" aria-pressed="${Math.abs(mU * 100 - o) < 1e-9}">${o}%</button>`).join("");

    const tag = m => m === null ? '<span class="tag none">none</span>' : `<span class="tag">${pctTxt(m * 100)}</span>`;
    const line = (label, netTxt, m, sellTxt, perUnit, total, cls) =>
      `<tr class="${cls || ""}"><td>${label}</td><td>${netTxt}</td><td>${m === undefined ? "" : tag(m)}</td><td>${sellTxt}</td><td>${unit(perUnit)}</td><td>${money(total)}</td></tr>`;
    $("build").innerHTML =
      line("Unit cost", unit(r.net.unit) + " /unit", mU, unit(r.sell.unit) + " /unit", r.sell.unit, r.sell.unit * q) +
      line("Run charge", unit(r.net.run) + " /unit", mU, unit(r.sell.run) + " /unit", r.sell.run, r.sell.run * q) +
      line("Setup", money(r.net.setup), mF, money(r.sell.setup), r.sell.setup / q, r.sell.setup) +
      line("Other fixed", money(r.net.other), mF, money(r.sell.other), r.sell.other / q, r.sell.other) +
      line("Subtotal (before shipping)", money(r.costExShip), undefined, "", r.unitExShip, r.priceExShip, "strong top") +
      line("Shipping", money(r.net.ship), null, money(r.sell.ship), r.shipPerUnit, r.sell.ship) +
      line("Total", money(r.costExShip + r.net.ship), undefined, "", r.finalUnit, r.total, "strong top");

    $("cmpHint").textContent = `Fixed costs stay at ${pctTxt(mF * 100)} margin in every column. Shipping has no margin.`;
    const cols = OPTIONS.map(o => [o, calc(o / 100, mF)]);
    const cls = o => Math.abs(mU * 100 - o) < 1e-9 ? ' class="sel"' : "";
    $("head").innerHTML = "<th>Unit &amp; run margin</th>" + cols.map(([o]) =>
      `<th${cls(o)}>${o}%${o === DEF_UNIT ? " · standard" : ""}</th>`).join("");
    const rows = [
      ["Unit sell price", c => unit(c.sell.unit)],
      ["Run charge sell price", c => unit(c.sell.run)],
      ["Unit price before shipping", c => unit(c.unitExShip)],
      ["Final unit price", c => unit(c.finalUnit), "strong top"],
      ["Total price", c => money(c.total), "strong"],
      ["Margin amount", c => money(c.marginAmt), "top"],
      ["Overall margin", c => pctTxt(c.marginPct)],
    ];
    $("cmp").innerHTML = rows.map(([label, f, c]) =>
      `<tr class="${c || ""}"><td>${label}</td>${cols.map(([o, col]) => `<td${cls(o)}>${f(col)}</td>`).join("")}</tr>`).join("");

    try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(IDS.map(id => [id, $(id).value])))); } catch (e) {}
  }

  function fill(data) { IDS.forEach(id => { $(id).value = data[id] ?? ""; }); }

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  fill(saved && typeof saved === "object" ? saved : EXAMPLE);

  IDS.forEach(id => $(id).addEventListener("input", render));
  $("form").addEventListener("submit", e => e.preventDefault());
  $("chips").addEventListener("click", e => {
    const b = e.target.closest(".chip");
    if (b) { $("mUnit").value = b.dataset.m; render(); }
  });
  $("example").addEventListener("click", () => { fill(EXAMPLE); render(); });
  $("defaults").addEventListener("click", () => { $("mUnit").value = DEF_UNIT; $("mFixed").value = DEF_FIXED; render(); });
  $("clear").addEventListener("click", () => {
    fill({ mUnit: DEF_UNIT, mFixed: DEF_FIXED });
    render(); $("qty").focus();
  });
  render();
</script>
</body>
</html>
```
