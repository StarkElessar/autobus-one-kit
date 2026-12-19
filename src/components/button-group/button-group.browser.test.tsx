import '#styles/tokens.css';

import type { MouseEvent, SubmitEvent } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { saveIcon } from '#icons';
import { applyTheme } from '#storybook/themes';

import { ButtonGroup } from './index';

const button = (name: string) => page.getByRole('button', { name, exact: true }).element() as HTMLButtonElement;
const pressed = () => page.getByRole('button').elements()
	.filter((element) => element.getAttribute('aria-pressed') === 'true')
	.map((element) => element.textContent);

const items = (
	<>
		<ButtonGroup.Item value={1}>Пн</ButtonGroup.Item>
		<ButtonGroup.Item value={2}>Вт</ButtonGroup.Item>
		<ButtonGroup.Item value={3}>Ср</ButtonGroup.Item>
	</>
);

beforeEach(async () => {
	applyTheme('classic');
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('BG-1: одна рамка между соседями, скруглены только края', async () => {
	await render(<ButtonGroup.Root>{items}</ButtonGroup.Root>);

	const [first, second, third] = ['Пн', 'Вт', 'Ср'].map(button);
	const radius = (element: HTMLElement | undefined) => element && getComputedStyle(element).borderRadius;

	expect(second?.getBoundingClientRect().left).toBe((first?.getBoundingClientRect().right ?? 0) - 1);
	expect(third?.getBoundingClientRect().left).toBe((second?.getBoundingClientRect().right ?? 0) - 1);
	expect([radius(first), radius(second), radius(third)]).toEqual(['4px 0px 0px 4px', '0px', '0px 4px 4px 0px']);
});

test('BG-1: единственная кнопка скруглена целиком', async () => {
	await render(<ButtonGroup.Root><ButtonGroup.Item value={1}>Пн</ButtonGroup.Item></ButtonGroup.Root>);

	expect(getComputedStyle(button('Пн')).borderRadius).toBe('4px');
});

test('BG-2: выбранная выделена цветом', async () => {
	await render(<ButtonGroup.Root defaultValue={2}>{items}</ButtonGroup.Root>);

	const { backgroundColor, borderColor, color } = getComputedStyle(button('Вт'));

	expect([backgroundColor, borderColor, color]).toEqual(['rgb(111, 189, 221)', 'rgb(111, 189, 221)', 'rgb(255, 255, 255)']);
	expect(getComputedStyle(button('Пн')).backgroundColor).toBe('rgb(217, 236, 245)');
});

test('BG-3: повторный клик выбор не снимает', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<ButtonGroup.Root defaultValue={null} onValueChange={onValueChange}>{items}</ButtonGroup.Root>);

	expect(pressed()).toEqual([]);

	await page.getByText('Вт').click();
	await page.getByText('Вт').click();
	expect(pressed()).toEqual(['Вт']);
	expect(onValueChange.mock.calls).toEqual([[2]]);

	await screen.rerender(<ButtonGroup.Root value={null} onValueChange={onValueChange}>{items}</ButtonGroup.Root>);
	expect(pressed()).toEqual([]);
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('BG-4: multiple отдаёт значения в порядке кнопок', async () => {
	const onValueChange = vi.fn();

	await render(<ButtonGroup.Root multiple onValueChange={onValueChange}>{items}</ButtonGroup.Root>);
	await page.getByText('Ср').click();
	await page.getByText('Пн').click();
	expect(pressed()).toEqual(['Пн', 'Ср']);

	await page.getByText('Ср').click();
	expect(onValueChange.mock.calls).toEqual([[[3]], [[1, 3]], [[1]]]);
});

test('BG-4: значение, для которого кнопки нет, не теряется', async () => {
	const onValueChange = vi.fn();

	await render(<ButtonGroup.Root multiple value={[7, 3]} onValueChange={onValueChange}>{items}</ButtonGroup.Root>);
	await page.getByText('Пн').click();

	expect(onValueChange.mock.calls).toEqual([[[7, 1, 3]]]);
});

test('BG-4: порядок кнопок и после выключения, даже если страница передала другой', async () => {
	const onValueChange = vi.fn();

	await render(<ButtonGroup.Root multiple value={[3, 1, 2]} onValueChange={onValueChange}>{items}</ButtonGroup.Root>);
	await page.getByText('Вт').click();

	expect(onValueChange.mock.calls).toEqual([[[1, 3]]]);
});

test('BG-5: Tab по каждой кнопке, стрелки по кругу без выбора, пробел и Enter выбирают', async () => {
	const onValueChange = vi.fn();

	await render(<ButtonGroup.Root onValueChange={onValueChange}>{items}</ButtonGroup.Root>);
	button('Пн').focus();
	await userEvent.tab();
	expect(document.activeElement).toBe(button('Вт'));

	await userEvent.keyboard('{ArrowRight}{ArrowRight}');
	expect(document.activeElement).toBe(button('Пн'));

	await userEvent.keyboard('{ArrowLeft}');
	expect(document.activeElement).toBe(button('Ср'));
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard(' ');
	await userEvent.keyboard('{ArrowLeft}{Enter}');
	expect(onValueChange.mock.calls).toEqual([[3], [2]]);
});

test('BG-5: стрелка с Alt остаётся браузеру', async () => {
	await render(<ButtonGroup.Root>{items}</ButtonGroup.Root>);
	button('Вт').focus();

	const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true });

	button('Вт').dispatchEvent(event);
	expect(event.defaultPrevented).toBe(false);
	expect(document.activeElement).toBe(button('Вт'));
});

test('BG-6: onClick на каждый клик, preventDefault отменяет выбор', async () => {
	const onValueChange = vi.fn();
	const onClick = vi.fn();
	const onCancel = vi.fn((event: MouseEvent) => {
		event.preventDefault();
	});

	await render(
		<ButtonGroup.Root onValueChange={onValueChange}>
			<ButtonGroup.Item value='all' onClick={onClick}>Развернуть всё</ButtonGroup.Item>
			<ButtonGroup.Item value='none' onClick={onCancel}>Свернуть всё</ButtonGroup.Item>
		</ButtonGroup.Root>
	);
	await page.getByText('Развернуть всё').click();
	await page.getByText('Развернуть всё').click();
	expect(onClick).toHaveBeenCalledTimes(2);
	expect(onValueChange.mock.calls).toEqual([['all']]);

	await page.getByText('Свернуть всё').click();
	await userEvent.keyboard(' ');
	expect(onCancel).toHaveBeenCalledTimes(2);
	expect(pressed()).toEqual(['Развернуть всё']);
});

test('BG-7: стрелки пропускают недоступные', async () => {
	const screen = await render(
		<ButtonGroup.Root>
			<ButtonGroup.Item value={1}>Пн</ButtonGroup.Item>
			<ButtonGroup.Item value={2} disabled>Вт</ButtonGroup.Item>
			<ButtonGroup.Item value={3}>Ср</ButtonGroup.Item>
		</ButtonGroup.Root>
	);

	button('Пн').focus();
	await userEvent.keyboard('{ArrowRight}');
	expect(document.activeElement).toBe(button('Ср'));

	await screen.rerender(<ButtonGroup.Root disabled>{items}</ButtonGroup.Root>);
	expect(['Пн', 'Вт', 'Ср'].map((name) => button(name).disabled)).toEqual([true, true, true]);
});

test('BG-8: фокус с клавиатуры виден и у выбранной, после клика мышью его нет', async () => {
	await render(<ButtonGroup.Root defaultValue={1}>{items}</ButtonGroup.Root>);

	for (const name of ['Пн', 'Вт', 'Ср']) {
		button(name).style.transition = 'none';
	}

	const ring = (name: string) => getComputedStyle(button(name)).boxShadow;

	await page.getByText('Вт').click();
	expect(ring('Вт')).toContain('rgba(0, 0, 0, 0)');

	await userEvent.keyboard('{ArrowLeft}');
	expect(ring('Пн')).toContain('0.5) 0px 0px 0px 3px');
	// выбранный сосед справа кольцо не закрывает
	expect(Number(getComputedStyle(button('Пн')).zIndex)).toBeGreaterThan(Number(getComputedStyle(button('Вт')).zIndex));

	await userEvent.keyboard('{ArrowRight}');
	expect(ring('Вт')).toContain('0.5) 0px 0px 0px 3px');
	expect(ring('Пн')).toBe('none');
});

test('SC-2: ошибка красит рамку группы', async () => {
	const screen = await render(<ButtonGroup.Root data-testid='group' invalid>{items}</ButtonGroup.Root>);
	const frame = () => getComputedStyle(page.getByTestId('group').element(), '::after');

	expect([frame().borderColor, frame().borderWidth, frame().pointerEvents]).toEqual(['rgb(220, 53, 69)', '1px', 'none']);

	await screen.rerender(<ButtonGroup.Root data-testid='group'>{items}</ButtonGroup.Root>);
	expect(frame().content).toBe('none');
});

test('группа получает имя и ошибку от Field', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Выберите дни' onErrorClear={onErrorClear}>
			<Field.Label>Дни</Field.Label>
			<Field.Control><ButtonGroup.Root multiple>{items}</ButtonGroup.Root></Field.Control>
		</Field.Root>
	);

	const group = page.getByRole('group', { name: 'Дни' });

	await expect.element(group).toBeInTheDocument();
	expect(getComputedStyle(group.element(), '::after').borderColor).toBe('rgb(220, 53, 69)');

	await page.getByText('Вт').click();
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('FD-5: клик по подписи поля ведёт к выбранной кнопке', async () => {
	await render(
		<Field.Root>
			<Field.Label>Вид</Field.Label>
			<Field.Control><ButtonGroup.Root defaultValue={2}>{items}</ButtonGroup.Root></Field.Control>
		</Field.Root>
	);
	await page.getByText('Вид').click();

	expect(document.activeElement).toBe(button('Вт'));
});

test('FD-5: недоступная выбранная кнопка пропускается, следующая выбранная нет', async () => {
	await render(
		<Field.Root>
			<Field.Label>Вид</Field.Label>
			<Field.Control>
				<ButtonGroup.Root multiple defaultValue={[2, 3]}>
					<ButtonGroup.Item value={1}>Пн</ButtonGroup.Item>
					<ButtonGroup.Item value={2} disabled>Вт</ButtonGroup.Item>
					<ButtonGroup.Item value={3}>Ср</ButtonGroup.Item>
				</ButtonGroup.Root>
			</Field.Control>
		</Field.Root>
	);
	await page.getByText('Вид').click();

	expect(document.activeElement).toBe(button('Ср'));
});

test('внутри формы кнопки её не отправляют', async () => {
	const onSubmit = vi.fn((event: SubmitEvent) => {
		event.preventDefault();
	});

	await render(<form onSubmit={onSubmit}><ButtonGroup.Root>{items}</ButtonGroup.Root></form>);
	await page.getByText('Вт').click();

	expect(pressed()).toEqual(['Вт']);
	expect(onSubmit).not.toHaveBeenCalled();
});

test('кнопка принимает иконку, без текста она квадратная', async () => {
	await render(
		<ButtonGroup.Root>
			<ButtonGroup.Item value='save' icon={saveIcon} aria-label='Сохранить'/>
			<ButtonGroup.Item value='text'>Текст</ButtonGroup.Item>
		</ButtonGroup.Root>
	);

	const { width, height } = button('Сохранить').getBoundingClientRect();

	expect([width, height]).toEqual([30, 30]);
});
