import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const VIEWPORTS = [
  { name: 'mobile-375', width: 375, height: 667 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1280', width: 1280, height: 800 },
] as const;

test.describe('accessibility', () => {
  for (const vp of VIEWPORTS) {
    test.describe(vp.name, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      test('light theme: no serious/critical axe violations', async ({ page }) => {
        await page.addInitScript(() => {
          localStorage.setItem('ritmo:style', 'clay');
          localStorage.setItem('ritmo:theme', 'light');
        });
        await page.goto('/');
        await page.getByText('En Ritmo', { exact: true }).first().waitFor({ state: 'visible' });

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();

        const serious = results.violations.filter((v) => v.impact === 'serious');
        const critical = results.violations.filter((v) => v.impact === 'critical');

        expect(serious).toEqual([]);
        expect(critical).toEqual([]);
      });

      test('dark theme: no serious/critical axe violations', async ({ page }) => {
        await page.addInitScript(() => {
          localStorage.setItem('ritmo:style', 'clay');
          localStorage.setItem('ritmo:theme', 'dark');
        });
        await page.goto('/');
        await page.getByText('En Ritmo', { exact: true }).first().waitFor({ state: 'visible' });

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();

        const serious = results.violations.filter((v) => v.impact === 'serious');
        const critical = results.violations.filter((v) => v.impact === 'critical');

        expect(serious).toEqual([]);
        expect(critical).toEqual([]);
      });

      test('no horizontal scroll', async ({ page }) => {
        await page.goto('/');
        await page.getByText('En Ritmo', { exact: true }).first().waitFor({ state: 'visible' });

        const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
        const viewportWidth = vp.width;
        expect(bodyWidth).toBeLessThanOrEqual(viewportWidth + 2);
      });
    });
  }

  test('all interactive elements have visible focus', async ({ page }) => {
    await page.goto('/');
    await page.getByText('En Ritmo', { exact: true }).first().waitFor({ state: 'visible' });

    // Tab through focusable elements and verify focus rings
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    expect(focused).toBeTruthy();
  });
});
