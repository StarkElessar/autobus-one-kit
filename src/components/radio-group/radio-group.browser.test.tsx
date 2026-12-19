import '#styles/tokens.css';

import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { NumericInput } from '#components/numeric-input';
import { applyTheme } from '#storybook/themes';

import { RadioGroup, type RadioGroupRootProps } from './index';

const radio = (name: string) => page.getByRole('radio', { name, exact: true }).element() as HTMLInputElement;
const checked = () => page.getByRole('radio').elements()
	.filter((element) => (element as HTMLInputElement).checked)
	.map((element) => element.parentElement?.textContent);

/** Три варианта: «Первый», «Второй», «Третий» со значениями `a`, `b`, `c`. */
function Group({ children, ...props }: RadioGroupRootProps<string>) {
	return (
		<RadioGroup.Root {...props}>
			<RadioGroup.Item value='a'>Первый</RadioGroup.Item>
			<RadioGroup.Item value='b'>Второй</RadioGroup.Item>
			<RadioGroup.Item value='c'>Третий</RadioGroup.Item>
			{children}
		</RadioGroup.Root>
	);
}

beforeEach(async () => {
	applyTheme('classic');
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('RG-1: повторный клик выбор не снимает, null снимает', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Group value='a' onValueChange={onValueChange}/>);

	await page.getByText('Первый').click();
	expect(checked()).toEqual(['Первый']);
	expect(onValueChange).not.toHaveBeenCalled();

	await page.getByText('Третий').click();
	expect(onValueChange.mock.calls).toEqual([['c']]);

	await screen.rerender(<Group value={null} onValueChange={onValueChange}/>);
	expect(checked()).toEqual([]);
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('RG-1: страница не приняла значение, выбор остаётся прежним', async () => {
	await render(<Group value='a'/>);
	await page.getByText('Второй').click();

	expect(checked()).toEqual(['Первый']);
});

test('RG-2: стрелки выбирают соседний доступный, Tab один раз', async () => {
	const onValueChange = vi.fn();

	await render(
		<>
			<RadioGroup.Root defaultValue='a' onValueChange={onValueChange}>
				<RadioGroup.Item value='a'>Первый</RadioGroup.Item>
				<RadioGroup.Item value='b' disabled>Второй</RadioGroup.Item>
				<RadioGroup.Item value='c'>Третий</RadioGroup.Item>
			</RadioGroup.Root>
			<button type='button'>Дальше</button>
		</>
	);
	radio('Первый').focus();
	await userEvent.keyboard('{ArrowDown}');
	expect(checked()).toEqual(['Третий']);
	expect(document.activeElement).toBe(radio('Третий'));
	expect(onValueChange.mock.calls).toEqual([['c']]);

	await userEvent.tab();
	expect(document.activeElement).toBe(page.getByRole('button').element());
});

test('RG-2: стрелки в соседнем числовом поле вариант не меняют', async () => {
	const onValueChange = vi.fn();

	await render(
		<RadioGroup.Root defaultValue='workdays' onValueChange={onValueChange}>
			<RadioGroup.Item value='interval'>Каждый</RadioGroup.Item>
			<NumericInput data-testid='days' defaultValue={2}/>
			<RadioGroup.Item value='workdays'>Каждый будний день</RadioGroup.Item>
		</RadioGroup.Root>
	);

	const days = page.getByTestId('days').element() as HTMLInputElement;

	days.focus();
	await userEvent.keyboard('{ArrowUp}');
	expect(days.value).toBe('3');
	expect(checked()).toEqual(['Каждый будний день']);

	await userEvent.keyboard('{Enter}');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RG-3: недоступны группа и отдельный вариант', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Group disabled onValueChange={onValueChange}/>);

	expect(['Первый', 'Второй', 'Третий'].map((name) => radio(name).disabled)).toEqual([true, true, true]);

	await screen.rerender(
		<Group onValueChange={onValueChange}>
			<RadioGroup.Item value='d' disabled>Четвёртый</RadioGroup.Item>
		</Group>
	);
	expect(['Первый', 'Четвёртый'].map((name) => radio(name).disabled)).toEqual([false, true]);

	(page.getByText('Четвёртый').element() as HTMLElement).click();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RG-4: две группы не мешают друг другу', async () => {
	await render(
		<form>
			<Group defaultValue='a'/>
			<RadioGroup.Root defaultValue='a'>
				<RadioGroup.Item value='a'>Да</RadioGroup.Item>
				<RadioGroup.Item value='b'>Нет</RadioGroup.Item>
			</RadioGroup.Root>
		</form>
	);
	await page.getByText('Нет').click();

	expect(checked()).toEqual(['Первый', 'Нет']);
});

test('RG-5: варианты столбцом, className на группе', async () => {
	await render(<Group className='mine'/>);

	const group = page.getByRole('radiogroup').element();
	const [first, second, third] = ['Первый', 'Второй', 'Третий'].map((name) => radio(name).getBoundingClientRect());

	expect(group.classList.contains('mine')).toBe(true);
	expect([second?.left, third?.left]).toEqual([first?.left, first?.left]);
	expect([second?.top, third?.top]).toEqual([(first?.top ?? 0) + 21, (first?.top ?? 0) + 42]);
});

test('числовое значение возвращается числом', async () => {
	const onValueChange = vi.fn();

	await render(
		<RadioGroup.Root<number> defaultValue={0} onValueChange={onValueChange}>
			<RadioGroup.Item value={0}>Ноль</RadioGroup.Item>
			<RadioGroup.Item value={2}>Два</RadioGroup.Item>
		</RadioGroup.Root>
	);
	expect(checked()).toEqual(['Ноль']);

	await page.getByText('Два').click();
	expect(onValueChange.mock.calls).toEqual([[2]]);
});

test('группа получает имя и ошибку от Field, варианты сохраняют свои имена', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Выберите вариант' onErrorClear={onErrorClear}>
			<Field.Label>Повтор</Field.Label>
			<Field.Control><Group/></Field.Control>
		</Field.Root>
	);
	await expect.element(page.getByRole('radiogroup', { name: 'Повтор' })).toBeInTheDocument();

	radio('Второй').style.transition = 'none';
	expect(getComputedStyle(radio('Второй')).borderColor).toBe('rgb(220, 53, 69)');

	await page.getByText('Второй').click();
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('SC-2: invalid группы красит рамку каждого круга', async () => {
	await render(<Group invalid/>);

	const colors = ['Первый', 'Второй', 'Третий'].map((name) => getComputedStyle(radio(name)).borderColor);

	expect(colors).toEqual(Array(3).fill('rgb(220, 53, 69)'));
});

test('FD-5: клик по подписи поля ведёт к выбранному варианту, а без выбора к первому', async () => {
	const field = (value: string | null) => (
		<Field.Root>
			<Field.Label>Повтор</Field.Label>
			<Field.Control><Group value={value}/></Field.Control>
		</Field.Root>
	);
	const screen = await render(field('c'));

	await page.getByText('Повтор').click();
	expect(document.activeElement).toBe(radio('Третий'));

	radio('Третий').blur();
	await screen.rerender(field(null));
	await page.getByText('Повтор').click();
	expect(document.activeElement).toBe(radio('Первый'));
	expect(checked()).toEqual([]);
});

test('FD-5: выбор в соседней группе фокус не перетягивает', async () => {
	await render(
		<Field.Root>
			<Field.Label>Повтор</Field.Label>
			<Field.Control>
				<Group/>
				<RadioGroup.Root defaultValue='b'>
					<RadioGroup.Item value='a'>Да</RadioGroup.Item>
					<RadioGroup.Item value='b'>Нет</RadioGroup.Item>
				</RadioGroup.Root>
			</Field.Control>
		</Field.Root>
	);
	await page.getByText('Повтор').click();

	expect(document.activeElement).toBe(radio('Первый'));
});

test('вариант вне группы сообщает об ошибке', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);

	await expect(render(<RadioGroup.Item value='a'>Первый</RadioGroup.Item>)).rejects.toThrow('RadioGroup.Root');
});
