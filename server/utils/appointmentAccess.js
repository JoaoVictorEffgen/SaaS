const getAppointmentAccessFilter = async (user, getEmpresaId) => {
  if (!user || !user.tipo) {
    return { error: { status: 403, message: 'Acesso negado' } };
  }

  if (user.tipo === 'empresa') {
    const empresaId = await getEmpresaId(user);
    if (!empresaId) {
      return { error: { status: 404, message: 'Empresa não encontrada' } };
    }
    return { filter: { empresa_id: empresaId } };
  }

  if (user.tipo === 'funcionario') {
    return { filter: { funcionario_id: user.id } };
  }

  if (user.tipo === 'cliente') {
    return { filter: { cliente_id: user.id } };
  }

  return { error: { status: 403, message: 'Acesso negado' } };
};

const matchesAppointmentAccess = (appointment, filter) => {
  if (!appointment || !filter) return false;
  return Object.entries(filter).every(
    ([key, value]) => Number(appointment[key]) === Number(value)
  );
};

module.exports = {
  getAppointmentAccessFilter,
  matchesAppointmentAccess
};
