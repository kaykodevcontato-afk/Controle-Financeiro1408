// Rode: node tests/rendimentos-simulador.test.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/rendimentos-simulador.js'), 'utf8');
const window = {};
const sandbox = { window, Number, Math, Array, Object, String, RegExp, Promise, Error, console };
vm.runInNewContext(source, sandbox);
const R = window.KaykoRendimentos;
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} not close to ${b}`);
assert.equal(R.normalize(null).principal, 1000, 'Saldo ilustrativo inicial');
assert.equal(R.normalize(null).cdiAnnual, 10, 'Taxa inicial identificada como exemplo');
assert.equal(R.normalize({ principal: -5 }).principal, 0, 'Saldo negativo do backup é limitado a zero');
assert.equal(R.normalize({ principal: 550 }).principal, 550, 'Aceitar saldo manual');
assert.equal(R.normalize({ source: 'coffer:1234-a', principal: 9 }).source, 'coffer:1234-a');
assert.equal(R.normalize({ periodUnit: 'semanas' }).periodUnit, 'months', 'Unidade inválida volta para meses');
// 12 meses = 252 dias úteis: 10% ao ano sobre 2000 => 2200.
const out = R.compare({ cdiAnnual: 10, selicAnnual: 10, cdiPercent: 100, periodCount: 12, periodUnit: 'months' }, 2000);
close(out.cdi.grossTotal, 2200);
close(out.treasury.grossTotal, 2200);
assert.equal(out.principal, 2000);
assert.ok(out.quick.cdiDay > 0);
assert.ok(out.quick.cdiMonth > out.quick.cdiDay);
const half = R.compare({ cdiAnnual: 10, selicAnnual: 10, cdiPercent: 50, periodCount: 12, periodUnit: 'months' }, 2000);
assert.ok(half.cdi.grossYield < out.cdi.grossYield && half.cdi.grossYield > 0);
close(half.treasury.grossYield, out.treasury.grossYield);
close(R.compare({ cdiAnnual: 0, selicAnnual: 0, periodCount: 12 }, 1000).cdi.grossYield, 0, 1e-9);
async function testBcb() {
  const urls = [];
  sandbox.fetch = async (url) => {
    urls.push(url);
    return { ok: true, json: async () => [{ data: '05/11/2026', valor: url.includes('sgs.12') ? '0.050788' : '0.051000' }] };
  };
  const result = await R.fetchRates();
  assert.equal(urls.length, 2);
  assert.ok(result.cdiAnnual > 0 && result.selicAnnual > 0);
  assert.ok(result.rateDate.includes('05/11/2026'));
  const safe = R.normalize({ ...result, rateSource: 'bcb' });
  assert.equal(safe.rateSource, 'bcb');
  assert.equal(safe.rateDate, result.rateDate);
  console.log('✓ Testes de juros, CDI, Tesouro Selic, validação e API Banco Central passaram.');
}
testBcb().catch((err) => { console.error(err); process.exitCode = 1; });
