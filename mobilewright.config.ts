import { defineConfig } from 'mobilewright';

export default defineConfig({
  testDir: './tests',
  platform: 'android',
  bundleId: 'com.navindalmia.expensemanager.staging',
  // Signup alone takes ~28s on the free-tier backend, so 30s left no margin.
  timeout: 60_000,
});
