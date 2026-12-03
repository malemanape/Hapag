import test from 'node:test';
import assert from 'node:assert/strict';
import { phTimestamp, phParts, moneyInput } from '../src/scripts/form-utils.ts';

test('Philippine expiry has an explicit UTC+8 offset and preserves AM/PM', () => {
  const morning = phTimestamp('2026-12-03', '06:00');
  const evening = phTimestamp('2026-12-03', '18:00');
  assert.equal(morning, '2026-12-03T06:00:00+08:00');
  assert.equal(new Date(morning).toISOString(), '2026-12-02T22:00:00.000Z');
  assert.equal(new Date(evening).toISOString(), '2026-12-03T10:00:00.000Z');
  assert.deepEqual(phParts(morning), ['2026-12-03', '06:00']);
  assert.deepEqual(phParts(evening), ['2026-12-03', '18:00']);
});

test('rejects missing, malformed and impossible dates', () => {
  for (const [day,time] of [['','06:00'],['2026-02-30','06:00'],['2026-12-03','24:00'],['2026-12-03','']]) {
    assert.throws(() => phTimestamp(day,time), /valid date and time/);
  }
});

test('peso input increments whole pesos and accepts manual centavos', () => {
  class FakeInput extends EventTarget {
    dataset = {}; value = '60.06'; validationMessage = '';
    setCustomValidity(message) { this.validationMessage = message; }
  }
  const input = moneyInput(new FakeInput());
  const press = key => { const ev = new Event('keydown',{cancelable:true});Object.defineProperty(ev,'key',{value:key});input.dispatchEvent(ev); };
  press('ArrowUp'); assert.equal(input.value, '61.06');
  press('ArrowDown'); assert.equal(input.value, '60.06');
  input.value='0.50';press('ArrowDown');assert.equal(input.value,'0');
  input.value='19.25';input.dispatchEvent(new Event('input'));assert.equal(input.validationMessage,'');
  input.value='19.251';input.dispatchEvent(new Event('input'));assert.notEqual(input.validationMessage,'');
});

test('marketplace creation and editing enforce identical exact discount boundaries', async () => {
  const { listingPriceProblem } = await import('../src/scripts/form-utils.ts');
  assert.match(listingPriceProblem(120, 10), /90%/);
  assert.equal(listingPriceProblem(120, 12), '');
  assert.equal(listingPriceProblem(120, 102), '');
  assert.match(listingPriceProblem(120, 102.01), /15%/);
  assert.match(listingPriceProblem(120, 11.99), /90%/);
  assert.match(listingPriceProblem(120, 120), /lower/);
  assert.match(listingPriceProblem(120, 0), /90%/);
});

test('donations stay free and positive partner offers are exempt from marketplace caps', async () => {
  const { listingPriceProblem } = await import('../src/scripts/form-utils.ts');
  assert.equal(listingPriceProblem(120, 0, 'donation'), '');
  assert.match(listingPriceProblem(120, 1, 'donation'), /free/);
  assert.equal(listingPriceProblem(120, 3, 'partner-offer'), '');
  assert.match(listingPriceProblem(120, 0, 'partner-offer'), /positive/);
});
