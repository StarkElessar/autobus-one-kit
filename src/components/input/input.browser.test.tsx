import '#styles/tokens.css';

import { type ChangeEvent, createRef, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { Input } from './index';

const errorColor = 'rgb(220, 53, 69)';

const input = () => page.getByTestId('input').element() as HTMLInputElement;
/** Рамка поля: ближайший предок, она же получает className. */
const frame = () => input().parentElement as HTMLElement;
const frameStyle = () => getComputedStyle(frame());

/** Текст в поле, курсор отмечен чертой. */
const withCaret = () => {
	const { value, selectionStart } = input();

	return `${value.slice(0, selectionStart ?? 0)}|${value.slice(selectionStart ?? 0)}`;
};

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

beforeEach(() => {
	applyTheme('classic');
});

test('SC-1: высота 30px, ширина по месту', async () => {
	await render(<div style={{ width: 200 }}><Input data-testid='input'/></div>);

	const { width, height } = frame().getBoundingClientRect();

	expect([width, height]).toEqual([200, 30]);
});

test('SC-1: в строке рядом с другими поле сжимается, а не вылезает', async () => {
	await render(
		<div data-testid='row' style={{ display: 'flex', width: 60 }}>
			<Input data-testid='input'/>
			<Input/>
		</div>
	);

	expect(frame().getBoundingClientRect().width).toBe(30);
	expect(page.getByTestId('row').element().scrollWidth).toBe(60);
});

test('SC-2: ошибка красит рамку и под фокусом', async () => {
	await render(<Input data-testid='input' invalid/>);

	expect([frameStyle().borderColor, frameStyle().boxShadow]).toEqual([errorColor, 'none']);

	// иначе цвет прочитается в начале плавного перехода, ещё прежним
	frame().style.transition = 'none';
	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(input());
	expect([frameStyle().borderColor, frameStyle().boxShadow]).toEqual([errorColor, 'none']);
});

test('фокус меняет цвет рамки, кольца нет', async () => {
	await render(<Input data-testid='input'/>);

	expect(frameStyle().borderColor).toBe('rgb(163, 208, 228)');

	await userEvent.keyboard('{Tab}');
	await expect.poll(() => frameStyle().borderColor).toBe('rgb(88, 144, 255)');
	expect([frameStyle().boxShadow, getComputedStyle(input()).outlineStyle]).toEqual(['none', 'none']);
});

test('SC-3: недоступное не получает фокус, только для чтения получает', async () => {
	const onValueChange = vi.fn();

	await render(
		<>
			<Input data-testid='input' disabled value='нет' onValueChange={onValueChange}/>
			<Input data-testid='readonly' readOnly value='можно' onValueChange={onValueChange}/>
		</>
	);

	const readonly = page.getByTestId('readonly').element() as HTMLInputElement;

	await page.getByTestId('input').click({ force: true });
	expect(document.activeElement).not.toBe(input());
	expect(frameStyle().opacity).toBe('0.65');

	await userEvent.keyboard('{Tab}');
	expect(document.activeElement).toBe(readonly);

	await userEvent.keyboard('я');
	readonly.select();
	expect([readonly.value, document.getSelection()?.toString()]).toEqual(['можно', 'можно']);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('SC-3: fieldset делает поле недоступным и на вид', async () => {
	await render(<fieldset disabled><Input data-testid='input'/></fieldset>);

	expect(frameStyle().opacity).toBe('0.65');
});

test('SC-4: подсказка «Введите данные», проп важнее, пустая строка убирает', async () => {
	const screen = await render(<Input data-testid='input'/>);
	const { color, opacity } = getComputedStyle(input(), '::placeholder');

	expect(input().placeholder).toBe('Введите данные');
	expect([color, opacity]).toEqual(['rgba(0, 64, 90, 0.5)', '1']);

	await screen.rerender(<Input data-testid='input' placeholder='Имя'/>);
	expect(input().placeholder).toBe('Имя');

	await screen.rerender(<Input data-testid='input' placeholder=''/>);
	expect(input().placeholder).toBe('');
});

test('SC-5: значение от страницы не вызывает onValueChange', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Input data-testid='input' value='а' onValueChange={onValueChange}/>);

	await screen.rerender(<Input data-testid='input' value='б' onValueChange={onValueChange}/>);
	expect(input().value).toBe('б');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('SC-6: то же значение второй раз не уходит', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' defaultValue='а' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}');
	input().select();
	await userEvent.keyboard('а');

	expect(input().value).toBe('а');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('IN-1: onValueChange на каждое изменение', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}абв');

	expect(onValueChange.mock.calls).toEqual([['а'], ['аб'], ['абв']]);
});

test('IN-2: null показан пустым, очищенное поле отдаёт пустую строку', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Input data-testid='input' value='а' onValueChange={onValueChange}/>);

	await userEvent.keyboard('{Tab}{End}{Backspace}');
	expect(onValueChange.mock.calls).toEqual([['']]);

	await screen.rerender(<Input data-testid='input' value={null} onValueChange={onValueChange}/>);
	expect(input().value).toBe('');

	// null это заданное страницей значение: без её согласия текст не меняется
	await userEvent.keyboard('б');
	expect(onValueChange).toHaveBeenLastCalledWith('б');
	expect(input().value).toBe('');
});

test.each(['text', 'search', 'tel'] as const)('IN-3: пробелы по краям сохраняются, type=%s', async (type) => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' type={type} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab} а {Tab}');

	expect(input().value).toBe(' а ');
	expect(onValueChange).toHaveBeenLastCalledWith(' а ');
});

test('IN-4: неподходящие символы не вводятся', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' allow={/\d/} onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}1a2');

	expect(input().value).toBe('12');
	expect(onValueChange.mock.calls).toEqual([['1'], ['12']]);
});

test('IN-4: из вставки лишнее выброшено, длина считается после', async () => {
	await render(<Input data-testid='input' allow={/\d/} maxLength={6}/>);
	input().focus();
	await paste('12-34-56');
	expect(withCaret()).toBe('123456|');

	// место освобождает выделенный текст, лишнее в него не помещается
	input().setSelectionRange(1, 3);
	await paste('а7-8-9');
	expect(withCaret()).toBe('178|456');
});

test('IN-4: вставка без подходящих символов не стирает выделенное', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' allow={/\d/} defaultValue='1234' onValueChange={onValueChange}/>);
	input().focus();
	input().setSelectionRange(1, 3);
	await paste('абв');

	expect(input().value).toBe('1234');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('IN-4: курсор не прыгает при правке в середине', async () => {
	await render(<Input data-testid='input' allow={/\d/} defaultValue='1234'/>);
	input().focus();
	input().setSelectionRange(2, 2);
	await userEvent.keyboard('x9');

	expect(withCaret()).toBe('129|34');
});

test.each([/\d/g, /\d/y])('IN-4: флаги g и y не влияют, %s', async (allow) => {
	await render(<Input data-testid='input' allow={allow}/>);
	await userEvent.keyboard('{Tab}1234');

	expect(input().value).toBe('1234');
});

test('IN-4: текст, который уже стоит, не чистится и не обрезается', async () => {
	await render(<Input data-testid='input' allow={/\d/} maxLength={6} defaultValue='АБ-12'/>);
	await userEvent.keyboard('{Tab}{End}34');
	expect(input().value).toBe('АБ-123');

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}');
	expect(input().value).toBe('АБ-');
});

test('IN-4: текст, который страница поставила позже, тоже не чистится', async () => {
	const onValueChange = vi.fn();
	const screen = await render(<Input data-testid='input' allow={/\d/} value={null} onValueChange={onValueChange}/>);

	await screen.rerender(<Input data-testid='input' allow={/\d/} value='АБ-12' onValueChange={onValueChange}/>);
	expect(input().value).toBe('АБ-12');

	await userEvent.keyboard('{Tab}{End}3');
	expect(onValueChange.mock.calls).toEqual([['АБ-123']]);
});

/** Слово в наборе: так текст приходит от экранной клавиатуры и IME, браузер меняет его сам. */
const compose = (text: string) =>
	cdp().send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
const finishComposition = (text: string) => cdp().send('Input.insertText', { text });

test('IN-1: незаконченное слово уходит сразу: поиск по нему работает и с allow', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' allow={/[a-z]/} onValueChange={onValueChange}/>);
	(page.getByTestId('input').element() as HTMLElement).focus();
	await compose('b');
	await compose('bu');

	expect(onValueChange.mock.calls).toEqual([['b'], ['bu']]);
});

test('IN-4: набор с экранной клавиатуры отбирается, когда слово закончено', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' allow={/\d/} maxLength={7} defaultValue='АБ12' onValueChange={onValueChange}/>);
	input().focus();
	input().setSelectionRange(3, 3);
	await compose('x');
	await compose('x7');
	expect(withCaret()).toBe('АБ1x7|2');

	await finishComposition('x7я8');
	expect(withCaret()).toBe('АБ178|2');
	expect(onValueChange).toHaveBeenLastCalledWith('АБ1782');
});

test('IN-4: промежуточные буквы IME не мешают составить подходящий символ', async () => {
	await render(<Input data-testid='input' allow={/\p{Script=Han}/u}/>);
	input().focus();
	await compose('n');
	await compose('ni');
	expect(input().value).toBe('ni');

	await finishComposition('你');
	expect(input().value).toBe('你');
});

test('IN-4: лишний символ, такой же как соседний, курсор не сдвигает', async () => {
	await render(<Input data-testid='input' allow={/\d/} defaultValue='А'/>);
	input().focus();
	input().setSelectionRange(0, 0);
	await compose('А');
	await finishComposition('А');

	expect(withCaret()).toBe('|А');
});

test('IN-4: из слова, похожего на соседний текст, выброшено лишнее, а не прежнее', async () => {
	await render(<Input data-testid='input' allow={/\d/} defaultValue='А1'/>);
	input().focus();
	input().setSelectionRange(1, 1);
	await compose('1А');
	await finishComposition('1А');

	expect(withCaret()).toBe('А1|1');
});

test('IN-4: замена эмодзи не оставляет половину символа', async () => {
	await render(<Input data-testid='input' allow={/\p{Emoji}/u} defaultValue='😀'/>);
	input().focus();
	input().select();
	await paste('😁');

	expect(input().value).toBe('😁');
});

test('IN-4: автозаполнение браузера проверяется целиком', async () => {
	const onValueChange = vi.fn();

	await render(<Input data-testid='input' allow={/\d/} defaultValue='А' onValueChange={onValueChange}/>);
	await userEvent.keyboard('{Tab}{End}{Backspace}');
	// браузер меняет текст сам и присылает только событие input
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input(), 'А1-2');
	input().dispatchEvent(new Event('input', { bubbles: true }));

	expect(input().value).toBe('12');
	expect(onValueChange).toHaveBeenLastCalledWith('12');
});

test('IN-4: условие и длину можно сменить на ходу', async () => {
	const screen = await render(<Input data-testid='input' allow={/\d/} maxLength={2}/>);

	await userEvent.keyboard('{Tab}1а23');
	expect(input().value).toBe('12');

	await screen.rerender(<Input data-testid='input' allow={/[а-я]/} maxLength={3}/>);
	await userEvent.keyboard('3вг');
	expect(input().value).toBe('12в');

	await screen.rerender(<Input data-testid='input' allow={/[а-я]/} maxLength={4}/>);
	await userEvent.keyboard('гд');
	expect(input().value).toBe('12вг');

	await screen.rerender(<Input data-testid='input' maxLength={6}/>);
	await userEvent.keyboard('-xy');
	expect(input().value).toBe('12вг-x');
});

test('с allow отмена возвращает прошлый текст, даже неподходящий', async () => {
	await render(<Input data-testid='input' allow={/\d/} defaultValue='АБ-1'/>);
	await userEvent.keyboard('{Tab}{End}2');
	input().select();
	await userEvent.keyboard('{Backspace}5');
	expect(input().value).toBe('5');

	for (const text of ['', 'АБ-12', 'АБ-1']) {
		await userEvent.keyboard('{Control>}z{/Control}');
		expect(input().value).toBe(text);
	}
});

test('SC-3: с allow отмена не меняет поле, которое стало только для чтения', async () => {
	const screen = await render(<Input data-testid='input' allow={/\d/}/>);

	await userEvent.keyboard('{Tab}12');
	await screen.rerender(<Input data-testid='input' allow={/\d/} readOnly/>);
	await userEvent.keyboard('{Control>}z{/Control}');

	expect(input().value).toBe('12');
});

test('с allow в StrictMode символ вводится один раз', async () => {
	const onValueChange = vi.fn();

	await render(<StrictMode><Input data-testid='input' allow={/\d/} onValueChange={onValueChange}/></StrictMode>);
	await userEvent.keyboard('{Tab}1');

	expect(input().value).toBe('1');
	expect(onValueChange).toHaveBeenCalledOnce();
});

test('с allow ref страницы получает input', async () => {
	const ref = createRef<HTMLInputElement>();

	await render(<Input data-testid='input' ref={ref} allow={/\d/}/>);
	expect(ref.current).toBe(input());
});

test('IN-5: кнопки очистки нет', async () => {
	await render(<div style={{ width: 200 }}><Input data-testid='input' type='search' defaultValue='абв'/></div>);

	// щёлкаем подряд по всему правому краю: там её рисует браузер
	for (const x of [170, 175, 180, 185, 190, 195]) {
		await userEvent.click(input(), { position: { x, y: 14 } });
	}

	expect(input().value).toBe('абв');
});

test('тема меняет поле целиком', async () => {
	await render(<Input data-testid='input' defaultValue='а'/>);

	const look = () => {
		const { backgroundColor, borderColor, borderRadius, color, fontFamily, fontSize, height } = frameStyle();

		return [backgroundColor, borderColor, height, borderRadius, color, fontFamily, fontSize];
	};
	const inputLook = () => {
		const { color, fontFamily, fontSize, padding } = getComputedStyle(input());

		return [color, fontFamily, fontSize, padding];
	};

	const classicFont = '"MS Sans Serif", arial, serif';

	expect(look()).toEqual([
		'rgb(255, 255, 255)', 'rgb(163, 208, 228)', '30px', '4px', 'rgb(0, 63, 89)', classicFont, '12px'
	]);
	expect(inputLook()).toEqual(['rgb(0, 63, 89)', classicFont, '12px', '0px 9px']);

	applyTheme('probe');
	await expect.poll(look).toEqual([
		'rgb(255, 250, 240)', 'rgb(192, 132, 252)', '48px', '22px', 'rgb(20, 83, 45)', 'georgia, serif', '18px'
	]);
	expect(inputLook()).toEqual(['rgb(20, 83, 45)', 'georgia, serif', '18px', '0px 18px']);
});

test('defaultValue работает без value', async () => {
	await render(<Input data-testid='input' defaultValue='а'/>);
	await userEvent.keyboard('{Tab}{End}б');

	expect(input().value).toBe('аб');
});

test('onChange, onInput и ref страницы работают', async () => {
	const onChange = vi.fn((event: ChangeEvent<HTMLInputElement>) => event.target.value);
	const onInput = vi.fn();
	const ref = createRef<HTMLInputElement>();

	await render(<Input data-testid='input' ref={ref} onChange={onChange} onInput={onInput}/>);
	expect(ref.current).toBe(input());

	ref.current?.focus();
	await userEvent.keyboard('а');
	expect(onChange).toHaveReturnedWith('а');
	expect(onInput).toHaveBeenCalledOnce();
});

test('className уходит на рамку, ширина страницы важнее, остальное на input', async () => {
	// стили страницы могут подключиться раньше стилей кита
	const pageStyles = document.createElement('style');

	pageStyles.textContent = '.narrow { inline-size: 120px; }';
	document.head.prepend(pageStyles);

	await render(<Input data-testid='input' className='narrow' name='code' inputMode='numeric' type='tel'/>);

	expect(frame().getBoundingClientRect().width).toBe(120);
	expect([input().name, input().inputMode, input().type, input().classList.contains('narrow')])
		.toEqual(['code', 'numeric', 'tel', false]);
	pageStyles.remove();
});
