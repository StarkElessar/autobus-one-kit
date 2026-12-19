import '#styles/tokens.css';

import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';

import { NumericInput } from './index';

const input = () => page.getByTestId('input').element() as HTMLInputElement;

/** Текст поля с обычными пробелами: между тысячами стоит неразрывный. */
const shown = () => input().value.replaceAll('\u00a0', ' ');

const putCaret = (from: number, to = from) => {
	input().focus();
	input().setSelectionRange(from, to);
};

const selectAll = () => {
	input().focus();
	input().select();
};

const copy = async (text: string) => {
	const source = document.createElement('textarea');

	source.value = text;
	document.body.append(source);
	source.select();
	await userEvent.copy();
	source.remove();
};

/** Уводит фокус из поля, поэтому недописанное число до вставки зафиксируется. */
const paste = async (text: string) => {
	const { activeElement } = document;

	await copy(text);
	(activeElement as HTMLElement).focus();
	await userEvent.paste();
};

/** Слово в наборе: так текст приходит от экранной клавиатуры и IME, браузер меняет его сам. */
const compose = (text: string) =>
	cdp().send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
const finishComposition = (text: string) => cdp().send('Input.insertText', { text });

test('NI-1: пробелы во время набора, нули после ухода', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}1234,5');
	expect(input().value).toBe('1\u00a0234,5');

	await userEvent.tab();
	expect(input().value).toBe('1\u00a0234,50');
	expect(onValueChange.mock.calls).toEqual([[1234.5]]);
});

test('NI-1: в середине числа пробелы переезжают, а курсор остаётся у набранной цифры', async () => {
	await render(<NumericInput data-testid='input' defaultValue={1234567}/>);
	putCaret(1);
	await userEvent.keyboard('9');
	expect(shown()).toBe('19 234 567');
	expect(input().selectionStart).toBe(2);

	await userEvent.keyboard('{Backspace}{Backspace}');
	expect(shown()).toBe('234 567');
	expect(input().selectionStart).toBe(0);
});

test('NI-1: без grouping пробелов нет', async () => {
	await render(<NumericInput data-testid='input' grouping={false} defaultValue={2026}/>);
	expect(shown()).toBe('2026');

	await userEvent.keyboard('{Tab}{End}5');
	expect(shown()).toBe('20265');
});

test('NI-2: Tab выделяет всё число', async () => {
	await render(<NumericInput data-testid='input' defaultValue={1234}/>);
	await userEvent.tab();

	expect([input().selectionStart, input().selectionEnd]).toEqual([0, 5]);
});

test('NI-2: клик ставит курсор туда, куда нажали', async () => {
	await render(<NumericInput data-testid='input' defaultValue={123456}/>);
	await userEvent.click(page.getByTestId('input'), { position: { x: 1, y: 10 } });

	expect([input().selectionStart, input().selectionEnd]).toEqual([0, 0]);
});

test('NI-3: лишние знаки видны, уход без правки событий не даёт', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' defaultValue={12.7} onValueChange={onValueChange}/>);
	expect(shown()).toBe('12,7');

	await userEvent.tab();
	await userEvent.tab();
	expect(shown()).toBe('12,7');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('NI-3: исправленное округляется при уходе', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' defaultValue={12.7} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}{End}{Backspace}8');
	expect(shown()).toBe('12,8');

	await userEvent.tab();
	expect(shown()).toBe('13');
	expect(onValueChange.mock.calls).toEqual([[13]]);
});

test('NI-3: число исправили и вернули обратно, события нет', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' defaultValue={12.7} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}{End}{Backspace}7');
	await userEvent.tab();

	expect(shown()).toBe('12,7');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('NI-4: буквы и второй разделитель не вводятся', async () => {
	await render(<NumericInput data-testid='input' decimals={2}/>);
	await userEvent.keyboard('{Tab}1a2б ,3,4');

	expect(shown()).toBe('12,34');
});

test('NI-4: минус только в начале', async () => {
	await render(<NumericInput data-testid='input'/>);
	await userEvent.keyboard('{Tab}-1-2');
	expect(input().value).toBe('-12');

	await userEvent.keyboard('{Home}-');
	expect(input().value).toBe('-12');
});

test('NI-4: цифра, набранная перед минусом, встаёт после него', async () => {
	await render(<NumericInput data-testid='input' defaultValue={-1234}/>);
	await userEvent.keyboard('{Tab}{Home}8');
	expect(shown()).toBe('-81 234');
	expect(input().selectionStart).toBe(2);

	selectAll();
	await userEvent.keyboard('7');
	expect(shown()).toBe('7');
});

test('NI-4: минуса нет, если min не меньше нуля', async () => {
	await render(<NumericInput data-testid='input' min={0}/>);
	await userEvent.keyboard('{Tab}-5');

	expect(shown()).toBe('5');
});

test('NI-4: отрицательное число от страницы при min 0 правка не ломает', async () => {
	await render(<NumericInput data-testid='input' min={0} defaultValue={-1234}/>);
	await userEvent.keyboard('{Tab}{End}5');

	expect(shown()).toBe('-12 345');
});

test('NI-4: разделителя нет, если decimals 0', async () => {
	await render(<NumericInput data-testid='input'/>);
	await userEvent.keyboard('{Tab}12,');

	expect(shown()).toBe('12');
});

test('NI-4: третий знак после запятой не вводится', async () => {
	await render(<NumericInput data-testid='input' decimals={2}/>);
	await userEvent.keyboard('{Tab}1,239');

	expect(shown()).toBe('1,23');
});

test('NI-4: цифра внутри дроби сдвигает её конец', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={1234.5}/>);
	putCaret(6);
	await userEvent.keyboard('7');

	expect(shown()).toBe('1 234,75');
});

test('NI-4: у слова с экранной клавиатуры остаются только цифры', async () => {
	await render(<NumericInput data-testid='input' defaultValue={12}/>);
	await userEvent.keyboard('{Tab}{End}');
	await compose('x3');
	await finishComposition('x3');

	expect(shown()).toBe('123');
});

test('NI-5: точка становится запятой', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}12.5');
	expect(shown()).toBe('12,5');

	await userEvent.tab();
	expect(onValueChange.mock.calls).toEqual([[12.5]]);
});

test.each([
	'1 234,56',
	'1234.56',
	'1,234.56',
	'1234,56 руб',
	'1 234,56\t7 890,12',
	'1 234,56\n7 890,12\n'
])('NI-6: вставка %j', async (text) => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	selectAll();
	await paste(text);
	expect(shown()).toBe('1 234,56');
	expect(input().selectionStart).toBe(8);

	await userEvent.tab();
	expect(onValueChange.mock.calls).toEqual([[1234.56]]);
});

test('NI-6: вставка поверх всего числа его заменяет', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={-99.5}/>);
	selectAll();
	await paste('1.234.567');

	expect(shown()).toBe('1 234 567');
});

test.each(['цена', '-', '1,23457E+11', '1234567890123456'])('NI-6: вставка %j ничего не меняет', async (text) => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' defaultValue={1234} onValueChange={onValueChange}/>);
	selectAll();
	await paste(text);
	expect(shown()).toBe('1 234');

	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('NI-6: отрицательное число не вставляется, если минус запрещён', async () => {
	await render(<NumericInput data-testid='input' min={0} defaultValue={7}/>);
	selectAll();
	await paste('-500');

	expect(shown()).toBe('7');
});

test('NI-6: вставка в середину добавляет только цифры', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={1234}/>);
	putCaret(3);
	await paste('5,6 руб');
	expect(shown()).toBe('125 634,00');
	expect(input().selectionStart).toBe(5);

	await paste('цена');
	expect(shown()).toBe('125 634,00');
});

test('NI-6: вставка в конец дробную часть не добавляет', async () => {
	await render(<NumericInput data-testid='input' decimals={2}/>);
	await copy('1.5');
	input().focus();
	await userEvent.keyboard('12');
	await userEvent.paste();

	expect(shown()).toBe('1 215');
});

test('NI-6: вставку отменяет Ctrl+Z', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={7}/>);
	selectAll();
	await paste('1,23456');
	expect(shown()).toBe('1,23456');

	await userEvent.keyboard('{Control>}z{/Control}');
	expect(shown()).toBe('7,00');

	await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
	expect(shown()).toBe('1,23456');
});

test('NI-6: после вставки лишних знаков набрать ещё один нельзя', async () => {
	await render(<NumericInput data-testid='input' decimals={2}/>);
	selectAll();
	await paste('1,005');
	await userEvent.keyboard('7');
	expect(shown()).toBe('1,005');

	await userEvent.keyboard('{Backspace}{Backspace}789');
	expect(shown()).toBe('1,07');
});

test('NI-7: шестнадцатая цифра не вводится', async () => {
	await render(<NumericInput data-testid='input' decimals={2}/>);
	await userEvent.keyboard('{Tab}1234567890123456');
	expect(shown()).toBe('123 456 789 012 345');

	await userEvent.keyboard(',7{Home}9');
	expect(shown()).toBe('123 456 789 012 345,');
});

test('NI-7: выделенную цифру заменить можно', async () => {
	await render(<NumericInput data-testid='input' defaultValue={123456789012345}/>);
	putCaret(0, 1);
	await userEvent.keyboard('9');

	expect(shown()).toBe('923 456 789 012 345');
});

test('NI-7: нули в начале дроби не считаются', async () => {
	await render(<NumericInput data-testid='input' decimals={16}/>);
	await userEvent.keyboard('{Tab}0,0123456789012345');

	expect(shown()).toBe('0,0123456789012345');
});

test('NI-7: лишняя цифра с экранной клавиатуры не входит', async () => {
	await render(<NumericInput data-testid='input' defaultValue={12345678901234}/>);
	putCaret(1);
	await compose('789');
	await finishComposition('789');

	expect(shown()).toBe('172 345 678 901 234');
});

test('NI-7: из длинного числа от страницы стирается по одной цифре', async () => {
	await render(<NumericInput data-testid='input' defaultValue={0.12345678901234566}/>);
	expect(shown()).toBe('0,12345678901234566');

	await userEvent.keyboard('{Tab}{End}{Backspace}');
	expect(shown()).toBe('0,1234567890123456');
});

test('NI-7: отмена возвращает длинное число от страницы целиком', async () => {
	await render(<NumericInput data-testid='input' defaultValue={0.12345678901234566}/>);
	selectAll();
	await userEvent.keyboard('56');
	expect(shown()).toBe('56');

	await userEvent.keyboard('{Control>}zz{/Control}');
	expect(shown()).toBe('0,12345678901234566');
});

test.each([null, 0.12345678901234566])('NI-7: у дроби, вставленной поверх %j, лишние цифры отбрасываются', async (value) => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={value}/>);
	selectAll();
	await paste('0,12345678901234567');

	expect(shown()).toBe('0,123456789012345');
});

test.each([
	['1,005', 2, 1.01],
	['-1,005', 2, -1.01],
	['12,7', 0, 13]
])('NI-9: вставка %s с decimals %d округляется до %d', async (text, decimals, expected) => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={decimals} onValueChange={onValueChange}/>);
	selectAll();
	await paste(text);
	expect(shown()).toBe(text);

	await userEvent.tab();
	expect(onValueChange.mock.calls).toEqual([[expected]]);
});

test('NI-10: граница только при фиксации', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' min={10} max={100} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}5');
	expect(shown()).toBe('5');

	await userEvent.tab();
	expect(shown()).toBe('10');

	putCaret(0, 2);
	await userEvent.keyboard('150');
	expect(shown()).toBe('150');

	await userEvent.tab();
	expect(shown()).toBe('100');
	expect(onValueChange.mock.calls).toEqual([[10], [100]]);
});

test('клавиатура телефона: цифры, а где нужен минус, обычная', async () => {
	const { rerender } = await render(<NumericInput data-testid='input' min={0}/>);
	expect(input().inputMode).toBe('numeric');

	await rerender(<NumericInput data-testid='input' min={0} decimals={2}/>);
	expect(input().inputMode).toBe('decimal');

	await rerender(<NumericInput data-testid='input' decimals={2}/>);
	expect(input().inputMode).toBe('');
});

test('уход с поля лишних событий ввода не даёт', async () => {
	const onInput = vi.fn();

	await render(<NumericInput data-testid='input' onInput={onInput}/>);
	await userEvent.keyboard('{Tab}007');
	await userEvent.tab();

	expect(shown()).toBe('7');
	expect(onInput).toHaveBeenCalledTimes(3);
});

test('NI-8: одно событие на Enter и уход', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard('150');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	expect(shown()).toBe('150,00');
	expect(onValueChange.mock.calls).toEqual([[150]]);

	await userEvent.tab();
	expect(onValueChange).toHaveBeenCalledTimes(1);
});

function PriceForm({ onSend }: { onSend: (price: number | null) => void }) {
	const [price, setPrice] = useState<number | null>(7);

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSend(price);
			}}
		>
			<NumericInput data-testid='input' value={price} onValueChange={setPrice}/>
			<button type='submit'>Сохранить</button>
		</form>
	);
}

test('NI-8: отправка по Enter видит новое число', async () => {
	const onSend = vi.fn();

	await render(<PriceForm onSend={onSend}/>);
	selectAll();
	await userEvent.keyboard('150{Enter}');

	expect(onSend.mock.calls).toEqual([[150]]);
});

test('NI-8: клик по кнопке видит новое число', async () => {
	const onSend = vi.fn();

	await render(<PriceForm onSend={onSend}/>);
	selectAll();
	await userEvent.keyboard('150');
	await userEvent.click(page.getByRole('button'));

	expect(onSend.mock.calls).toEqual([[150]]);
});

test('NI-8: Enter, который заканчивает слово с экранной клавиатуры, число не фиксирует', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard('1');
	input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }));

	expect(onValueChange).not.toHaveBeenCalled();
});

test('NI-8: страница не приняла число, в поле возвращается прежнее', async () => {
	await render(<NumericInput data-testid='input' value={7}/>);
	selectAll();
	await userEvent.keyboard('150{Enter}');

	expect(shown()).toBe('7');
});

test('NI-8: свои обработчики страницы срабатывают после фиксации', async () => {
	const calls: string[] = [];

	await render(
		<NumericInput
			data-testid='input'
			onValueChange={(value) => calls.push(`число ${String(value)}`)}
			onKeyDown={(event) => calls.push(event.key)}
			onBlur={() => calls.push('уход')}
		/>
	);
	input().focus();
	await userEvent.keyboard('5{Enter}6');
	await userEvent.tab();

	expect(calls).toEqual(['5', 'число 5', 'Enter', '6', 'Tab', 'число 56', 'уход']);
});

test.each(['{Backspace}', '-'])('NI-11: %s вместо числа даёт null, даже если задан min', async (keys) => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' min={-10} defaultValue={5} onValueChange={onValueChange}/>);
	selectAll();
	await userEvent.keyboard(keys);
	await userEvent.tab();

	expect(shown()).toBe('');
	expect(onValueChange.mock.calls).toEqual([[null]]);
});

test('NI-11: в пустом поле минус события не даёт', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard('-{Enter}');

	expect(shown()).toBe('');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('NI-11: запятая в пустом поле даёт «0,»', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard(',');
	expect(shown()).toBe('0,');

	await userEvent.keyboard('5{Enter}');
	expect(onValueChange.mock.calls).toEqual([[0.5]]);
});

test('NI-14: новое значение от страницы заменяет набранное, прежнее нет', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(<NumericInput data-testid='input' value={7} onValueChange={onValueChange}/>);

	selectAll();
	await userEvent.keyboard('15');
	await rerender(<NumericInput data-testid='input' value={7} className='again' onValueChange={onValueChange}/>);
	expect(shown()).toBe('15');

	await rerender(<NumericInput data-testid='input' value={1234} onValueChange={onValueChange}/>);
	expect(shown()).toBe('1 234');

	// набранное забыто насовсем, а не до возврата прежнего значения
	await rerender(<NumericInput data-testid='input' value={7} onValueChange={onValueChange}/>);
	expect(shown()).toBe('7');

	await userEvent.tab();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('FD-2: ошибка поля снимается при фиксации, а не при наборе', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Мало' onErrorClear={onErrorClear}>
			<Field.Label>Цена</Field.Label>
			<Field.Control><NumericInput data-testid='input' defaultValue={5}/></Field.Control>
		</Field.Root>
	);
	selectAll();
	await userEvent.keyboard('150');
	expect(onErrorClear).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	expect(onErrorClear).toHaveBeenCalledTimes(1);
});

test('NI-12: стрелки меняют на step, наружу при уходе', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={1} step={0.1} defaultValue={0.2} onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard('{ArrowUp}');
	expect(shown()).toBe('0,3');

	await userEvent.keyboard('{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}');
	expect(shown()).toBe('0,1');
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.tab();
	expect(onValueChange.mock.calls).toEqual([[0.1]]);
});

test('NI-12: счёт идёт от набранного, из пустого поля от нуля', async () => {
	await render(<NumericInput data-testid='input'/>);
	input().focus();
	await userEvent.keyboard('{ArrowDown}');
	expect(input().value).toBe('-1');

	selectAll();
	await userEvent.keyboard('999{ArrowUp}');
	expect(shown()).toBe('1 000');
});

test('NI-12: стрелки за границы не выходят', async () => {
	await render(<NumericInput data-testid='input' min={0} max={10} step={4} defaultValue={5}/>);
	input().focus();
	await userEvent.keyboard('{ArrowUp}{ArrowUp}');
	expect(shown()).toBe('10');

	await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
	expect(shown()).toBe('0');
});

test('NI-12: поле только для чтения стрелки не меняют, с Shift они выделяют текст', async () => {
	const { rerender } = await render(<NumericInput data-testid='input' defaultValue={5} readOnly/>);

	input().focus();
	await userEvent.keyboard('{ArrowUp}');
	expect(shown()).toBe('5');

	await rerender(<NumericInput data-testid='input' defaultValue={5}/>);
	putCaret(1);
	await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
	expect(shown()).toBe('5');
	expect([input().selectionStart, input().selectionEnd]).toEqual([0, 1]);
});

test('NI-12: стрелка не даёт числу стать длиннее 15 цифр', async () => {
	await render(<NumericInput data-testid='input' defaultValue={999999999999999}/>);
	input().focus();
	await userEvent.keyboard('{ArrowUp}');

	expect(shown()).toBe('999 999 999 999 999');
});

test('NI-12: стрелка, которой выбирают слово в IME, число не меняет', async () => {
	await render(<NumericInput data-testid='input' defaultValue={5}/>);
	input().focus();
	input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, isComposing: true }));

	expect(shown()).toBe('5');
});

test('NI-12: после стрелки отмена возвращает набранное', async () => {
	await render(<NumericInput data-testid='input'/>);
	input().focus();
	await userEvent.keyboard('12{ArrowUp}');
	expect(shown()).toBe('13');

	await userEvent.keyboard('{Control>}z{/Control}');
	expect(shown()).toBe('12');
});

test('NI-13: колесо не меняет число, кнопок нет', async () => {
	await render(<NumericInput data-testid='input' defaultValue={5}/>);
	input().focus();
	await userEvent.wheel(page.getByTestId('input'), { direction: 'up' });

	expect(shown()).toBe('5');
	expect(page.getByRole('button').elements()).toEqual([]);
});

test('NI-15: suffix виден при наборе, стереть его нельзя', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' suffix=' %' onValueChange={onValueChange}/>);
	expect(shown()).toBe('');

	input().focus();
	await userEvent.keyboard('15');
	expect(shown()).toBe('15 %');
	expect(input().selectionStart).toBe(2);

	await userEvent.keyboard('{End}{Backspace}');
	expect(shown()).toBe('1 %');

	await userEvent.keyboard('{Delete}{End}7');
	expect(shown()).toBe('17 %');

	await userEvent.keyboard('{Enter}');
	expect(shown()).toBe('17 %');
	expect(onValueChange.mock.calls).toEqual([[17]]);

	await userEvent.keyboard('{End}{Backspace}{Backspace}');
	expect(shown()).toBe('');
});

test('NI-15: цифры и точки в suffix к числу не относятся', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} suffix=' руб. за 100 км' onValueChange={onValueChange}/>);
	input().focus();
	await userEvent.keyboard('1234.5');
	expect(shown()).toBe('1 234,5 руб. за 100 км');

	await userEvent.tab();
	expect(shown()).toBe('1 234,50 руб. за 100 км');
	expect(onValueChange.mock.calls).toEqual([[1234.5]]);
});

test('NI-15: вставка поверх всего текста вместе с suffix', async () => {
	await render(<NumericInput data-testid='input' decimals={2} suffix=' %' defaultValue={5}/>);
	selectAll();
	await paste('1,234.56 %');

	expect(shown()).toBe('1 234,56 %');
});

test('NI-15: слово с экранной клавиатуры после suffix', async () => {
	await render(<NumericInput data-testid='input' suffix=' %' defaultValue={5}/>);
	putCaret(3);
	await compose('7');
	await finishComposition('7');

	expect(shown()).toBe('57 %');
});

test('NI-15: цифры из suffix в предел 15 цифр не входят', async () => {
	await render(<NumericInput data-testid='input' suffix=' за 100 км' defaultValue={12345678901234}/>);
	putCaret(1);
	await compose('789');
	await finishComposition('789');

	expect(shown()).toBe('172 345 678 901 234 за 100 км');
});

const english = { group: ',', decimal: '.' };

test('NI-5: знаки приложения из KitProvider', async () => {
	const onValueChange = vi.fn();

	await render(
		<KitProvider numberFormat={english}>
			<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>
		</KitProvider>
	);
	input().focus();
	await userEvent.keyboard('1234,5');
	expect(input().value).toBe('1,234.5');

	await userEvent.keyboard('{Enter}');
	expect(input().value).toBe('1,234.50');
	expect(onValueChange.mock.calls).toEqual([[1234.5]]);
});

test('NI-5: numberFormat поля важнее общего', async () => {
	await render(
		<KitProvider numberFormat={english}>
			<NumericInput data-testid='input' defaultValue={1234.5} numberFormat={{ group: '.', decimal: ',' }}/>
		</KitProvider>
	);

	expect(input().value).toBe('1.234,5');
});

test('NI-5: формат, созданный в разметке, отмену не сбивает', async () => {
	const { rerender } = await render(<NumericInput data-testid='input' numberFormat={{ ...english }}/>);

	input().focus();
	await userEvent.keyboard('12');
	await rerender(<NumericInput data-testid='input' numberFormat={{ ...english }}/>);
	await userEvent.keyboard('{Control>}z{/Control}');

	expect(input().value).toBe('1');
});

test('NI-5: смена знаков во время набора число не меняет', async () => {
	const onValueChange = vi.fn();
	const field = (numberFormat?: typeof english) => (
		<NumericInput data-testid='input' decimals={2} numberFormat={numberFormat} onValueChange={onValueChange}/>
	);
	const { rerender } = await render(field());

	input().focus();
	await userEvent.keyboard('1234,5');
	await rerender(field(english));
	expect(input().value).toBe('1,234.50');

	await userEvent.keyboard('{Enter}');
	expect(onValueChange.mock.calls).toEqual([[1234.5]]);
});

test('NI-15: смена suffix во время набора число не меняет', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(<NumericInput data-testid='input' suffix=' %' onValueChange={onValueChange}/>);

	input().focus();
	await userEvent.keyboard('15');
	await rerender(<NumericInput data-testid='input' suffix=' руб.' onValueChange={onValueChange}/>);
	expect(shown()).toBe('15 руб.');

	await userEvent.keyboard('{Enter}');
	expect(onValueChange.mock.calls).toEqual([[15]]);
});

test('NI-15: вырезать один suffix нельзя, цифры остаются', async () => {
	await render(<NumericInput data-testid='input' suffix=' %' defaultValue={15}/>);
	putCaret(2, 4);
	await userEvent.cut();
	expect(shown()).toBe('15 %');

	putCaret(2, 4);
	await userEvent.keyboard('{Backspace}');
	expect(shown()).toBe('15 %');
});

/** Автозаполнение меняет весь текст само и сообщает об этом обычным событием без `beforeinput`. */
const autofill = (text: string, event = new Event('input', { bubbles: true })) => {
	input().value = text;
	input().dispatchEvent(event);
};

test('NI-6: автозаполнение Firefox читается как вставка', async () => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} onValueChange={onValueChange}/>);
	input().focus();
	autofill('1,005', new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
	await userEvent.keyboard('{Enter}');

	expect(onValueChange.mock.calls).toEqual([[1.01]]);
});

test.each([
	['1,234.56', '1 234,56', 1234.56],
	['1,005', '1,005', 1.01],
	['-500', '', null]
])('NI-6: автозаполнение %s читается как вставка', async (text, expected, number) => {
	const onValueChange = vi.fn();

	await render(<NumericInput data-testid='input' decimals={2} min={0} defaultValue={7} onValueChange={onValueChange}/>);
	input().focus();
	autofill(text);
	await expect.element(page.getByTestId('input')).toHaveValue(expected.replace(' ', '\u00a0'));

	await userEvent.keyboard('{Enter}');
	expect(onValueChange.mock.calls).toEqual([[number]]);
});

test('NI-8: страница уводит фокус в своём обработчике Enter, событие всё равно одно', async () => {
	const onValueChange = vi.fn();

	await render(
		<NumericInput
			data-testid='input'
			defaultValue={7}
			onValueChange={onValueChange}
			onKeyDown={(event) => {
				if (event.key === 'Enter') {
					event.currentTarget.blur();
				}
			}}
		/>
	);
	selectAll();
	await userEvent.keyboard('150{Enter}');

	expect(onValueChange.mock.calls).toEqual([[150]]);
});

test('NI-7: дописанные нули в предел не входят', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={123456789012345}/>);
	putCaret(0, 1);
	await userEvent.keyboard('9');
	expect(shown()).toBe('923 456 789 012 345,00');

	await userEvent.keyboard('{Backspace}8');
	expect(shown()).toBe('823 456 789 012 345,00');

	await userEvent.keyboard('7');
	expect(shown()).toBe('823 456 789 012 345,00');
});

test('NI-7: стёртая запятая не забирает с собой цифры', async () => {
	await render(<NumericInput data-testid='input' decimals={2} defaultValue={123456789012345}/>);
	putCaret(20);
	await userEvent.keyboard('{Backspace}');

	expect(shown()).toBe('12 345 678 901 234 500');
});

test('NI-12: стрелка со знаками приложения читает число верно', async () => {
	await render(<NumericInput data-testid='input' numberFormat={english} defaultValue={1234}/>);
	input().focus();
	await userEvent.keyboard('{ArrowUp}{ArrowUp}');

	expect(input().value).toBe('1,236');
});

test('NI-12: страница уводит фокус в своём обработчике стрелки, шаг не теряется', async () => {
	const onValueChange = vi.fn();

	await render(
		<NumericInput
			data-testid='input'
			defaultValue={7}
			onValueChange={onValueChange}
			onKeyDown={(event) => {
				event.currentTarget.blur();
			}}
		/>
	);
	input().focus();
	await userEvent.keyboard('{ArrowUp}');

	expect(shown()).toBe('8');
	expect(onValueChange.mock.calls).toEqual([[8]]);
});

test('NI-12: стрелка после вставки и смены suffix не теряет лишние знаки', async () => {
	const { rerender } = await render(<NumericInput data-testid='input' decimals={2}/>);

	selectAll();
	await paste('1,005');
	await rerender(<NumericInput data-testid='input' decimals={2} suffix=' руб.'/>);
	await userEvent.keyboard('{ArrowUp}');

	expect(shown()).toBe('2,005 руб.');
});

test('NI-4: минус запретили во время набора, правка отрицательного числа его не теряет', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(<NumericInput data-testid='input' onValueChange={onValueChange}/>);

	input().focus();
	await userEvent.keyboard('-12');
	await rerender(<NumericInput data-testid='input' min={0} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Backspace}');
	expect(shown()).toBe('-1');

	await userEvent.keyboard('{Enter}');
	expect(onValueChange.mock.calls).toEqual([[0]]);
});

test('NI-8: страница уводит фокус в onInput после четвёртой цифры, она не теряется', async () => {
	const onValueChange = vi.fn();

	await render(
		<NumericInput
			data-testid='input'
			grouping={false}
			onValueChange={onValueChange}
			onInput={(event) => {
				if (event.currentTarget.value.length === 4) {
					event.currentTarget.blur();
				}
			}}
		/>
	);
	input().focus();
	await userEvent.keyboard('2026');

	expect(shown()).toBe('2026');
	expect(onValueChange.mock.calls).toEqual([[2026]]);
});
