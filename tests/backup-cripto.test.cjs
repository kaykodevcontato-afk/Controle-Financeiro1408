'use strict';
// Rode: node --test tests/backup-cripto.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const cripto = require('../assets/js/backup-cripto.js');

test('backup protegido: ida e volta com a senha certa', async () => {
  const payload = { version: 1, transactions: [{ id: 'a', amount: 53.21 }], pixKeys: [{ key: 'segredo' }], exportedAt: '2026-12-26T01:00:00.000Z' };
  const envelope = await cripto.encryptPayload(payload, 'senha-de-teste', '2.7.0');
  assert.equal(cripto.isProtected(envelope), true);
  assert.equal(envelope.kdf.name, 'PBKDF2');
  assert.ok(!JSON.stringify(envelope).includes('segredo'), 'chave Pix não aparece no arquivo protegido');
  const opened = await cripto.decryptEnvelope(envelope, 'senha-de-teste');
  assert.deepEqual(opened, payload);
});

test('backup protegido: senha errada não abre', async () => {
  const envelope = await cripto.encryptPayload({ version: 1 }, 'certa123', '2.7.0');
  await assert.rejects(() => cripto.decryptEnvelope(envelope, 'errada123'));
  assert.equal(cripto.isProtected({ version: 1 }), false);
});
