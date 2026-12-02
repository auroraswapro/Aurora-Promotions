'use strict';
// Price Calculator test cases A–E from the handoff. Run with: npm test
// Values are compared after rounding to the decimals the calculator shows.
const test = require('node:test');
const assert = require('node:assert/strict');
const { priceQuote } = require('../web/price-quote.js');

const r4 = n => Math.round(n * 1e4) / 1e4;   // per-unit amounts: 4 decimals
const r2 = n => Math.round(n * 100) / 100;   // order totals: 2 decimals
const r1 = n => Math.round(n * 10) / 10;     // margin %: 1 decimal

test('A: default margins', () => {
  const r = priceQuote({ qty: 100, unitNet: 2, runCharge: 0.5, setup: 50, otherFixed: 25, shipping: 40 });
  assert.equal(r4(r.sell.unit), 3.3333);
  assert.equal(r4(r.sell.run), 0.8333);
  assert.equal(r2(r.sell.setup), 62.5);
  assert.equal(r2(r.sell.otherFixed), 31.25);
  assert.equal(r4(r.finalUnitPrice), 5.5042);
  assert.equal(r2(r.totalPrice), 550.42);
  assert.equal(r2(r.marginAmount), 185.42);
  assert.equal(r1(r.overallMarginPct), 36.3);
});

test('B: same as A with 30% unit margin', () => {
  const r = priceQuote({ qty: 100, unitNet: 2, runCharge: 0.5, setup: 50, otherFixed: 25, shipping: 40, unitMargin: 0.30 });
  assert.equal(r4(r.sell.unit), 2.8571);
  assert.equal(r4(r.sell.run), 0.7143);
  assert.equal(r4(r.finalUnitPrice), 4.9089);
  assert.equal(r2(r.totalPrice), 490.89);
  assert.equal(r2(r.marginAmount), 125.89);
  assert.equal(r1(r.overallMarginPct), 27.9);
});

test('C: larger order', () => {
  const r = priceQuote({ qty: 250, unitNet: 3.10, runCharge: 0.85, setup: 60, otherFixed: 40, shipping: 85 });
  assert.equal(r4(r.sell.unit), 5.1667);
  assert.equal(r4(r.sell.run), 1.4167);
  assert.equal(r2(r.sell.setup), 75);
  assert.equal(r2(r.sell.otherFixed), 50);
  assert.equal(r4(r.finalUnitPrice), 7.4233);
  assert.equal(r2(r.totalPrice), 1855.83);
  assert.equal(r2(r.marginAmount), 683.33);
  assert.equal(r1(r.overallMarginPct), 38.6);
});

test('D: quantity 0 is treated as 1, blanks as 0', () => {
  const r = priceQuote({ qty: 0, unitNet: 5, runCharge: '', setup: '', otherFixed: '', shipping: '' });
  assert.equal(r.qty, 1);
  assert.equal(r4(r.finalUnitPrice), 8.3333);
  assert.equal(r2(r.totalPrice), 8.33);
  assert.equal(r2(r.marginAmount), 3.33);
  assert.equal(r1(r.overallMarginPct), 40);
});

test('E: negative cost is 0, margin capped at 95%', () => {
  const r = priceQuote({ qty: 50, unitNet: -3, setup: 100, unitMargin: 1.2 });
  assert.equal(r.net.unit, 0);
  assert.equal(r.unitMargin, 0.95);
  assert.equal(r2(r.sell.setup), 125);
  assert.equal(r4(r.finalUnitPrice), 2.5);
  assert.equal(r2(r.totalPrice), 125);
  assert.equal(r2(r.marginAmount), 25);
  assert.equal(r1(r.overallMarginPct), 20);
});
