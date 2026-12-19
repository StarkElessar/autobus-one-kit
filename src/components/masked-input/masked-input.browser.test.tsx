import '#styles/tokens.css';

import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { MaskedInput } from './index';

const input = () => page.getByTestId('input').element() as HTMLInputElement;

const paste = async (text: string) => {
	const source = document.createElement('textarea');
	const { activeElement } = document;

	source.value = text;
	document.body.append(source);
	source.select();
	await userEvent.copy();
	source.remove();
	(activeElement as HTMLElement).focus();
	await userEvent.paste();
};

/** Слово в наборе: так текст приходит от экранной клавиатуры и IME, браузер меняет его сам. */
const compose = (text: string) =>
	cdp().send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
const finishComposition = (text: string) => cdp().send('Input.insertText', { text });

test('MI-1: незаконченное слово наружу не уходит, законченное уходит один раз', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='0000' defaultValue='1234' onValueChange={onValueChange}/>);
	input().focus();
	input().select();
	await compose('n');
	expect(input().value).toBe('n');
	expect(onValueChange).not.toHaveBeenCalled();

	await compose('56');
	await finishComposition('56');
	await expect.poll(() => onValueChange.mock.calls).toEqual([['56']]);
	expect(input().value).toBe('56');
});

test('MI-6: без маски незаконченное слово уходит сразу', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' onValueChange={onValueChange}/>);
	input().focus();
	await compose('b');
	await compose('bu');

	expect(onValueChange.mock.calls).toEqual([['b'], ['bu']]);
});

test('MI-1: лишнее не вводится', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='000000000' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}04a4b');

	expect(input().value).toBe('044');
	expect(onValueChange.mock.calls).toEqual([['0'], ['04'], ['044']]);
});

test('MI-1: длиннее маски не вводится', async () => {
	await render(<MaskedInput data-testid='input' mask='LA&'/>);
	await userEvent.keyboard('{Tab}zz %9');

	expect(input().value).toBe('zz%');
});

test('MI-2: постоянные знаки появляются сами', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='00-000/A' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}12345A');

	expect(input().value).toBe('12-345/A');
	expect(onValueChange).toHaveBeenLastCalledWith('12-345/A');
});

test('MI-2: постоянный знак можно набрать и самому', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A'/>);
	await userEvent.keyboard('{Tab}12-345/A');

	expect(input().value).toBe('12-345/A');
});

test('MI-3: недописанное без пробелов в конце', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='00-000/A' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}123');

	expect(input().value).toBe('12-3');
	expect(onValueChange).toHaveBeenLastCalledWith('12-3');
});

test('MI-3: в маске из нулей недописанное остаётся как есть', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000'/>);
	await userEvent.keyboard('{Tab}0445');

	expect(input().value).toBe('0445');
});

test('MI-4: вставка с пробелами не теряет цифры', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='000000000' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}');
	await paste('044 525 225');

	expect(input().value).toBe('044525225');
	expect(onValueChange).toHaveBeenLastCalledWith('044525225');
});

test('MI-4: во вставке постоянные знаки встают на место', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A'/>);
	await userEvent.keyboard('{Tab}');
	await paste('12 345 a');

	expect(input().value).toBe('12-345/a');
});

test('MI-4: вставка в середину', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000'/>);
	await userEvent.keyboard('{Tab}04');
	await paste(' 45 25 ');

	expect(input().value).toBe('044525');
});

test('MI-5: значение от страницы не обрезается первой правкой', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000' defaultValue='1234567890'/>);
	await userEvent.keyboard('{Tab}{Home}{Shift>}{ArrowRight}{/Shift}9');

	expect(input().value).toBe('9234567890');
});

test('MI-5: смена маски не меняет текст и не вызывает onValueChange', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(<MaskedInput data-testid='input' mask='00-000/A' value='12-345/A' onValueChange={onValueChange}/>);

	await rerender(<MaskedInput data-testid='input' mask='000000000' value='12-345/A' onValueChange={onValueChange}/>);

	expect(input().value).toBe('12-345/A');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('MI-5: после смены маски мусор не вводится', async () => {
	const { rerender } = await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-345/A'/>);

	await rerender(<MaskedInput data-testid='input' mask='000000000' defaultValue='12-345/A'/>);
	await userEvent.keyboard('{Tab}{End}к2к3к');
	await paste('x 45');

	expect(input().value).toBe('12-345/A2');
});

test('MI-5: постоянный знак, которого не хватает, можно вписать', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12345'/>);
	input().focus();
	input().setSelectionRange(2, 2);
	await userEvent.keyboard('к-');

	expect(input().value).toBe('12-345');
});

test('MI-5: мусор с экранной клавиатуры тоже не вводится', async () => {
	await render(<MaskedInput data-testid='input' mask='0000' defaultValue='1-'/>);
	input().focus();
	input().setSelectionRange(2, 2);
	await compose('к2к');
	await finishComposition('к2к3к4');

	expect(input().value).toBe('1-23');
});

test('MI-5: текст снова подошёл, маска действует', async () => {
	await render(<MaskedInput data-testid='input' mask='000000000' defaultValue='1234567890'/>);
	await userEvent.keyboard('{Tab}{End}{Backspace}{Backspace}a');

	expect(input().value).toBe('12345678');
});

test('MI-1: набор с экранной клавиатуры отбирается, когда слово закончено', async () => {
	await render(<MaskedInput data-testid='input' mask='0000'/>);
	input().focus();
	// промежуточный текст маске не подходит, но отключать её не должен
	await compose('x');
	await compose('x7');
	await finishComposition('x7');
	expect(input().value).toBe('7');

	await userEvent.keyboard('a8');
	expect(input().value).toBe('78');
});

test('MI-6: без маски обычное поле', async () => {
	await render(<MaskedInput data-testid='input'/>);
	await userEvent.keyboard('{Tab}а1 -');

	expect(input().value).toBe('а1 -');
});

test('отмена возвращает прошлый текст', async () => {
	const { rerender } = await render(<MaskedInput data-testid='input' mask='0000'/>);

	await userEvent.keyboard('{Tab}12');
	// новый рендер не должен подключать маску заново: иначе отмена забудет прошлое
	await rerender(<MaskedInput data-testid='input' mask='0000' placeholder='код'/>);
	await userEvent.keyboard('3{Control>}z{/Control}');

	expect(input().value).toBe('12');
});

/** Выделяет текст от одного места до другого, без второго ставит курсор. */
const select = (from: number, to = from) => {
	input().focus();
	input().setSelectionRange(from, to);
};

test('MI-7: в середину заполненного поля ничего не входит', async () => {
	const onValueChange = vi.fn();

	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-345/A' onValueChange={onValueChange}/>);
	select(1);
	await userEvent.keyboard('7');
	await paste('78');

	expect(input().value).toBe('12-345/A');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('MI-7: выделенное заменяется', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-345/A'/>);
	select(1, 2);
	await userEvent.keyboard('7');

	expect(input().value).toBe('17-345/A');
});

test('MI-7: выделенное заменяется, даже если остаток не встаёт на место', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-345/A'/>);
	select(3, 6);
	await userEvent.keyboard('6');

	expect(input().value).toBe('12-6');
});

test('MI-7: из вставки поверх выделенного конец текста не страдает', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-345/A'/>);
	select(3, 6);
	await paste('67 89');

	expect(input().value).toBe('12-678/A');
});

test('MI-7: из вставки в середину входит столько, сколько есть мест', async () => {
	await render(<MaskedInput data-testid='input' mask='00000' defaultValue='129'/>);
	select(2);
	await paste(' 3 4 5');

	expect(input().value).toBe('12349');
});

test('MI-7: цифра не вытесняет другую цифру на место буквы', async () => {
	await render(<MaskedInput data-testid='input' mask='00LL' defaultValue='12A'/>);
	select(1);
	await userEvent.keyboard('7');

	expect(input().value).toBe('12A');
});

test('MI-7: слово с экранной клавиатуры конец текста не выталкивает', async () => {
	await render(<MaskedInput data-testid='input' mask='0000' defaultValue='1345'/>);
	select(1);
	await compose('7');
	await finishComposition('7');

	expect(input().value).toBe('1345');
});

test('MI-7: слово с экранной клавиатуры занимает свободные места', async () => {
	await render(<MaskedInput data-testid='input' mask='00-000/A' defaultValue='12-3'/>);
	select(1);
	await compose('x7y8');
	await finishComposition('x7y8');

	expect(input().value).toBe('17-823');
	expect(input().selectionStart).toBe(4);
});

test('MI-7: постоянная цифра среди мест не занимает место введённой', async () => {
	await render(<MaskedInput data-testid='input' mask='0\100' defaultValue='212'/>);
	select(0);
	await compose('3');
	await finishComposition('3');

	expect(input().value).toBe('3122');
});

test('MI-7: введённая цифра, такая же как постоянная, не теряется', async () => {
	await render(<MaskedInput data-testid='input' mask='0\100' defaultValue='2112'/>);
	select(0);
	await compose('3');
	await finishComposition('3');
	expect(input().value).toBe('2112');

	select(0);
	await userEvent.keyboard('3');
	expect(input().value).toBe('2112');
});

test('MI-7: неподходящее слово поверх выделенного только стирает его', async () => {
	await render(<MaskedInput data-testid='input' mask='00\100' defaultValue='23145'/>);
	select(0, 1);
	await compose('x');
	await finishComposition('x');

	expect(input().value).toBe('3415');
});

test('MI-5: маска не включается посреди слова', async () => {
	await render(<MaskedInput data-testid='input' mask='0000' defaultValue='1-34'/>);
	select(1, 2);
	// 1234 маске подходит, но слово ещё не закончено
	await compose('2');
	await compose('25');
	await finishComposition('25');
	expect(input().value).toBe('1234');

	// слово закончено, маска действует полностью
	await userEvent.keyboard('{End}{Backspace}x5');
	expect(input().value).toBe('1235');
});

test('MI-1: страница отклоняет часть слова, лишнее всё равно отбирается', async () => {
	function Page() {
		const [value, setValue] = useState('');

		return (
			<MaskedInput
				data-testid='input'
				mask='0000'
				value={value}
				onValueChange={(next) => {
					if (next !== 'x7') {
						setValue(next);
					}
				}}
			/>
		);
	}

	await render(<Page/>);
	input().focus();
	await compose('x');
	await compose('x7');
	await finishComposition('x7');

	expect(input().value).not.toContain('x');
});

test('MI-4: лишнее в слове с экранной клавиатуры цифры не отнимает', async () => {
	await render(<MaskedInput data-testid='input' mask='0000'/>);
	input().focus();
	await compose('x1x2x3x4');
	await finishComposition('x1x2x3x4');

	expect(input().value).toBe('1234');
});
