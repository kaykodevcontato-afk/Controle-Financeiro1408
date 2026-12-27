// Rode a partir da raiz do projeto: node tests/cotacoes-fontes.test.js
'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const code = readFileSync('assets/js/cotacoes-fontes.js', 'utf8');
const ctx = { window: {}, console, Date, Number, Object, String, Error, Array, Set };
vm.runInNewContext(code, ctx);
const api = ctx.window.KaykoCotacoes;
const BTC = ['Bitcoin', 'btc-bitcoin', 'bitcoin'];
assert.equal(api.validProvider('indevido'), 'auto');
assert.equal(api.validProvider('coingecko'), 'coingecko');
assert.equal(api.referenceLinks('BTC')[2].url, 'https://coinmarketcap.com/');
assert.equal(api.referenceLinks('USD')[3].url, 'https://br.investing.com/');
(async () => {
  const gecko = await api.priceUSD('BTC', 'coingecko', async (url) => {
    assert.match(url, /coingecko/);
    return { bitcoin: { usd: 100, last_updated_at: 1780000000 } };
  }, BTC);
  assert.equal(gecko.rate, 100);
  assert.equal(gecko.source, 'CoinGecko');
  const paprika = await api.priceUSD('BTC', 'coinpaprika', async (url) => {
    assert.match(url, /coinpaprika/);
    return { quotes: { USD: { price: 125 } }, last_updated: '2026-11-09T12:00:00Z' };
  }, BTC);
  assert.equal(paprika.rate, 125);
  assert.equal(paprika.source, 'CoinPaprika');
  // Automático: se o CoinGecko falhar, tenta o CoinPaprika.
  let n = 0;
  const auto = await api.priceUSD('BTC', 'auto', async () => {
    n++;
    if (n === 1) throw Error('falha');
    return { quotes: { USD: { price: 200 } } };
  }, BTC);
  assert.equal(auto.rate, 200);
  assert.equal(n, 2);
  // CoinMarketCap sem credencial: erro claro, nunca preço inventado.
  await assert.rejects(api.priceUSD('BTC', 'coinmarketcap', async () => ({})), /CoinMarketCap/);
  await assert.rejects(api.priceUSD('BTC', 'coingecko', async () => ({ bitcoin: { usd: 0 } }), BTC), /indisponível/);
  await assert.rejects(api.priceUSD('BTC', 'coingecko', async () => ({})), /não cadastrado/);
  console.log('OK: fontes, fallback, links, preços e erros');
})().catch((e) => { console.error(e); process.exitCode = 1; });
