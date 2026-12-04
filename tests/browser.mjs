import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = process.env.PREVIEW_URL ?? 'http://127.0.0.1:3000';
const executablePath = process.env.CHROMIUM_PATH ?? (process.platform === 'linux' ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });

async function profile(page, name) {
  await page.getByRole('button', { name: 'Το προφίλ σου' }).click();
  await page.getByRole('button', { name: `Συνέχεια ως ${name}` }).click();
}

async function visible(locator) {
  await locator.waitFor({ state: 'visible', timeout: 5000 });
}
const tab = (page, name) => page.getByRole('tab', { name });
const arrival = (page) => page.getByRole('button').filter({ hasText: 'Έφτασα!' });
const mute = (page) => page.getByRole('switch', { name: 'Υπενθυμίσεις για αυτή τη συνάντηση' });
const firstNotice = (page) => page.getByText('Μιχάλης έφτασε στο «Μοναστηράκι». Η καρέκλα σου ζήτησε επίδομα αναμονής.', { exact: true });

try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'el-GR' });
  desktop.setDefaultTimeout(10000);
  const page = await desktop.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base);
  await visible(page.getByRole('heading', { name: 'Μοναστηράκι' }));
  await visible(firstNotice(page));
  assert.ok(await arrival(page).isEnabled());
  await page.getByRole('button', { name: 'Το προφίλ σου' }).click();
  await page.getByText('Επαναφορά επίδειξης', { exact: true }).click();
  await page.getByText('Επαναφορά και έναρξη', { exact: true }).click();
  await visible(page.getByText('0/3 έφτασαν'));
  await arrival(page).evaluate((element) => { element.click(); element.click(); });
  await visible(page.getByText('Έφτασες στις 20:55', { exact: true }));
  await visible(page.getByText('5′ νωρίτερα', { exact: true }));
  await visible(page.getByText('1/3 έφτασαν'));
  assert.equal(await firstNotice(page).count(), 0);

  const secondView = await desktop.newPage();
  await secondView.goto(base);
  await secondView.bringToFront();
  await visible(secondView.getByText('1/3 έφτασαν'));
  await visible(firstNotice(secondView));
  await secondView.getByRole('button', { name: 'Ειδοποιήσεις επίδειξης' }).click();
  await visible(secondView.getByRole('dialog').getByText(
    'Οι πατάτες σε κήρυξαν αγνοούμενο. Η δίκη ξεκινάει με κέτσαπ.', { exact: true },
  ));
  await secondView.getByRole('button', { name: 'Άνοιγμα συνάντησης' }).click();
  await arrival(secondView).click();
  await visible(secondView.getByText('Έφτασες στις 21:04', { exact: true }));
  assert.equal(await firstNotice(secondView).count(), 0);
  await visible(page.getByText('2/3 έφτασαν'));
  const spectator = await desktop.newPage();
  await spectator.goto(base);
  await visible(spectator.getByText('2/3 έφτασαν'));
  await page.bringToFront();
  await visible(page.getByText('+9′ από την πρώτη άφιξη', { exact: true }));
  await profile(page, 'Νίκος');
  await visible(firstNotice(page));
  await mute(page).click();
  await visible(page.getByText('Σε σίγαση για εσένα', { exact: true }));
  assert.equal(await firstNotice(page).count(), 0);
  await profile(page, 'Ελένη');
  assert.equal(await mute(page).getAttribute('aria-checked'), 'true');
  await profile(page, 'Νίκος');
  assert.equal(await mute(page).getAttribute('aria-checked'), 'false');
  await arrival(page).click();
  await visible(page.getByText('Η συνάντηση έληξε', { exact: true }));
  await visible(secondView.getByText('Η συνάντηση έληξε', { exact: true }));
  await visible(spectator.getByText('Η συνάντηση έληξε', { exact: true }));
  await spectator.close();

  await page.getByRole('button', { name: 'Το προφίλ σου' }).click();
  await page.getByText('Επαναφορά επίδειξης', { exact: true }).click();
  await page.getByText('Επαναφορά και έναρξη', { exact: true }).click();
  await page.getByText('Αλλαγή διαστήματος', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Υπενθύμιση κάθε πόσα λεπτά (1–60)' }).fill('3');
  await page.getByText('Αποθήκευση διαστήματος', { exact: true }).click();
  await visible(page.getByText('Κάθε 3′ μετά την πρώτη άφιξη', { exact: true }));
  await arrival(page).click();
  await visible(page.getByText('Έφτασες στις 20:55', { exact: true }));
  await page.getByText('Λήξη συνάντησης', { exact: true }).click();
  await page.getByRole('button').filter({ hasText: 'Λήξη συνάντησης' }).last().click();
  await visible(page.getByText('Χωρίς καταγεγραμμένη άφιξη', { exact: true }));
  await tab(page, 'Ιστορικό').click();
  await page.getByText('Μοναστηράκι', { exact: true }).click();
  await visible(page.getByText('Χωρίς καταγεγραμμένη άφιξη', { exact: true }));

  await tab(page, 'Παρέες').click();
  await page.getByText('Νέα παρέα', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Όνομα παρέας' }).fill('Βραδινή βόλτα');
  await page.getByText('Δημιουργία παρέας', { exact: true }).click();
  await visible(page.getByText('Βραδινή βόλτα', { exact: true }));
  await page.getByText('Πρόσκληση', { exact: true }).last().click();
  const link = await page.getByText(/^poueisaire:\/\/invite\//).textContent();
  assert.ok(link);
  await page.getByRole('button', { name: 'Κλείσιμο' }).click();
  await profile(page, 'Ελένη');
  assert.equal(await page.getByText('Βραδινή βόλτα', { exact: true }).count(), 0);
  await page.getByText('Μπες σε παρέα', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Κωδικός ή σύνδεσμος πρόσκλησης' }).fill(link);
  await page.getByText('Μπες στην παρέα', { exact: true }).click();
  await visible(page.getByText('Βραδινή βόλτα', { exact: true }));
  await page.getByText('Νέα συνάντηση', { exact: true }).last().click();
  await page.getByRole('textbox', { name: 'Σημείο συνάντησης' }).fill('Σύνταγμα');
  assert.equal(await page.getByRole('textbox', { name: 'Υπενθύμιση κάθε πόσα λεπτά (1–60)' }).inputValue(), '1');
  await page.getByText('Δημιουργία συνάντησης', { exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Σύνταγμα' }));
  await profile(page, 'Μιχάλης');
  assert.ok(await arrival(page).isDisabled());
  await page.getByText('Θα έρθω', { exact: true }).click();
  assert.ok(await arrival(page).isEnabled());
  await page.getByText('Δεν θα έρθω', { exact: true }).click();
  assert.ok(await arrival(page).isDisabled());
  assert.deepEqual(errors, []);

  const compact = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  compact.setDefaultTimeout(10000);
  await compact.goto(base);
  await visible(compact.getByRole('heading', { name: 'Μοναστηράκι' }));
  await compact.getByRole('button', { name: 'Ειδοποιήσεις επίδειξης' }).click();
  await visible(firstNotice(compact));
  await compact.getByRole('button', { name: 'Άνοιγμα συνάντησης' }).click();
  const compactCTA = await arrival(compact).boundingBox();
  assert.ok(compactCTA && compactCTA.y + compactCTA.height < 500);
  await arrival(compact).click({ timeout: 5000 });
  await visible(compact.getByText('Έφτασες στις 21:04', { exact: true }));

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'el-GR' });
  mobile.setDefaultTimeout(10000);
  await mobile.goto(base);
  await visible(mobile.getByRole('heading', { name: 'Μοναστηράκι' }));
  const cta = await arrival(mobile).boundingBox();
  assert.ok(cta && cta.y + cta.height < 630 && cta.height >= 44);
  assert.equal(await mobile.locator('html').getAttribute('lang'), 'el');
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await tab(mobile, 'Ιστορικό').click();
  await visible(mobile.getByText('Πετράλωνα', { exact: true }));
  console.log('Επιτυχία: τρία προφίλ, συγχρονισμός, επαναλαμβανόμενη ειδοποίηση, σίγαση, προσκλήσεις, άφιξη, λήξη και διάταξη κινητού.');
} finally {
  await browser.close();
}
