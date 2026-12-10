/* eslint-disable no-console */
const http = require('http');
const express = require('express');
const assert = require('assert');
const { state, createSession, nextId } = require('../basic/store');
const basicRoutes = require('../basic/routes');

const todayKey = () => {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-');
};

const request = (server, { method = 'GET', path, token }) => {
  const { port } = server.address();
  return fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  }).then(async (response) => ({
    status: response.status,
    body: await response.json()
  }));
};

const idsOf = (body) => (Array.isArray(body) ? body : []).map((item) => Number(item.id));

(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', basicRoutes);
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const otherClientId = nextId();
    const otherCompanyUserId = nextId();
    const otherCompanyId = nextId();
    const ownAppointmentId = nextId();
    const otherClientAppointmentId = nextId();
    const otherCompanyAppointmentId = nextId();
    const day = todayKey();

    state.users.push(
      {
        id: otherClientId,
        tipo: 'cliente',
        nome: 'Cliente Isolado',
        email: 'cliente.isolado@timeflow.local',
        senha: '12345678',
        telefone: '11900000099',
        ativo: true
      },
      {
        id: otherCompanyUserId,
        tipo: 'empresa',
        nome: 'Outra Empresa',
        email: 'outra.empresa@timeflow.local',
        senha: '12345678',
        telefone: '11900000088',
        ativo: true
      }
    );
    state.companies.push({
      id: otherCompanyId,
      user_id: otherCompanyUserId,
      nome: 'Outra Empresa',
      ativo: true
    });
    state.appointments.push(
      {
        id: ownAppointmentId,
        empresa_id: 1,
        funcionario_id: 2,
        cliente_id: 3,
        data_agendamento: day,
        hora_inicio: '10:00',
        status: 'agendado',
        servicos: [1]
      },
      {
        id: otherClientAppointmentId,
        empresa_id: 1,
        funcionario_id: 2,
        cliente_id: otherClientId,
        data_agendamento: day,
        hora_inicio: '11:00',
        status: 'agendado',
        servicos: [1]
      },
      {
        id: otherCompanyAppointmentId,
        empresa_id: otherCompanyId,
        funcionario_id: 2,
        cliente_id: otherClientId,
        data_agendamento: day,
        hora_inicio: '12:00',
        status: 'agendado',
        servicos: [1]
      }
    );

    const clientToken = createSession(3);
    const otherClientToken = createSession(otherClientId);
    const employeeToken = createSession(2);
    const companyToken = createSession(1);
    const otherCompanyToken = createSession(otherCompanyUserId);

    const clientToday = await request(server, { path: '/api/agendamentos/hoje', token: clientToken });
    assert.strictEqual(clientToday.status, 200, 'Cliente autenticado deveria acessar /hoje');
    assert.deepStrictEqual(
      idsOf(clientToday.body),
      [ownAppointmentId],
      'Cliente não pode ver agendamentos de outros clientes'
    );

    const otherClientToday = await request(server, { path: '/api/agendamentos/hoje', token: otherClientToken });
    assert.ok(
      idsOf(otherClientToday.body).includes(otherClientAppointmentId),
      'O outro cliente deveria ver o próprio agendamento'
    );
    assert.ok(
      !idsOf(otherClientToday.body).includes(ownAppointmentId),
      'O outro cliente não pode ver o agendamento do cliente demo'
    );

    const employeeToday = await request(server, { path: '/api/agendamentos/hoje', token: employeeToken });
    assert.ok(
      idsOf(employeeToday.body).includes(ownAppointmentId)
        && idsOf(employeeToday.body).includes(otherClientAppointmentId),
      'Funcionário deveria ver os agendamentos da própria agenda'
    );

    const companyToday = await request(server, { path: '/api/agendamentos/hoje', token: companyToken });
    assert.ok(
      idsOf(companyToday.body).includes(ownAppointmentId),
      'Empresa demo deveria ver os próprios agendamentos do dia'
    );
    assert.ok(
      !idsOf(companyToday.body).includes(otherCompanyAppointmentId),
      'Empresa demo não pode ver agendamentos de outra empresa'
    );

    const otherCompanyToday = await request(server, { path: '/api/agendamentos/hoje', token: otherCompanyToken });
    assert.deepStrictEqual(
      idsOf(otherCompanyToday.body),
      [otherCompanyAppointmentId],
      'A outra empresa só pode ver os próprios agendamentos'
    );

    const anonymous = await request(server, { path: '/api/agendamentos/hoje' });
    assert.strictEqual(anonymous.status, 401, 'Sem token /hoje deve retornar 401');

    console.log('agendamentos/hoje authorization checks passed');
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
