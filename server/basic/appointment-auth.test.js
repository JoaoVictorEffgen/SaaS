/* eslint-disable no-console */
const express = require('express');
const basicRoutes = require('./routes');
const { state } = require('./store');

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const todayKey = () => {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-');
};

const startServer = () => {
  const app = express();
  app.use(express.json());
  app.use('/api', basicRoutes);
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}/api` });
    });
  });
};

const api = async (baseUrl, path, options = {}, token = null) => {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const text = await response.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  return { response, body };
};

const login = async (baseUrl, identifier, senha, tipo) => {
  const { response, body } = await api(baseUrl, '/users/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, senha, tipo })
  });
  assert(response.status === 200 && body.token, `Login falhou para ${identifier}`);
  return body.token;
};

const main = async () => {
  const { server, baseUrl } = await startServer();
  const results = [];

  const run = async (name, fn) => {
    try {
      await fn();
      results.push({ name, ok: true });
    } catch (error) {
      results.push({ name, ok: false, error: error.message });
    }
  };

  try {
    const customerToken = await login(baseUrl, 'cliente@timeflow.local', '12345678', 'cliente');
    const employeeToken = await login(baseUrl, 'funcionario@timeflow.local', '12345678', 'funcionario');

    const otherCustomer = await api(baseUrl, '/users/register', {
      method: 'POST',
      body: JSON.stringify({
        nome: 'Cliente Isolado',
        email: `cliente.isolado.${Date.now()}@timeflow.local`,
        senha: '12345678',
        telefone: '11922223333'
      })
    });
    assert(otherCustomer.response.status === 201, 'Cadastro do segundo cliente deveria retornar 201');
    const otherCustomerToken = otherCustomer.body.token;

    const otherCompany = await api(baseUrl, '/users/register', {
      method: 'POST',
      body: JSON.stringify({
        razaoSocial: 'Empresa Isolada',
        email: `empresa.isolada.${Date.now()}@timeflow.local`,
        senha: '12345678',
        telefone: '11933334444',
        cnpj: String(Date.now()).slice(-14).padStart(14, '9')
      })
    });
    assert(otherCompany.response.status === 201, 'Cadastro da segunda empresa deveria retornar 201');
    const otherCompanyId = otherCompany.body.empresa.id;

    await run('GET /agendamentos/hoje nao vaza agenda de outro cliente', async () => {
      state.appointments.push({
        id: 9001,
        empresa_id: 1,
        funcionario_id: 2,
        cliente_id: 3,
        data_agendamento: todayKey(),
        hora_inicio: '09:00',
        status: 'confirmado',
        servicos: [1],
        valor_total: 90,
        duracao_minutos: 60,
        justificativa_cancelamento: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      const { response, body } = await api(baseUrl, '/agendamentos/hoje', {}, otherCustomerToken);
      assert(response.status === 200, `Esperado 200, recebido ${response.status}`);
      assert(Array.isArray(body), 'Resposta de /hoje deveria ser um array');
      assert(
        body.every((item) => Number(item.cliente_id) === Number(otherCustomer.body.user.id)),
        'Cliente nao deveria ver agendamentos de outras pessoas'
      );
    });

    await run('nao permite agendar funcionario de outra empresa', async () => {
      const { response, body } = await api(baseUrl, '/agendamentos', {
        method: 'POST',
        body: JSON.stringify({
          empresa_id: otherCompanyId,
          funcionario_id: 2,
          data_agendamento: '2026-12-20',
          hora_inicio: '10:00',
          servicos: [1]
        })
      }, customerToken);
      assert(response.status === 404, `Esperado 404 para funcionario de outra empresa, recebido ${response.status}`);
      assert(body.error, 'Deveria explicar que o funcionario nao foi encontrado');
    });

    await run('nao confirma agendamento ja cancelado', async () => {
      const created = await api(baseUrl, '/agendamentos', {
        method: 'POST',
        body: JSON.stringify({
          empresa_id: 1,
          funcionario_id: 2,
          data_agendamento: '2026-12-21',
          hora_inicio: '14:00',
          servicos: [1]
        })
      }, customerToken);
      assert(created.response.status === 201, 'Agendamento de controle deveria ser criado');

      const canceled = await api(baseUrl, `/agendamentos/${created.body.id}/cancelar`, {
        method: 'PUT',
        body: JSON.stringify({ justificativa: 'Cliente desistiu' })
      }, customerToken);
      assert(canceled.response.status === 200, 'Cancelamento deveria retornar 200');

      const confirmed = await api(baseUrl, `/agendamentos/${created.body.id}/confirmar`, {
        method: 'PUT'
      }, employeeToken);
      assert(confirmed.response.status === 400, `Confirmar cancelado deveria retornar 400, recebido ${confirmed.response.status}`);
      assert(canceled.body.status === 'cancelado', 'Status deveria permanecer cancelado apos a tentativa de confirmar');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const failures = results.filter((result) => !result.ok);
  const summary = {
    total: results.length,
    passed: results.length - failures.length,
    failed: failures.length,
    failures
  };
  console.log(JSON.stringify(summary, null, 2));
  if (failures.length > 0) process.exit(1);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
