const hasText = (value) => String(value || '').trim().length > 0;

/**
 * Campos realmente enviados ao POST /agendamentos. Telefone do perfil é
 * exibido na tela, mas a API autentica o cliente pelo token — não pode
 * bloquear a reserva quando o cadastro deixou o telefone em branco.
 */
export const hasRequiredBookingFields = (booking) => Boolean(
  booking &&
  hasText(booking.nome) &&
  hasText(booking.data) &&
  hasText(booking.hora) &&
  booking.funcionario_id !== undefined &&
  booking.funcionario_id !== null &&
  String(booking.funcionario_id).trim() !== '' &&
  Array.isArray(booking.servicos) &&
  booking.servicos.length > 0
);
