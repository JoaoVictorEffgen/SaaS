const assert = require('assert');
const express = require('express');
const http = require('http');
const basicRoutes = require('./routes');
const { state } = require('./store');

const snapshot = {
  users: [...state.users],
  companies: [...state.companies]
};

const listen = (app) => new Promise((resolve) => {
  const server = http.createServer(app).listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    resolve({ server, port });
  });
});

const api = async (port, path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, body: await response.json() };
};

const login = async (port, identifier, senha, tipo) => {
  const result = await api(port, '/users/login', {
    method: 'POST',
    body: { identifier, senha, tipo }
  });
  assert.strictEqual(result.status, 200, `login ${tipo} falhou`);
  return result.body.token;
};

const main = async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', basicRoutes);
  const { server, port } = await listen(app);

  try {
    const anonymousList = await api(port, '/empresas');
    assert.strictEqual(anonymousList.status, 401, 'GET /empresas sem token deve retornar 401');

    const anonymousDetail = await api(port, '/empresas/1');
    assert.strictEqual(anonymousDetail.status, 401, 'GET /empresas/:id sem token deve retornar 401');

    const customerToken = await login(port, 'cliente@timeflow.local', '12345678', 'cliente');
    const customerList = await api(port, '/empresas', { token: customerToken });
    assert.strictEqual(customerList.status, 403, 'cliente nao pode listar o catalogo interno de empresas');

    const customerDetail = await api(port, '/empresas/1', { token: customerToken });
    assert.strictEqual(customerDetail.status, 403, 'cliente nao pode ler o cadastro interno da empresa');

    const registerOther = await api(port, '/users/register', {
      method: 'POST',
      body: {
        razaoSocial: 'Barbearia Vizinha',
        email: 'vizinha-authz@timeflow.local',
        senha: '12345678',
        telefone: '11977770000',
        cnpj: '11222333000181'
      }
    });
    assert.strictEqual(registerOther.status, 201, 'cadastro da outra empresa deveria funcionar');
    const otherCompanyId = registerOther.body.empresa.id;
    const otherToken = registerOther.body.token;

    const demoToken = await login(port, 'empresa@timeflow.local', '12345678', 'empresa');
    const demoList = await api(port, '/empresas', { token: demoToken });
    assert.strictEqual(demoList.status, 200);
    assert.ok(Array.isArray(demoList.body), 'GET /empresas autenticado deve devolver uma lista');
    assert.ok(
      demoList.body.every((company) => Number(company.user_id) === 1),
      'empresa demo so pode ver as proprias unidades'
    );
    assert.ok(
      !demoList.body.some((company) => Number(company.id) === Number(otherCompanyId)),
      'GET /empresas nao pode devolver a barbearia vizinha'
    );
    assert.ok(
      !demoList.body.some((company) => company.cnpj === '11222333000181'),
      'CNPJ de outro tenant nao pode vazar na listagem'
    );

    const leakedDetail = await api(port, `/empresas/${otherCompanyId}`, { token: demoToken });
    assert.strictEqual(leakedDetail.status, 403, 'empresa A nao pode ler o cadastro da empresa B');

    const ownDetail = await api(port, '/empresas/1', { token: demoToken });
    assert.strictEqual(ownDetail.status, 200, 'empresa demo ainda deve ler a propria unidade');
    assert.strictEqual(Number(ownDetail.body.id), 1);

    const otherList = await api(port, '/empresas', { token: otherToken });
    assert.strictEqual(otherList.status, 200);
    assert.ok(
      otherList.body.every((company) => Number(company.id) === Number(otherCompanyId)),
      'a outra empresa so pode ver a propria unidade'
    );
    assert.ok(
      !otherList.body.some((company) => Number(company.id) === 1),
      'a empresa demo nao pode aparecer na listagem da vizinha'
    );

    const vitrine = await api(port, '/clientes/empresas', { token: customerToken });
    assert.strictEqual(vitrine.status, 200, 'a vitrine publica autenticada continua disponivel');
    assert.ok(Array.isArray(vitrine.body.data), 'vitrine deve listar empresas para agendamento');

    console.log('empresasAuthz.test.js: ok');
  } finally {
    state.users.splice(0, state.users.length, ...snapshot.users);
    state.companies.splice(0, state.companies.length, ...snapshot.companies);
    await new Promise((resolve) => server.close(resolve));
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
