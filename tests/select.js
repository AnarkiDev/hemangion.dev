import { expect } from '@playwright/test'

// Use the catalog listbox and also assert the underlying submitted value.
export async function choose(page, selector, value) {
  const field = page.locator(selector)
  const trigger = field.locator('..').getByRole('combobox')
  const label = await field.locator('option[value="' + value + '"]').textContent()
  await trigger.click()
  await page.getByRole('option', { name: label, exact: true }).click()
  await expect(field).toHaveValue(value)
  await expect(trigger).toHaveText(label)
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
}
