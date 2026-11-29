import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: [
      'test/student-dashboard.test.jsx',
      'test/tg-dashboard.test.jsx',
      'test/hod-dashboard.test.jsx',
      'test/subject-teacher-dashboard.test.jsx',
      'test/applications-service.test.js',
      'test/individual-application.test.jsx',
    ],
    clearMocks: true,
    restoreMocks: true,
  },
});
