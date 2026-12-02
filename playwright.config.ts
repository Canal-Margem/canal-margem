import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // O runner padrão do GitHub tem 4 vCPU; localmente mantemos 2 para não saturar.
  workers: process.env.CI ? 4 : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4322',
    // Gravar trace de todos os testes custa I/O; no CI só interessa quando há retry.
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    // O runner do GitHub já traz o Chrome; evita baixar e instalar o Chromium.
    channel: process.env.CI ? 'chrome' : undefined,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port 4322 --ignore-lock',
    url: 'http://127.0.0.1:4322/',
    reuseExistingServer: !process.env.CI,
  },
});
