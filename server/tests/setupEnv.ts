// Environment for the API under test (DATABASE_URL comes from globalSetup).
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ||= 'test-secret-test-secret-test-secret-0123456789';
process.env.CORS_ORIGINS ||= 'http://localhost:5173';
process.env.JOBS_ENABLED = 'false';
process.env.LOG_LEVEL = 'silent';
