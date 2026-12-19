import '#styles/tokens.css';

import type { MouseEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import { NumericInput } from '#components/numeric-input';
import { applyTheme } from '#storybook/themes';

import { Checkbox } from './index';

const box = () => page.getByRole('checkbox').element() as HTMLInputElement;

beforeEach(async () => {
	applyTheme('classic');
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test.each(['span', 'div', 'label'] as const)('CH-1: клик по подписи тегом %s и пробел переключают один раз', async (labelTag) => {
	const onCheckedChange = vi.fn();

	await render(
		<KitProvider labelTag={labelTag}>
			<Checkbox onCheckedChange={onCheckedChange}>Копировать фото</Checkbox>
		</KitProvider>
	);
	expect(page.getByText('Копировать фото').element().localName).toBe(labelTag);

	await page.getByText('Копировать фото').click();
	expect(onCheckedChange.mock.calls).toEqual([[true]]);
	expect(document.activeElement).toBe(box());

	await userEvent.keyboard(' ');
	expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);

	await page.getByRole('checkbox').click();
	expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
});

test('CH-1: промежуток между квадратом и подписью тоже нажимается', async () => {
	await render(<Checkbox>Копировать фото</Checkbox>);

	const { right, top } = box().getBoundingClientRect();

	(document.elementFromPoint(right + 3, top + 8) as HTMLElement).click();
	expect(box().checked).toBe(true);
});

test('CH-2: без подписи квадрат 16px', async () => {
	await render(<div data-testid='place' style={{ display: 'inline-flex' }}><Checkbox aria-label='Копировать фото'/></div>);

	const { width, height } = page.getByTestId('place').element().getBoundingClientRect();

	expect([width, height]).toEqual([16, 16]);
	await expect.element(page.getByRole('checkbox', { name: 'Копировать фото' })).toBeInTheDocument();
});

test('CH-2: без подписи имя даёт подпись Field', async () => {
	await render(
		<Field.Root>
			<Field.Label>Активен</Field.Label>
			<Field.Control><Checkbox/></Field.Control>
		</Field.Root>
	);

	await expect.element(page.getByRole('checkbox', { name: 'Активен' })).toBeInTheDocument();
});

test('CH-3: длинная подпись переносится, квадрат у первой строки', async () => {
	await render(<div style={{ width: 120 }}><Checkbox>Копировать фото и описание в новую экскурсию</Checkbox></div>);

	const caption = page.getByText('Копировать', { exact: false }).element().getBoundingClientRect();
	const { top, width, height } = box().getBoundingClientRect();

	expect(caption.height).toBeGreaterThanOrEqual(36);
	expect(top + height / 2).toBe(caption.top + 9);
	expect([width, height]).toEqual([16, 16]);
});

test('CH-4: ссылка, кнопка и поле внутри подписи флажок не переключают', async () => {
	await render(
		<KitProvider labelTag='label'>
			<Checkbox>
				Согласен с <a href='#rules'>правилами</a> на <NumericInput data-testid='days' defaultValue={2}/> дня
				<button type='button'>Подробнее</button>
				<select><option>сразу</option></select>
			</Checkbox>
		</KitProvider>
	);

	await page.getByRole('link').click();
	await page.getByRole('button').click();
	await page.getByRole('combobox').click();
	await userEvent.keyboard('{Escape}');
	await page.getByTestId('days').click();
	expect(box().checked).toBe(false);
	expect(document.activeElement).toBe(page.getByTestId('days').element());

	await page.getByText('Согласен', { exact: false }).click({ position: { x: 10, y: 5 } });
	expect(box().checked).toBe(true);
	expect(document.activeElement).toBe(box());
});

test('CH-4: у недоступного флажка ссылка в подписи работает', async () => {
	const onClick = vi.fn((event: MouseEvent) => {
		event.preventDefault();
	});

	await render(<Checkbox disabled>Согласен с <a href='#rules' onClick={onClick}>правилами</a></Checkbox>);
	await page.getByRole('link').click();

	expect(onClick).toHaveBeenCalledOnce();
	expect(getComputedStyle(box().nextElementSibling as Element).cursor).toBe('auto');
});

test('SC-2: ошибка красит рамку квадрата, в том числе отмеченного и в фокусе', async () => {
	const screen = await render(<Checkbox invalid style={{ transition: 'none' }}>Копировать фото</Checkbox>);
	const borderColor = () => getComputedStyle(box()).borderColor;

	expect(borderColor()).toBe('rgb(220, 53, 69)');

	box().focus();
	expect(borderColor()).toBe('rgb(220, 53, 69)');

	await screen.rerender(<Checkbox invalid checked style={{ transition: 'none' }}>Копировать фото</Checkbox>);
	expect(borderColor()).toBe('rgb(220, 53, 69)');
});

test('SC-3: недоступный флажок не меняется и бледнеет вместе с подписью', async () => {
	const onCheckedChange = vi.fn();

	await render(<fieldset disabled><Checkbox data-testid='box' onCheckedChange={onCheckedChange}>Копировать фото</Checkbox></fieldset>);

	const caption = page.getByText('Копировать фото').element() as HTMLElement;

	caption.click();
	expect(onCheckedChange).not.toHaveBeenCalled();
	expect(getComputedStyle(box().parentElement as HTMLElement).opacity).toBe('0.65');
});

test('SC-5: значение от страницы событий не вызывает', async () => {
	const onCheckedChange = vi.fn();
	const screen = await render(<Checkbox checked={false} onCheckedChange={onCheckedChange}>Копировать фото</Checkbox>);

	await screen.rerender(<Checkbox checked onCheckedChange={onCheckedChange}>Копировать фото</Checkbox>);
	expect(box().checked).toBe(true);
	expect(onCheckedChange).not.toHaveBeenCalled();
});

test('страница не приняла значение: флажок остаётся прежним', async () => {
	const onCheckedChange = vi.fn();

	await render(<Checkbox checked={false} onCheckedChange={onCheckedChange}>Копировать фото</Checkbox>);
	await page.getByRole('checkbox').click();

	expect(box().checked).toBe(false);
	expect(onCheckedChange.mock.calls).toEqual([[true]]);
});

test('внутри Field: правка вызывает onErrorClear, имя остаётся своим', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Нужно согласие' onErrorClear={onErrorClear}>
			<Field.Label>Правила</Field.Label>
			<Field.Control><Checkbox style={{ transition: 'none' }}>Согласен</Checkbox></Field.Control>
		</Field.Root>
	);
	expect(getComputedStyle(box()).borderColor).toBe('rgb(220, 53, 69)');

	await page.getByRole('checkbox', { name: 'Согласен', exact: true }).click();
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('отмеченный флажок уходит с формой', async () => {
	await render(<form data-testid='form'><Checkbox name='photos' value='all' defaultChecked>Копировать фото</Checkbox></form>);

	expect([...new FormData(page.getByTestId('form').element() as HTMLFormElement)]).toEqual([['photos', 'all']]);
});

test('className на обёртке, ref на самом флажке, имя страницы важнее подписи', async () => {
	const ref = vi.fn();

	await render(<Checkbox ref={ref} className='mine' aria-label='Своё имя'>Копировать фото</Checkbox>);

	await expect.element(page.getByRole('checkbox', { name: 'Своё имя' })).toBeInTheDocument();
	expect(box().parentElement?.classList.contains('mine')).toBe(true);
	expect(ref).toHaveBeenCalledWith(box());
});
