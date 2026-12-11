import { expect, test } from '@playwright/test';
import { spinSyntheticReport } from '../src/test/fixtures/spin-report';

test.skip(process.env.PLAYWRIGHT_SPIN_PREVIEW !== '1', 'Synthetic loopback preview only.');

test('shows selected catalog content in two columns on desktop and one on mobile', async ({ page, baseURL }, info) => {
  expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:/);
  const report = spinSyntheticReport;
  const resultUrl = '/discovery/result?id=' + report.reference;
  await page.addInitScript(id => sessionStorage.setItem('spin-result-' + id, 'a'.repeat(64)), report.reference);
  await page.route('**/api/**', route => route.abort());
  await page.route('**/api/discovery/spin/**/result', route => route.fulfill({ json: { success: true, report } }));
  const mobile = info.project.name.includes('mobile');
  await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
  await page.goto(resultUrl);
  await expect(page.getByRole('heading', { name: 'Opsi Pengembangan' })).toBeVisible();
  const program = page.getByRole('region', { name: report.solutions[0].name });
  const objectives = program.getByRole('heading', { name: 'Sasaran pembelajaran' });
  const activities = program.getByRole('heading', { name: 'Materi dan aktivitas' });
  await expect(objectives).toBeVisible();
  await expect(activities).toBeVisible();
  await expect(program.getByRole('heading', { name: 'Hasil yang dibawa peserta' })).toBeVisible();
  await expect(program.getByText('Desain agenda dan fasilitasi diskusi.')).toBeVisible();
  expect(await program.getByText('Desain agenda dan fasilitasi diskusi.').evaluate(item => getComputedStyle(item).listStyleType)).toBe('disc');
  await expect(program.getByText('Meeting Leadership')).toBeVisible();
  await expect(program.getByText(/Rp\s*25/)).toHaveCount(0);

  const first = await objectives.boundingBox();
  const second = await activities.boundingBox();
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  if (mobile) {
    expect(second!.x).toBeCloseTo(first!.x, 0);
    expect(second!.y).toBeGreaterThan(first!.y);
  } else {
    expect(second!.x).toBeGreaterThan(first!.x);
    expect(second!.y).toBeCloseTo(first!.y, 0);
  }
  if (process.env.SPIN_REPORT_QA_DIR) {
    await program.screenshot({ path: process.env.SPIN_REPORT_QA_DIR + '/' + info.project.name + '.png' });
  }
  await page.setViewportSize({ width: 320, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
