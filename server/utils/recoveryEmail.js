// Aceita um único endereço de e-mail. Arrays e listas fariam o Sequelize
// buscar com IN e o nodemailer entregar o código de recuperação a todos.
const parseRecoveryEmail = (value) => {
  if (typeof value !== 'string') return null;
  const email = value.trim();
  if (!email || /[,\n\r<>]/.test(email)) return null;
  return email;
};

module.exports = { parseRecoveryEmail };
