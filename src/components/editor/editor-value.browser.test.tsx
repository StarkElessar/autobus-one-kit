import '#styles/tokens.css';

import { type ComponentProps, createRef, useImperativeHandle, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { Field } from '#components/field';
import { applyTheme } from '#storybook/themes';

import {
	dispatchKeyDown,
	editorContent,
	expectHtml,
	lastValue,
	pasteFile,
	pasteHtml,
	selectByBrackets,
	selectText,
	waitFrame
} from './editor-test-utils';
import { Editor, type EditorActions } from './index';

type Props = Partial<ComponentProps<typeof Editor>>;

const onValueChange = vi.fn<(value: string) => void>();
const picture = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const tool = (name: string) => page.getByRole('button', { name, exact: true });
const source = () => page.getByRole('textbox', { name: 'HTML' });
const save = () => page.getByRole('button', { name: 'Сохранить', exact: true }).click();
const imageFile = () => new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' });

interface PageActions {
	setValue: (value: string) => void;
	setProps: (props: Props) => void;
}

const pageRef = createRef<PageActions>();
const setPageValue = (value: string) => pageRef.current?.setValue(value);
const setPageProps = (props: Props) => pageRef.current?.setProps(props);

interface HostProps extends Props {
	initial: string;
	/** Что страница делает со значением, прежде чем отдать его обратно. */
	accept?: (value: string, last: string) => string;
}

function Host({ initial, accept = (value) => value, ...rest }: HostProps) {
	const [value, setValue] = useState(initial);
	const [props, setProps] = useState<Props>({});

	useImperativeHandle(
		pageRef,
		() => ({ setValue, setProps })
	);

	return (
		<>
			<Editor
				value={value}
				onValueChange={(next) => {
					onValueChange(next);
					setValue((last) => accept(next, last));
				}}
				{...rest}
				{...props}
			/>
			<input aria-label='Соседнее поле'/>
			<button type='button'>Подставить</button>
		</>
	);
}

const open = async (html: string, props: Omit<HostProps, 'initial'> = {}) => {
	await render(<Host initial={html.replace(/[[\]]/g, '')} {...props}/>);

	const place = /\[([^\]]*)\]/.exec(html);

	if (place) {
		const [before = ''] = html.split('[');
		const letter = before.replace(/<[^>]*>/g, '').slice(-1);
		await selectText(editorContent(), place[1] || letter);

		if (!place[1]) {
			getSelection()?.collapseToEnd();
		}

		await waitFrame(2);
	}
};

const change = async (action: () => void) => {
	action();
	await waitFrame(2);
};

beforeEach(async () => {
	vi.clearAllMocks();
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('RT-2: страница не приняла букву, следующая встаёт туда же, а не в начало', async () => {
	await open('<p>раз</p><p>аб[]</p>', { accept: (value, last) => value.includes('х') ? last : value });
	await userEvent.keyboard('хв');
	expect(lastValue(onValueChange)).toBe('<p>раз</p><p>абв</p>');
});

test('RT-2: страница сменила значение, пока курсор в тексте: он остаётся на том же месте', async () => {
	await open('<p>аб[]</p>');
	await change(() => {
		setPageValue('<p>новый</p>');
	});
	await userEvent.keyboard('Я');
	expect(lastValue(onValueChange)).toBe('<p>ноЯвый</p>');
});

test('RT-2: новое значение устроено иначе, набор всё равно попадает в абзац', async () => {
	await open('аб[]');
	await change(() => {
		setPageValue('<ul><li>раз</li></ul>');
	});
	await userEvent.keyboard('Я');
	expect(editorContent().querySelector('li')?.textContent).toContain('Я');
	expect(editorContent().childNodes).toHaveLength(1);
});

test('RT-2: страница возвращает тот же HTML в другой записи: набор и отмена не сбиваются', async () => {
	await open('<P>а[]</P>', { accept: (value) => value.replace(/<(\/?)p>/g, '<$1P>') });
	await userEvent.keyboard('бвг');
	expect(lastValue(onValueChange)).toBe('<p>абвг</p>');
	await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
	expect(lastValue(onValueChange)).toBe('<p>а</p>');
});

test('RT-2: страница обернула текст в тег, курсор на том же месте', async () => {
	await open('<p>а[]б</p>');
	await change(() => {
		setPageValue('<p><strong>аб</strong></p>');
	});
	await userEvent.keyboard('Я');
	expect(lastValue(onValueChange)).toBe('<p><strong>аЯб</strong></p>');
});

test('RT-19: insertHtml два раза подряд в режиме HTML: остаются обе вставки', async () => {
	const actionsRef = createRef<EditorActions>();
	await open('<p>а</p>', { actionsRef });
	await tool('HTML').click();
	await change(() => {
		actionsRef.current?.insertHtml('X');
		actionsRef.current?.insertHtml('Y');
	});
	expect(lastValue(onValueChange)).toBe('<p>а</p>XY');
});

test('RT-19: фокус на кнопке страницы: новое значение его не забирает, вставка идёт в конец', async () => {
	const actionsRef = createRef<EditorActions>();
	await open('<p>а[]б</p>', { actionsRef });
	const button = page.getByRole('button', { name: 'Подставить' }).element() as HTMLElement;
	button.focus();
	await change(() => {
		setPageValue('<p>вг</p>');
	});
	expect(document.activeElement).toBe(button);
	actionsRef.current?.insertHtml('X');
	expect(lastValue(onValueChange)).toBe('<p>вгX</p>');
});

test('RT-2: вместо пустого значения пришёл пустой список, он виден', async () => {
	await open('');
	await change(() => {
		setPageValue('<ul><li></li></ul>');
	});
	expect(editorContent().querySelector('li')).not.toBeNull();
});

test.each([
	['в конце абзаца', '<p>аб[]</p>', 'аб'],
	['в пустом абзаце', '<p>а[]</p>', '']
])('RT-2: Delete перед таблицей %s её не ломает', async (_, before, left) => {
	const table = '<table><tbody><tr><td>вг</td><td>д</td></tr></tbody></table>';
	await open(`${before}${table}`);

	if (left === '') {
		await userEvent.keyboard('{Backspace}');
	}

	await userEvent.keyboard('{Delete}я');
	expect(lastValue(onValueChange)).toBe(`<p>${left}я</p>${table}`);
});

test('RT-5: Enter перед вложенным списком: текст идёт в новый пункт', async () => {
	await open('<ul><li>аб[]<ul><li>вг</li></ul></li></ul>');
	await userEvent.keyboard('{Enter}я');
	expect(lastValue(onValueChange)).toBe('<ul><li>аб</li><li>я<ul><li>вг</li></ul></li></ul>');
});

test('RT-19: значение сменилось без курсора в тексте, вставка страницы идёт в конец', async () => {
	const actionsRef = createRef<EditorActions>();
	await open('<p>а[]б</p>', { actionsRef });
	await page.getByLabelText('Соседнее поле').click();
	await change(() => {
		setPageValue('<p>вг</p>');
	});
	actionsRef.current?.insertHtml('X');
	expect(lastValue(onValueChange)).toBe('<p>вгX</p>');
});

test('RT-12: опасное из режима HTML странице не уходит, в поле остаётся набранное', async () => {
	const text = '<p onclick="x()">а</p><img src="/1.png" onerror="x()"><script>x()</script>';
	await open('<p>а</p>');
	await tool('HTML').click();
	await source().fill(text);
	expect(lastValue(onValueChange)).toBe('<p>а</p><img src="/1.png">');
	await expect.element(source()).toHaveValue(text);
	await tool('HTML').click();
	expectHtml(editorContent().innerHTML, '<p>а</p><img src="/1.png">');
});

test('RT-12: код набирают по букве, недописанный тег под руками не меняется', async () => {
	await open('');
	await tool('HTML').click();
	await source().click();
	await userEvent.keyboard('<b>а</b');
	await expect.element(source()).toHaveValue('<b>а</b');
	await userEvent.keyboard('> & б');
	await expect.element(source()).toHaveValue('<b>а</b> & б');
	expect(lastValue(onValueChange)).toBe('<b>а</b> &amp; б');
});

test('RT-12: страница возвращает код в другой записи: набранное не меняется', async () => {
	await open('', { accept: (value) => value.replace(/<(\/?)b>/g, '<$1B>') });
	await tool('HTML').click();
	await source().click();
	await userEvent.keyboard('<b>а</b> б');
	await expect.element(source()).toHaveValue('<b>а</b> б');
});

test('RT-12: закрыли и снова открыли: в коде то, что осталось в значении', async () => {
	await open('<p>а</p>');
	await tool('HTML').click();
	await source().fill('<p onclick="x()">б</p>');
	await tool('HTML').click();
	await tool('HTML').click();
	await expect.element(source()).toHaveValue('<p>б</p>');
});

test('RT-12: пока адрес картинки набирают в коде, она не загружается', async () => {
	await open('<p>а</p>');
	await tool('HTML').click();
	performance.clearResourceTimings();
	await source().fill('<img src="/not-finished-address">');
	await new Promise((resolve) => {
		setTimeout(resolve, 300);
	});
	expect(performance.getEntriesByType('resource').some(({ name }) => name.includes('not-finished-address'))).toBe(false);
});

test('RT-12: страница сменила значение в режиме HTML, в поле новый код', async () => {
	await open('<p>а</p>');
	await tool('HTML').click();
	await source().fill('<p>б');
	await change(() => {
		setPageValue('<p>в</p>');
	});
	await expect.element(source()).toHaveValue('<p>в</p>');
});

test.each(['readOnly', 'disabled'] as const)('RT-12: включили %s в режиме HTML: снова виден текст', async (name) => {
	await open('<p>а</p>');
	await tool('HTML').click();
	await change(() => {
		setPageProps({ [name]: true });
	});
	await expect.element(source()).not.toBeInTheDocument();
	expect(editorContent().hidden).toBe(false);
	expect(document.activeElement).not.toBe(editorContent());
});

test('RT-22: в режиме HTML клавиши и фокус тоже приходят странице', async () => {
	const onKeyDown = vi.fn<(key: string) => void>();
	const onBlur = vi.fn<() => void>();
	await open('<p>а</p>', {
		onKeyDown: ({ key, ctrlKey }) => {
			onKeyDown(`${String(ctrlKey)} ${key}`);
		},
		onBlur
	});
	await tool('HTML').click();
	onBlur.mockClear();
	dispatchKeyDown(source().element(), { key: 'Enter', ctrlKey: true });
	expect(onKeyDown).toHaveBeenLastCalledWith('true Enter');
	await page.getByLabelText('Соседнее поле').click();
	expect(onBlur).toHaveBeenCalledOnce();
});

test('RT-19: insertHtml в режиме HTML дописывает в конец кода', async () => {
	const actionsRef = createRef<EditorActions>();
	await open('<p>а</p>', { actionsRef });
	await tool('HTML').click();
	await change(() => {
		actionsRef.current?.insertHtml('<p>б</p>');
	});
	expect(lastValue(onValueChange)).toBe('<p>а</p><p>б</p>');
	await expect.element(source()).toHaveValue('<p>а</p><p>б</p>');
});

test.each(['Ссылка', 'Картинка'])('RT-10: страница сменила значение, окно «%s» закрывается', async (name) => {
	await open('<p>а[бв]</p>');
	await tool(name).click();
	await expect.element(page.getByRole('dialog')).toBeVisible();
	await change(() => {
		setPageValue('<p>новый</p>');
	});
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	expect(editorContent().innerHTML).toBe('<p>новый</p>');
});

test('RT-10: правку запретили, окно закрывается и само потом не открывается', async () => {
	await open('<p>а[бв]</p>');
	await tool('Ссылка').click();
	await change(() => {
		setPageProps({ readOnly: true });
	});
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	await change(() => {
		setPageProps({});
	});
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
});

test('RT-8: страница сменила значение, палитра закрывается', async () => {
	await open('<p>а[бв]</p>');
	await tool('Цвет текста').click();
	await expect.element(page.getByRole('option').first()).toBeVisible();
	await change(() => {
		setPageValue('<p>новый</p>');
	});
	expect(document.querySelector('[role=option]')).toBeNull();
});

test.each([
	'javascript:x()',
	'java\tscript:x()',
	'data:text/html,x',
	'vbscript:x'
])('RT-11: адрес картинки %j не принимается', async (address) => {
	await open('<p>а[]</p>');
	await tool('Картинка').click();
	await page.getByLabelText('Адрес').fill(address);
	await save();
	await expect.element(page.getByText('Неверный адрес')).toBeVisible();
	expect(onValueChange).not.toHaveBeenCalled();
});

test.each([
	picture,
	'/files/1.png',
	'1.png',
	'https://site.test/1.png'
])('RT-11: адрес картинки %j принимается как есть', async (address) => {
	await open('<p>а[]</p>');
	await tool('Картинка').click();
	await page.getByLabelText('Адрес').fill(address);
	await save();
	expect(lastValue(onValueChange)).toContain(`src="${address}"`);
});

test('RT-11: размер из стиля виден в окне, новый его заменяет', async () => {
	await open(`<p><img src="${picture}" style="width: 60px; border: 1px solid red"></p>`);
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await expect.element(page.getByLabelText('Ширина')).toHaveValue('60');
	await page.getByLabelText('Ширина').fill('30');
	await save();
	const image = editorContent().querySelector('img');
	expect(image?.getAttribute('width')).toBe('30');
	expect(image?.style.width).toBe('');
	expect(image?.style.borderStyle).toBe('solid');
	expect(image?.getBoundingClientRect().width).toBe(32);
});

test('RT-11: от стиля с одним размером ничего не остаётся', async () => {
	await open(`<p><img src="${picture}" style="width: 60px"></p>`);
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await page.getByLabelText('Ширина').fill('30');
	await save();
	expect(lastValue(onValueChange)).not.toContain('style');
});

test('RT-11: прежний адрес не проверяется, если его не меняли', async () => {
	await open('<p><img src="file:///1.png" width="40" height="40"></p>');
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await page.getByLabelText('Подсказка').fill('Схема');
	await save();
	expect(lastValue(onValueChange)).toContain('alt="Схема"');
});

test('RT-11: размер в процентах из стиля остаётся, если его не меняли', async () => {
	await open(`<p><img src="${picture}" style="width: 50%"></p>`);
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await page.getByLabelText('Подсказка').fill('Схема');
	await save();
	expect(editorContent().querySelector('img')?.style.width).toBe('50%');
});

test('RT-11: картинка шире поля сжимается целиком, а не по одной ширине', async () => {
	const svg = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2000"/>')}`;
	await open(`<p><img src="${svg}" width="3000" height="2000"></p>`, { style: { width: 500 } });
	const image = editorContent().querySelector('img') as HTMLImageElement;
	await image.decode();
	const { width, height } = image.getBoundingClientRect();
	expect(width).toBeLessThan(500);
	expect(Math.round(width / height * 10)).toBe(15);
});

test('RT-17: вторая вставка в пустое поле не стирает картинку, которая загружается', async () => {
	const finish: ((address: string) => void)[] = [];
	await open('', {
		onUploadImage: () => new Promise((resolve) => {
			finish.push(resolve);
		})
	});
	await userEvent.click(editorContent());
	pasteFile(editorContent(), imageFile());
	pasteFile(editorContent(), imageFile());
	pasteHtml(editorContent(), '<p>подпись</p>');
	expect(editorContent().querySelectorAll('img')).toHaveLength(2);
	await change(() => {
		finish[0]?.('/1.png');
		finish[1]?.('/2.png');
	});
	expect(lastValue(onValueChange)).toContain('/1.png');
	expect(lastValue(onValueChange)).toContain('/2.png');
	expect(lastValue(onValueChange)).toContain('подпись');
});

test('RT-17: в окне загружаемой картинки ввели свой адрес, ответ загрузки его не затирает', async () => {
	let finish: (address: string) => void = () => undefined;
	await open('<p>а[]</p>', {
		onUploadImage: () => new Promise((resolve) => {
			finish = resolve;
		})
	});
	pasteFile(editorContent(), imageFile());
	await userEvent.click(editorContent().querySelector('img') as Element);
	await tool('Картинка').click();
	await page.getByLabelText('Адрес').fill('/own.png');
	await save();
	expect(lastValue(onValueChange)).toContain('/own.png');
	await change(() => {
		finish('/upload.png');
	});
	expect(editorContent().querySelector('img')?.getAttribute('src')).toBe('/own.png');
});

test('RT-16: вырезанное и вставленное обратно видео сохраняет адрес', async () => {
	await open('<p>а</p><iframe src="https://site.test/v"></iframe>', { paste: 'rich' });
	const { outerHTML } = editorContent().querySelector('iframe') as Element;
	await selectText(editorContent(), 'а');
	getSelection()?.collapseToEnd();
	pasteHtml(editorContent(), `<!--StartFragment-->${outerHTML}<!--EndFragment-->`);
	expect(lastValue(onValueChange).split('src="https://site.test/v"')).toHaveLength(3);
	expect(lastValue(onValueChange)).not.toContain('Fragment');
});

test('RT-20: пока форма сохраняется, <fieldset disabled> закрывает и редактор', async () => {
	const form = (isSaving: boolean) => (
		<fieldset disabled={isSaving}>
			<Editor defaultValue='<p>аб[]</p>' onValueChange={onValueChange}/>
		</fieldset>
	);
	const { rerender } = await render(form(false));
	await selectByBrackets();
	await rerender(form(true));
	await waitFrame(2);
	expect(editorContent().isContentEditable).toBe(false);
	expect(editorContent().getAttribute('aria-disabled')).toBe('true');
	await userEvent.keyboard('в');
	expect(onValueChange).not.toHaveBeenCalled();
	await rerender(form(false));
	await waitFrame(2);
	expect(editorContent().isContentEditable).toBe(true);
});

test('RT-20: пока форма сохраняется, insertHtml код не меняет', async () => {
	const actionsRef = createRef<EditorActions>();
	const form = (isSaving: boolean) => (
		<fieldset disabled={isSaving}>
			<Editor defaultValue='<p>а</p>' actionsRef={actionsRef} onValueChange={onValueChange}/>
		</fieldset>
	);
	const { rerender } = await render(form(false));
	await tool('HTML').click();
	await rerender(form(true));
	await waitFrame(2);
	await expect.element(source()).toBeVisible();
	actionsRef.current?.insertHtml('б');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('RT-22: подпись поля ведёт в текст мимо своей кнопки на панели', async () => {
	await render(
		<Field.Root>
			<Field.Label>Описание</Field.Label>
			<Field.Control><Editor defaultValue='<p>аб</p>' tools={[<Button key='own'>Помощник</Button>, 'bold']}/></Field.Control>
		</Field.Root>
	);
	await page.getByText('Описание').click();
	expect(document.activeElement).toBe(editorContent());
});

test('RT-19: focus прокручивает страницу к редактору', async () => {
	const actionsRef = createRef<EditorActions>();
	await render(
		<>
			<div style={{ blockSize: 3000 }}/>
			<Editor defaultValue='<p>аб</p>' actionsRef={actionsRef}/>
			<div style={{ blockSize: 3000 }}/>
		</>
	);
	scrollTo(0, 0);
	actionsRef.current?.focus();
	await waitFrame(2);
	const { top, bottom } = editorContent().getBoundingClientRect();
	expect(top).toBeGreaterThanOrEqual(0);
	expect(bottom).toBeLessThanOrEqual(innerHeight);
});

test('RT-2: автозамена через границу абзацев склеивает их сама', async () => {
	await open('<h2>аб</h2><p>вг</p>');
	const [first, second] = [...editorContent().querySelectorAll('h2, p')].map(({ firstChild }) => firstChild as Text);
	const dataTransfer = new DataTransfer();
	dataTransfer.setData('text/plain', 'X');
	const event = new InputEvent('beforeinput', {
		inputType: 'insertReplacementText',
		bubbles: true,
		cancelable: true,
		dataTransfer,
		targetRanges: [new StaticRange({
			startContainer: first as Text, startOffset: 1, endContainer: second as Text, endOffset: 1
		})]
	});
	expect(editorContent().dispatchEvent(event)).toBe(false);
	expect(lastValue(onValueChange)).toBe('<h2>аXг</h2>');
});
