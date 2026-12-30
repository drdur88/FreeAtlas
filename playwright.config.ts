import {defineConfig} from '@playwright/test'
const port=Number(process.env.TEST_PORT??4286)
const baseURL=`http://127.0.0.1:${port}/FreeAtlas/`
export default defineConfig({
  testDir:'./tests',workers:2,timeout:60000,
  use:{baseURL,launchOptions: process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage','--no-sandbox']} : undefined,channel:process.platform==='win32'?'chrome':undefined,locale:'da-DK',colorScheme:'light',screenshot:'only-on-failure'},
  globalSetup:'./tests/server.mjs',
  reporter:'list'
})
