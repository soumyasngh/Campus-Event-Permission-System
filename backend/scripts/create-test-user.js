// Development/testing only. Do not run this script in production.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectToDatabase from '../src/config/database.js';
import User from '../src/models/user.model.js';

const TEST_USER_EMAIL = 'test.student@example.com';

const createTestUser = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('This development-only script cannot run in production.');
    process.exitCode = 1;
    return;
  }

  const password = process.env.TEST_USER_PASSWORD;

  if (!password || password.length < 8) {
    console.error('Set TEST_USER_PASSWORD to a value at least 8 characters long.');
    process.exitCode = 1;
    return;
  }

  try {
    await connectToDatabase();

    const existingUser = await User.findOne({ email: TEST_USER_EMAIL }).select('_id');

    if (existingUser) {
      console.log('The test user already exists; no changes were made.');
      return;
    }

    await User.create({
      name: 'Test Student',
      email: TEST_USER_EMAIL,
      password,
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    console.log('Created the development test user.');
  } catch {
    console.error('Could not create the test user. Check the database connection and environment configuration.');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
};

await createTestUser();
