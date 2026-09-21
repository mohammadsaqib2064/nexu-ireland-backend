const readline = require('readline');
const hashPassword = require('./hashPassword');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const setupAdminPassword = async () => {
  rl.question('Enter admin password: ', async (password) => {
    if (!password || password.length < 6) {
      console.error('\nPassword must be at least 6 characters long\n');
      rl.close();
      process.exit(1);
    }

    try {
      const hashedPassword = await hashPassword(password);
      console.log('\nBcrypt hash:');
      console.log('\nThis helper only prints a hash. The API authenticates against the User collection, not ADMIN_PASSWORD_HASH.');
      console.log(`ADMIN_PASSWORD_HASH=${hashedPassword}\n`);
      rl.close();
      process.exit(0);
    } catch (error) {
      console.error('\nError generating password hash:', error.message);
      rl.close();
      process.exit(1);
    }
  });
};

if (require.main === module) {
  setupAdminPassword();
}

module.exports = setupAdminPassword;
