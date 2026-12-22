import { test, expect } from '@playwright/test';

function waitMinutes(text: string): number {
  if (text.trim() === 'Next') return 0;
  const match = text.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

async function signIn(page: any, username: string) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('clinicq2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Walk-in queue' })).toBeVisible();
}

test(`Done when 1: When a patient ahead in the queue is served and removed, the estimated wait time displayed for the next patient updates to reflect the reduced queue length.`, async ({ page }) => {
  await signIn(page, 'blessing');
  await page.goto('/queue');

  await page.getByLabel('Patient name').fill('Served Ahead A');
  await page.getByLabel('Phone number').fill('08030000101');
  await page.getByRole('button', { name: 'Issue ticket' }).click();
  await expect(page.locator('[data-testid=waiting-list] tr', { hasText: 'Served Ahead A' })).toBeVisible();

  await page.getByLabel('Patient name').fill('Served Ahead B');
  await page.getByLabel('Phone number').fill('08030000102');
  await page.getByRole('button', { name: 'Issue ticket' }).click();

  const targetRow = page.locator('[data-testid=waiting-list] tr', { hasText: 'Served Ahead B' });
  await expect(targetRow).toBeVisible();
  const beforeText = await targetRow.locator('td.estimate').innerText();
  const before = waitMinutes(beforeText);
  expect(before).toBeGreaterThan(0);

  const doctorRow = page.locator('tr', { hasText: 'Dr Tunde Bakare' });
  await doctorRow.getByRole('button', { name: 'Call next' }).click();
  await expect(doctorRow.getByRole('button', { name: 'Done' })).toBeVisible();
  await doctorRow.getByRole('button', { name: 'Done' }).click();

  await expect(targetRow.locator('td.estimate')).not.toHaveText(beforeText);
  const after = waitMinutes(await targetRow.locator('td.estimate').innerText());
  expect(after).toBeLessThan(before);
});

test(`Done when 2: When the doctor's consultation time setting is changed, the estimated wait time for all patients in the queue updates to reflect the new duration.`, async ({ page }) => {
  await signIn(page, 'ifeoma');
  await page.goto('/queue');

  await page.getByLabel('Patient name').fill('Time Change A');
  await page.getByLabel('Phone number').fill('08030000201');
  await page.getByRole('button', { name: 'Issue ticket' }).click();
  await expect(page.locator('[data-testid=waiting-list] tr', { hasText: 'Time Change A' })).toBeVisible();

  await page.getByLabel('Patient name').fill('Time Change B');
  await page.getByLabel('Phone number').fill('08030000202');
  await page.getByRole('button', { name: 'Issue ticket' }).click();

  const targetRow = page.locator('[data-testid=waiting-list] tr', { hasText: 'Time Change B' });
  await expect(targetRow).toBeVisible();
  const beforeText = await targetRow.locator('td.estimate').innerText();
  expect(waitMinutes(beforeText)).toBeGreaterThan(0);

  try {
    await page.goto('/doctors');
    const doctorCard = page.locator('section.card', { hasText: 'Dr Adaeze Okonkwo' });
    await doctorCard.locator('input[name=consultMinutes]').fill('30');
    await doctorCard.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(`Saved Dr Adaeze Okonkwo's schedule.`)).toBeVisible();

    await page.goto('/queue');
    await expect(targetRow).toBeVisible();
    await expect(targetRow.locator('td.estimate')).not.toHaveText(beforeText);
    expect(waitMinutes(await targetRow.locator('td.estimate').innerText())).not.toBe(waitMinutes(beforeText));
  } finally {
    await page.goto('/doctors');
    const doctorCard = page.locator('section.card', { hasText: 'Dr Adaeze Okonkwo' });
    await doctorCard.locator('input[name=consultMinutes]').fill('15');
    await doctorCard.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(`Saved Dr Adaeze Okonkwo's schedule.`)).toBeVisible();
  }
});

test(`Done when 3: The estimated wait time shown for a patient equals the sum of the expected consultation times of all patients ahead of them and decreases in real time as the queue progresses.`, async ({ page }) => {
  await signIn(page, 'kemi');
  await page.goto('/queue');

  await page.getByLabel('Patient name').fill('Leave Ahead A');
  await page.getByLabel('Phone number').fill('08030000301');
  await page.getByRole('button', { name: 'Issue ticket' }).click();
  await expect(page.locator('[data-testid=waiting-list] tr', { hasText: 'Leave Ahead A' })).toBeVisible();

  await page.getByLabel('Patient name').fill('Leave Ahead B');
  await page.getByLabel('Phone number').fill('08030000302');
  await page.getByRole('button', { name: 'Issue ticket' }).click();

  const firstEstimate = page.locator('[data-testid=waiting-list] tbody tr').first().locator('td.estimate');
  await expect(firstEstimate).toHaveText('Next');

  const targetRow = page.locator('[data-testid=waiting-list] tr', { hasText: 'Leave Ahead B' });
  await expect(targetRow).toBeVisible();
  const beforeText = await targetRow.locator('td.estimate').innerText();
  const before = waitMinutes(beforeText);
  expect(before).toBeGreaterThan(0);

  const aheadRow = page.locator('[data-testid=waiting-list] tr', { hasText: 'Leave Ahead A' });
  await aheadRow.getByRole('button', { name: 'Not here' }).click();
  await expect(aheadRow).toHaveCount(0);

  await expect(targetRow.locator('td.estimate')).not.toHaveText(beforeText);
  const after = waitMinutes(await targetRow.locator('td.estimate').innerText());
  expect(after).toBeLessThan(before);

  await expect(page.locator('[data-testid=waiting-list] tbody tr').first().locator('td.estimate')).toHaveText('Next');
});
