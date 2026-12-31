import { hasRequiredBookingFields } from './bookingValidation';

const completeBooking = {
  nome: 'Maria Silva',
  telefone: '',
  data: '2026-12-31',
  hora: '10:00',
  funcionario_id: '3',
  servicos: [{ id: '4', nome: 'Corte' }]
};

describe('hasRequiredBookingFields', () => {
  it('permite confirmar reserva de cliente cadastrado sem telefone', () => {
    expect(hasRequiredBookingFields(completeBooking)).toBe(true);
    expect(hasRequiredBookingFields({ ...completeBooking, telefone: undefined })).toBe(true);
  });

  it('ainda exige data, horário, profissional e serviço', () => {
    expect(hasRequiredBookingFields({ ...completeBooking, data: '' })).toBe(false);
    expect(hasRequiredBookingFields({ ...completeBooking, hora: '' })).toBe(false);
    expect(hasRequiredBookingFields({ ...completeBooking, funcionario_id: '' })).toBe(false);
    expect(hasRequiredBookingFields({ ...completeBooking, servicos: [] })).toBe(false);
    expect(hasRequiredBookingFields({ ...completeBooking, nome: '  ' })).toBe(false);
  });
});
