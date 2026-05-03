const readline = require('readline');
const hashPassword = require('./hashPassword');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const setupAdminPassword = async () => {
  rl.question('Enter admin password: ', async (password) => {
    if (!password || password.length < 6) {
      console.error('\n❌ Password must be at least 6 characters long\n');
      rl.close();
      process.exit(1);
    }

    try {
      const hashedPassword = await hashPassword(password);
      console.log('\n🔐 Admin Password Hash Generated:');
      console.log('\nAdd this to your .env file:');
      console.log(`ADMIN_PASSWORD_HASH=${hashedPassword}\n`);
      console.log('⚠️  Important: Remove ADMIN_PASSWORD from .env after adding ADMIN_PASSWORD_HASH\n');
      rl.close();
      process.exit(0);
    } catch (error) {
      console.error('\n❌ Error generating password hash:', error.message);
      rl.close();
      process.exit(1);
    }
  });
};

if (require.main === module) {
  setupAdminPassword();
}

module.exports = setupAdminPassword;
