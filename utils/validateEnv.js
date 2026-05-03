const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
];

const validateEnv = async () => {
  const missing = [];
  
  requiredEnvVars.forEach((varName) => {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  });

  if (missing.length > 0) {
    console.error('\n❌ Missing required environment variables:');
    missing.forEach((varName) => {
      console.error(`   - ${varName}`);
    });
    console.error('\nPlease ensure all required variables are set in your .env file.\n');
    process.exit(1);
  }

  let mongoUri = process.env.MONGODB_URI.trim();
  
  if (mongoUri.startsWith('=')) {
    mongoUri = mongoUri.substring(1).trim();
  }

  if (!mongoUri.startsWith('mongodb://') && !mongoUri.startsWith('mongodb+srv://')) {
    console.error('\n❌ Invalid MONGODB_URI format.');
    console.error('URI must start with "mongodb://" or "mongodb+srv://"\n');
    process.exit(1);
  }

  if (process.env.JWT_SECRET.length < 32) {
    console.error('\n❌ JWT_SECRET must be at least 32 characters long for security.\n');
    process.exit(1);
  }

  console.log('✅ Environment variables validated successfully');
};

if (require.main === module) {
  validateEnv();
} else {
  module.exports = validateEnv;
}
