const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolveRedeAdminWhere } = require('./redeAdminQuery');

test('rotas com :redeId continuam restritas àquela rede', () => {
  assert.deepEqual(resolveRedeAdminWhere(42, '7'), {
    usuario_admin_id: 42,
    id: '7'
  });
});

test('rotas sem :redeId (exclusão de filial) buscam a rede do admin', () => {
  assert.deepEqual(resolveRedeAdminWhere(42, undefined), {
    usuario_admin_id: 42
  });
  assert.deepEqual(resolveRedeAdminWhere(42, null), {
    usuario_admin_id: 42
  });
  assert.deepEqual(resolveRedeAdminWhere(42, ''), {
    usuario_admin_id: 42
  });
});

test('não gera where.id undefined, que faria o Sequelize nunca achar a rede', () => {
  const where = resolveRedeAdminWhere(1, undefined);
  assert.equal(Object.hasOwn(where, 'id'), false);
});
