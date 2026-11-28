/**
 * End-to-end smoke test: every main flow for both roles, against a running app.
 *   pnpm e2e                                   # local, http://localhost:3000
 *   pnpm e2e https://rentfloor.vercel.app      # live
 * Needs Chromium once: npx playwright install chromium. It uses the demo accounts (and resets them)
 * and creates throwaway sign-ups with @example.com emails.
 */
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] || 'http://localhost:3000';
const stamp = String(process.argv[3] || Date.now());
const results = [];
let PAGE; const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push(`PASS ${name} (${Date.now() - t}ms)`); } catch (e) { results.push(`FAIL ${name}: ${e.message.split('\n')[0]}`); if (PAGE) await PAGE.screenshot({ path: 'e2e/fail-' + name.replace(/\W+/g, '-') + '.png' }).catch(() => {}); await PAGE?.keyboard.press('Escape').catch(() => {}); } };
const toast = (p, text) => p.getByText(text).first().waitFor({ timeout: 15000 });
const dialog = (p) => p.getByRole('dialog');

(async () => {
  const b = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  p.setDefaultTimeout(20000);
  PAGE = p;

  await step('manager demo login', async () => {
    await p.goto(BASE + '/login');
    await p.getByRole('button', { name: /Continue as property manager/ }).click();
    await p.waitForURL(/dashboard/);
    await p.getByRole('heading', { name: /Good (morning|afternoon|evening), Ritika/ }).waitFor();
  });
  await step('reset demo data', async () => {
    await p.getByRole('button', { name: 'Reset demo data' }).click();
    await p.waitForTimeout(1500);
    await p.getByRole('heading', { name: /Ritika/ }).waitFor();
  });
  await step('add unit 404 to Lotus Residency', async () => {
    await p.goto(BASE + '/properties');
    await p.getByRole('link', { name: /Lotus Residency/ }).first().click();
    await p.waitForURL(/properties\/.+/);
    await p.getByRole('button', { name: 'Add unit' }).first().click();
    const d = dialog(p);
    await d.getByLabel('Unit number').fill('404');
    await d.getByLabel(/^Floor/).fill('4');
    await d.getByLabel(/Asking rent/).fill('35000');
    await d.getByRole('button', { name: 'Add unit' }).click();
    await toast(p, 'Unit added.');
    await p.getByRole('listitem', { name: /Unit 404/ }).waitFor();
  });
  await step('duplicate unit shows error and keeps values', async () => {
    await p.getByRole('button', { name: 'Add unit' }).first().click();
    const d = dialog(p);
    await d.getByLabel('Unit number').fill('404');
    await d.getByLabel(/Asking rent/).fill('35000');
    await d.getByRole('button', { name: 'Add unit' }).click();
    await d.getByRole('alert').filter({ hasText: 'already exists' }).waitFor();
    if (await d.getByLabel('Unit number').inputValue() !== '404') throw new Error('value lost');
    await d.getByRole('button', { name: 'Cancel' }).click();
    await p.getByRole('button', { name: 'Add unit' }).first().click();
    if (await dialog(p).getByRole('alert').count()) throw new Error('stale error on reopen');
    await dialog(p).getByRole('button', { name: 'Cancel' }).click();
  });
  await step('save while offline shows an error and keeps input', async () => {
    await p.goto(BASE + '/tenants');
    await p.getByRole('button', { name: 'Add tenant' }).first().click();
    const d = dialog(p);
    await d.getByLabel('Full name').fill('Offline Person');
    await d.getByLabel('Email').fill(`offline.${stamp}@example.com`);
    await p.context().setOffline(true);
    await d.getByRole('button', { name: 'Add tenant' }).click();
    await d.getByRole('alert').filter({ hasText: 'did not respond' }).waitFor();
    await p.context().setOffline(false);
    if (await d.getByLabel('Full name').inputValue() !== 'Offline Person') throw new Error('input lost');
    await d.getByRole('button', { name: 'Cancel' }).click();
  });
  await step('add tenant', async () => {
    await p.goto(BASE + '/tenants');
    await p.getByRole('button', { name: 'Add tenant' }).first().click();
    const d = dialog(p);
    await d.getByLabel('Full name').fill('Kabir Sethi');
    await d.getByLabel('Email').fill(`kabir.${stamp}@example.com`);
    await d.getByRole('button', { name: 'Add tenant' }).click();
    await toast(p, 'Tenant added.');
    await p.getByText('Kabir Sethi').first().waitFor();
  });
  await step('let unit 404 to the new tenant', async () => {
    await p.goto(BASE + '/properties');
    await p.getByRole('link', { name: /Lotus Residency/ }).first().click();
    await p.locator('li', { hasText: '404' }).getByRole('button', { name: 'Let this unit' }).click();
    const d = dialog(p);
    await d.getByLabel('Tenant').selectOption({ label: 'Kabir Sethi' });
    await d.getByRole('button', { name: 'Create lease' }).click();
    await toast(p, /Lease created/);
    await p.locator('li', { hasText: '404' }).getByText('Kabir Sethi').waitFor();
  });
  await step('new lease charge is due, not overdue', async () => {
    await p.goto(BASE + '/rent?status=all');
    const row = p.locator('li', { hasText: 'Kabir Sethi' }).first();
    await row.waitFor();
    const txt = await row.innerText();
    if (/Overdue/.test(txt)) throw new Error('first charge is overdue: ' + txt.replace(/\n/g, ' | '));
  });
  await step('record part payment then full', async () => {
    await p.goto(BASE + '/rent');
    const row = p.locator('li', { hasText: 'Kabir Sethi' }).first();
    await row.getByRole('button', { name: /Record/ }).click();
    let d = dialog(p);
    await d.getByLabel(/Amount/).fill('10000');
    await d.getByRole('button', { name: 'Record payment' }).click();
    await toast(p, 'Part payment recorded.');
    await p.locator('li', { hasText: 'Kabir Sethi' }).first().getByText('Part paid').waitFor();
    await p.locator('li', { hasText: 'Kabir Sethi' }).first().getByRole('button', { name: /Record/ }).click();
    d = dialog(p);
    await d.getByLabel(/Amount/).fill('99999');
    await d.getByRole('button', { name: 'Record payment' }).click();
    const msg = await d.getByLabel(/Amount/).evaluate((el) => el.validationMessage);
    if (!msg) throw new Error('overpayment was not blocked');
    await d.getByLabel(/Amount/).fill('25000');
    await d.getByRole('button', { name: 'Record payment' }).click();
    await toast(p, /paid in full/);
  });
  await step('end lease, delete unit, remove tenant', async () => {
    await p.goto(BASE + '/properties');
    await p.getByRole('link', { name: /Lotus Residency/ }).first().click();
    await p.locator('li', { hasText: '404' }).getByRole('button', { name: 'End lease' }).click();
    await dialog(p).getByRole('button', { name: 'End lease' }).click();
    await toast(p, /Lease ended/);
    await p.locator('li', { hasText: '404' }).getByRole('button', { name: 'Delete' }).click();
    await dialog(p).getByRole('button', { name: 'Delete unit' }).click();
    await toast(p, 'Unit deleted.');
    await p.goto(BASE + '/tenants');
    await p.locator('li', { hasText: 'Kabir Sethi' }).getByRole('button', { name: 'Remove' }).click();
    await dialog(p).getByRole('button', { name: 'Remove tenant' }).click();
    await toast(p, 'Tenant removed.');
  });
  await step('add and delete a property', async () => {
    await p.goto(BASE + '/properties');
    await p.getByRole('button', { name: 'Add property' }).first().click();
    const d = dialog(p);
    await d.getByLabel('Name').fill('Neem Tree Homes');
    await d.getByLabel('Street address').fill('45, Vasant Vihar');
    await d.getByLabel('City').fill('New Delhi');
    await d.getByRole('button', { name: 'Add property' }).click();
    await toast(p, 'Property added.');
    await p.getByRole('link', { name: /Neem Tree Homes/ }).click();
    await p.getByRole('button', { name: 'Delete' }).first().click();
    await dialog(p).getByRole('button', { name: 'Delete property' }).click();
    await p.waitForURL(/\/properties(\?|$)/);
    await p.getByRole('heading', { name: 'Properties', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Add property' }).first().waitFor();
    await toast(p, 'Property deleted.');
    if (await p.getByText('Neem Tree Homes').count()) throw new Error('still listed');
  });
  await step('tenant reports repair, manager resolves it', async () => {
    const t = await (await b.newContext()).newPage();
    t.setDefaultTimeout(20000);
    await t.goto(BASE + '/login');
    await t.getByRole('button', { name: /Continue as tenant/ }).click();
    await t.waitForURL(/portal/);
    await t.getByRole('button', { name: 'Report a repair' }).click();
    const d = t.getByRole('dialog');
    await d.getByLabel('What needs fixing').fill(`Window latch broken ${stamp}`);
    await d.getByRole('button', { name: 'Send request' }).click();
    await t.getByText(/Request sent/).first().waitFor();
    await step('tenant pays rent', async () => {
      await t.getByRole('button', { name: /^Pay ₹/ }).first().click();
      await t.getByRole('dialog').getByRole('button', { name: /^Pay ₹/ }).click();
      await t.getByText(/You are paid up/).waitFor();
    });
    await t.context().close();
    await p.goto(BASE + '/maintenance');
    const row = p.locator('li', { hasText: `Window latch broken ${stamp}` });
    await row.waitFor();
    await row.getByRole('button', { name: 'Update' }).click();
    await dialog(p).getByLabel('Status').selectOption('resolved');
    await dialog(p).getByRole('button', { name: 'Save' }).click();
    await toast(p, 'Marked resolved.');
  });
  await step('signup flows and email login', async () => {
    const c = await b.newContext(); const s = await c.newPage(); s.setDefaultTimeout(20000);
    const email = `mgr.${stamp}@example.com`;
    await s.goto(BASE + '/signup');
    await s.getByText('Tenant', { exact: true }).click();
    await s.getByLabel('Full name').fill('Nobody Invited');
    await s.getByLabel('Email').fill(`nobody.${stamp}@example.com`);
    await s.getByLabel('Password').fill('longpassword1');
    await s.getByRole('button', { name: 'Create account' }).click();
    await s.getByRole('alert').filter({ hasText: 'No manager has added this email' }).waitFor();
    await s.getByText('Property manager', { exact: true }).click();
    await s.getByLabel('Full name').fill('Meher Anand');
    await s.getByLabel('Email').fill(email);
    await s.getByRole('button', { name: 'Create account' }).click();
    await s.waitForURL(/dashboard/);
    await s.getByText('Add your first property').waitFor();
    await s.goto(BASE + '/tenants');
    await s.getByRole('button', { name: 'Add tenant' }).first().click();
    await s.getByRole('dialog').getByLabel('Full name').fill('Invited Tenant');
    await s.getByRole('dialog').getByLabel('Email').fill(`inv.${stamp}@example.com`);
    await s.getByRole('dialog').getByRole('button', { name: 'Add tenant' }).click();
    await s.getByText('Tenant added.').waitFor();
    await s.getByRole('button', { name: /Sign out/ }).first().click();
    await s.waitForURL(/login/);
    await s.getByLabel('Email').fill(email); await s.getByLabel('Password').fill('wrongpass');
    await s.getByRole('button', { name: 'Sign in' }).click();
    await s.getByRole('alert').filter({ hasText: 'incorrect' }).waitFor();
    await s.getByLabel('Password').fill('longpassword1');
    await s.getByRole('button', { name: 'Sign in' }).click();
    await s.waitForURL(/dashboard/);
    await s.getByRole('button', { name: /Sign out/ }).first().click();
    await s.waitForURL(/login/);
    await s.goto(BASE + '/signup');
    await s.getByText('Tenant', { exact: true }).click();
    await s.getByLabel('Full name').fill('Invited Tenant');
    await s.getByLabel('Email').fill(`inv.${stamp}@example.com`);
    await s.getByLabel('Password').fill('longpassword1');
    await s.getByRole('button', { name: 'Create account' }).click();
    await s.waitForURL(/portal/);
    await s.getByText('No active lease').waitFor();
    await c.close();
  });
  await step('cross-account access is blocked', async () => {
    const c = await b.newContext(); const s = await c.newPage();
    await s.goto(BASE + '/login'); await s.getByLabel('Email').fill(`mgr.${stamp}@example.com`); await s.getByLabel('Password').fill('longpassword1');
    await s.getByRole('button', { name: 'Sign in' }).click(); await s.waitForURL(/dashboard/);
    await p.goto(BASE + '/properties'); const href = await p.locator('a[href^="/properties/"]').first().getAttribute('href');
    await s.goto(BASE + href);
    await s.getByText('Property not found').waitFor();
    await s.goto(BASE + '/portal'); if (!/dashboard/.test(s.url())) throw new Error('manager reached portal');
    await c.close();
  });
  console.log(results.join('\n'));
  await b.close();
  if (results.some((r) => r.startsWith('FAIL'))) process.exitCode = 1;
})();
