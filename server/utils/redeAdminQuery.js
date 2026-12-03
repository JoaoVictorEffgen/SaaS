/**
 * Monta o filtro para achar a rede da qual o usuário é admin.
 *
 * Rotas como DELETE /redes/empresas/:empresaId não têm :redeId.
 * Se o where exigir `id: undefined`, o Sequelize nunca encontra a rede
 * e a exclusão de filial responde 403 para o próprio administrador.
 */
const resolveRedeAdminWhere = (userId, redeId) => {
  const where = { usuario_admin_id: userId };
  if (redeId !== undefined && redeId !== null && String(redeId).trim() !== '') {
    where.id = redeId;
  }
  return where;
};

module.exports = { resolveRedeAdminWhere };
