const assert = require('assert');
const { getAppointmentAccessFilter, matchesAppointmentAccess } = require('./appointmentAccess');

const run = async (name, fn) => {
  await fn();
  console.log(`ok - ${name}`);
};

(async () => {
  await run('cliente só vê os próprios agendamentos', async () => {
    const access = await getAppointmentAccessFilter({ id: 3, tipo: 'cliente' }, async () => 1);
    assert.deepStrictEqual(access.filter, { cliente_id: 3 });
    assert.strictEqual(matchesAppointmentAccess({ cliente_id: 3, empresa_id: 1 }, access.filter), true);
    assert.strictEqual(matchesAppointmentAccess({ cliente_id: 99, empresa_id: 1 }, access.filter), false);
  });

  await run('funcionário só vê a própria agenda', async () => {
    const access = await getAppointmentAccessFilter({ id: 2, tipo: 'funcionario' }, async () => 1);
    assert.deepStrictEqual(access.filter, { funcionario_id: 2 });
    assert.strictEqual(matchesAppointmentAccess({ funcionario_id: 2 }, access.filter), true);
    assert.strictEqual(matchesAppointmentAccess({ funcionario_id: 8 }, access.filter), false);
  });

  await run('empresa é limitada à própria empresa', async () => {
    const access = await getAppointmentAccessFilter({ id: 1, tipo: 'empresa' }, async () => 7);
    assert.deepStrictEqual(access.filter, { empresa_id: 7 });
  });

  await run('empresa sem cadastro retorna 404', async () => {
    const access = await getAppointmentAccessFilter({ id: 1, tipo: 'empresa' }, async () => null);
    assert.strictEqual(access.error.status, 404);
  });

  await run('tipo desconhecido é bloqueado', async () => {
    const access = await getAppointmentAccessFilter({ id: 1, tipo: 'admin' }, async () => 1);
    assert.strictEqual(access.error.status, 403);
    assert.strictEqual(matchesAppointmentAccess({ cliente_id: 1 }, undefined), false);
  });

  console.log('appointmentAccess tests passed');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
