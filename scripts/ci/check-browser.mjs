// Does the installed browser really start? A damaged cache does not, and the workflow then downloads it again.
import * as playwright from '@playwright/test';

const browser = await playwright[process.argv[2]].launch();
const page = await browser.newPage();
await page.setContent('<p>ok</p>');
if ((await page.textContent('p')) !== 'ok') throw new Error('the browser does not show a page');
await browser.close();
