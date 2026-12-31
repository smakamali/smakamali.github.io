import { expect, type Page } from '@playwright/test';

/** Brings the research card that holds `selector` into view; does nothing for things outside the carousel. */
export async function showCard(page: Page, selector: string): Promise<void> {
  const i = await page.locator('#deck > *').evaluateAll((cards, s) => cards.findIndex((c) => c.querySelector(s)), selector);
  if (i < 0) return;
  await page.locator('#dd button').nth(i).click();
  await expect(page.locator('#dn')).toHaveText(`${i + 1} of 4`);
  await page.waitForFunction((n) => {
    const deck = document.querySelector('#deck')!;
    return Math.abs(deck.children[n].getBoundingClientRect().left - deck.getBoundingClientRect().left) < 1;
  }, i);
}
