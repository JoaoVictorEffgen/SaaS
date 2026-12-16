const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseRecoveryEmail } = require('./recoveryEmail');

test('aceita um e-mail único com espaços nas extremidades', () => {
  assert.equal(parseRecoveryEmail('  cliente@timeflow.local  '), 'cliente@timeflow.local');
});

test('rejeita array para impedir envio do código a um segundo destinatário', () => {
  assert.equal(
    parseRecoveryEmail(['vitima@timeflow.local', 'atacante@evil.example']),
    null
  );
});

test('rejeita objeto, valor vazio e tipos que não são string', () => {
  assert.equal(parseRecoveryEmail({ email: 'cliente@timeflow.local' }), null);
  assert.equal(parseRecoveryEmail(''), null);
  assert.equal(parseRecoveryEmail('   '), null);
  assert.equal(parseRecoveryEmail(null), null);
  assert.equal(parseRecoveryEmail(undefined), null);
});

test('rejeita lista ou injeção de cabeçalho no campo to', () => {
  assert.equal(parseRecoveryEmail('vitima@timeflow.local, atacante@evil.example'), null);
  assert.equal(parseRecoveryEmail('vitima@timeflow.local\nBcc: atacante@evil.example'), null);
  assert.equal(parseRecoveryEmail('vitima@timeflow.local\r\nCc: atacante@evil.example'), null);
});
