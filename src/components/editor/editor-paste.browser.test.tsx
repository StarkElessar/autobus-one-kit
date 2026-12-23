import '#styles/tokens.css';

import { type ComponentProps, createRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import {
	dragSelectionToText,
	dropHtml,
	editorContent,
	expectHtml,
	installTrap,
	lastValue,
	lastValueOrNull,
	parseHtml,
	pasteFile,
	pasteHtml,
	pasteText,
	pointAtText,
	removeTrap,
	selectByBrackets,
	trapCalls,
	waitFrame
} from './editor-test-utils';
import { Editor, type EditorActions } from './index';

const onValueChange = vi.fn<(value: string) => void>();
const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const content = () => editorContent();
const tool = (name: string) => page.getByRole('button', { name, exact: true });
const editor = (props: Partial<ComponentProps<typeof Editor>> = {}) => (
	<Editor onValueChange={onValueChange} {...props}/>
);

const renderEditor = async (props: Partial<ComponentProps<typeof Editor>> = {}) => render(editor(props));

const renderWithActions = async (props: Partial<ComponentProps<typeof Editor>> = {}) => {
	const actionsRef = createRef<EditorActions>();
	const result = await render(<Editor actionsRef={actionsRef} onValueChange={onValueChange} {...props}/>);

	return {
		...result,
		actions: () => {
			const value = actionsRef.current;

			if (!value) {
				throw new Error('Команды редактора недоступны');
			}

			return value;
		}
	};
};

const makeImageFile = () => {
	const bytes = Uint8Array.from(atob(pngBase64), (char) => char.charCodeAt(0));

	return new File([bytes], 'фото.png', { type: 'image/png' });
};

const deferred = <T,>() => {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((done, fail) => {
		resolve = done;
		reject = fail;
	});

	return { promise, resolve, reject };
};

beforeEach(async () => {
	applyTheme('classic');
	vi.clearAllMocks();
	window.getSelection()?.removeAllRanges();
	await page.viewport(1000, 800);
});

afterEach(() => {
	removeTrap();
});

test('RT-4: незнакомая разметка, классы и стили остаются как были', async () => {
	const before = '<table class="grid" style="color:red"><tbody><tr><td>'
		+ '<video controls src="clip.mp4"></video></td></tr></tbody></table>'
		+ '<p class="t" style="text-align:center">[аб]</p>';

	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	await userEvent.keyboard('я');
	expectHtml(lastValue(onValueChange), before.replace('[аб]', 'я'));
});

test('RT-4: опасные теги, обработчики и javascript вырезаются и не выполняются', async () => {
	installTrap();
	const before = '<style>.own{color:red}</style><p>'
		+ '<img src="bad.png" onerror="window.__editorTrap(\'img\')">'
		+ '<span onclick="window.__editorTrap(\'click\')">нажми</span>'
		+ '<script>window.__editorTrap(\'script\')</script>'
		+ '<svg onload="window.__editorTrap(\'svg\')"></svg>'
		+ '<a href="javascript:window.__editorTrap(\'link\')">ссылка</a>'
		+ '<iframe src="javascript:window.__editorTrap(\'iframe\')" title="Рамка"></iframe>'
		+ '[аб]</p>';

	await renderEditor({ defaultValue: before });
	await waitFrame(3);
	const element = content();

	expect(element.querySelector('script')).toBeNull();
	expect(element.querySelector('style')).toBeNull();
	expect(element.querySelector('[onclick]')).toBeNull();
	expect(element.querySelector('[onerror]')).toBeNull();
	expect(element.querySelector('[onload]')).toBeNull();
	expect(element.querySelector('a')?.getAttribute('href') ?? '').not.toContain('javascript:');
	expect(element.querySelector('iframe')?.getAttribute('src') ?? '').not.toContain('javascript:');
	const link = element.querySelector<HTMLElement>('a');

	if (!link) {
		throw new Error('Ссылка не найдена');
	}

	link.click();
	await waitFrame(3);
	expect(trapCalls()).toEqual([]);
	await selectByBrackets();
	await userEvent.keyboard('я');
	await waitFrame(2);
	const value = lastValue(onValueChange);

	for (const part of ['<script', 'onerror=', 'onclick=', 'onload=', 'javascript:', '<style']) {
		expect(value).not.toContain(part);
	}

	expect(trapCalls()).toEqual([]);
});

test('RT-4: iframe не загружается, на экране пустая рамка, в значении остаётся', async () => {
	const source = 'https://example.test/frame';

	await renderEditor({ defaultValue: `<p>[аб]<iframe src="${source}" title="Рамка"></iframe></p>` });
	const shown = content().querySelector('iframe');

	if (!shown) {
		throw new Error('Рамка не найдена');
	}

	const shownSource = shown.getAttribute('src') ?? '';

	expect(shownSource === '' || shownSource === 'about:blank').toBe(true);
	await selectByBrackets();
	await userEvent.keyboard('я');
	const value = lastValue(onValueChange);

	expect(value).toContain('<iframe');
	expect(value).toContain(source);
});

test('RT-14: чистая вставка оставляет разрешённые теги без стилей и классов', async () => {
	const input = '<p class="c" style="color:red">'
		+ '<b>ж</b><strong>с</strong><i>к</i><em>е</em><u>п</u>'
		+ '<s>з</s><strike>с</strike><del>д</del><sub>н</sub><sup>в</sup>'
		+ '<a href="https://site.test" title="Т" target="_blank" class="x" style="color:red">сс</a>'
		+ '<img src="https://site.test/p.png" alt="Ф" title="П" width="10" height="20" class="y" style="width:99px">'
		+ '<br></p>'
		+ '<h1>З</h1><h2>Д</h2><h3>Т</h3><h4>Ч</h4><h5>П</h5><h6>Ш</h6>'
		+ '<blockquote>ц</blockquote><pre>п</pre><code>к</code><hr>'
		+ '<ul><li>п</li></ul><ol><li>н</li></ol>'
		+ '<table><tbody><tr><td colspan="2" rowspan="3">я</td></tr></tbody></table>';
	const expected = '<p>'
		+ '<b>ж</b><strong>с</strong><i>к</i><em>е</em><u>п</u>'
		+ '<s>з</s><strike>с</strike><del>д</del><sub>н</sub><sup>в</sup>'
		+ '<a href="https://site.test" title="Т" target="_blank">сс</a>'
		+ '<img src="https://site.test/p.png" alt="Ф" title="П" width="10" height="20">'
		+ '<br></p>'
		+ '<h1>З</h1><h2>Д</h2><h3>Т</h3><h4>Ч</h4><h5>П</h5><h6>Ш</h6>'
		+ '<blockquote>ц</blockquote><pre>п</pre><code>к</code><hr>'
		+ '<ul><li>п</li></ul><ol><li>н</li></ol>'
		+ '<table><tbody><tr><td colspan="2" rowspan="3">я</td></tr></tbody></table>';

	await renderEditor();
	content().focus();
	pasteHtml(content(), input);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), expected);
});

test('RT-14: остальные обёртки снимаются, текст остаётся', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteHtml(content(), '<section class="s"><span style="color:red;font-family:Arial">X<font color="red">Y</font></span></section>');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аXYб</p>');
});

test('RT-14: div с текстом становится абзацем', async () => {
	await renderEditor();
	content().focus();
	pasteHtml(content(), '<div class="c" style="color:red">X</div><div>Y</div>');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>X</p><p>Y</p>');
});

test('RT-14: обёртка Google Docs b с font-weight normal снимается', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteHtml(content(), '<b style="font-weight:normal">X</b>');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аXб</p>');
});

test('RT-14: картинки file: выбрасываются', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteHtml(content(), 'X<img src="file:///C:/photo.png">Y');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аXYб</p>');
});

test('RT-14: комментарии и StartFragment не попадают в значение', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteHtml(content(), '<!--StartFragment--><b>X</b><!--EndFragment--><!-- скрыто -->');
	await waitFrame(2);
	const value = lastValue(onValueChange);

	expect(value).not.toContain('<!--');
	expect(value).not.toContain('StartFragment');
	expectHtml(value, '<p>а<b>X</b>б</p>');
});

test('RT-14: список Word с номерами становится одним ol без значков', async () => {
	const input = '<p class="MsoListParagraphCxSpFirst" style="mso-list:l0 level1 lfo1">'
		+ '<span style="mso-list:Ignore">1.</span>Первый</p>'
		+ '<p class="MsoListParagraphCxSpLast" style="mso-list:l0 level1 lfo1">'
		+ '<span style="mso-list:Ignore">2.</span>Второй</p>';

	await renderEditor();
	content().focus();
	pasteHtml(content(), input);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<ol><li>Первый</li><li>Второй</li></ol>');
});

test.each(['a)', 'A.', '1)'])('RT-14: значок Word %s даёт нумерованный список', async (marker) => {
	const input = '<p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">'
		+ `<span style="mso-list:Ignore">${marker}</span>Пункт</p>`;

	await renderEditor();
	content().focus();
	pasteHtml(content(), input);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<ol><li>Пункт</li></ol>');
});

test('RT-14: список Word с маркерами и вложенностью становится вложенным ul', async () => {
	const input = '<p class="MsoListParagraph" style="mso-list:l1 level1 lfo2">'
		+ '<span style="mso-list:Ignore">•</span>А</p>'
		+ '<p class="MsoListParagraph" style="mso-list:l1 level2 lfo2">'
		+ '<span style="mso-list:Ignore">o</span>Б</p>'
		+ '<p class="MsoListParagraph" style="mso-list:l1 level1 lfo2">'
		+ '<span style="mso-list:Ignore">•</span>В</p>';

	await renderEditor();
	content().focus();
	pasteHtml(content(), input);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<ul><li>А<ul><li>Б</li></ul></li><li>В</li></ul>');
});

test('RT-14: класс MsoListParagraph сам по себе делает абзац пунктом списка', async () => {
	const input = '<p class="MsoListParagraph"><span style="mso-list:Ignore">1.</span>Один</p>';

	await renderEditor();
	content().focus();
	pasteHtml(content(), input);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<ol><li>Один</li></ol>');
});

test('RT-14: строки простого текста остаются строками, тег это текст', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteText(content(), 'X\nY <b>');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аX<br>Y &lt;b&gt;б</p>');
});

test('RT-15: paste text вставляет только текст, строки остаются строками', async () => {
	await renderEditor({ paste: 'text', defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteHtml(content(), '<p><b>X</b></p><p>Y</p>', 'X\nY');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аX<br>Yб</p>');
});

test('RT-16: rich сохраняет оформление и вырезает только опасное', async () => {
	installTrap();
	await renderEditor({ paste: 'rich' });
	content().focus();
	const input = '<div class="c" style="color:red" onclick="window.__editorTrap(\'rich\')">'
		+ '<p><b>X</b></p><script>window.__editorTrap(\'script\')</script>'
		+ '<a href="javascript:window.__editorTrap(\'link\')">Y</a></div>';

	pasteHtml(content(), input);
	await waitFrame(3);
	expect(trapCalls()).toEqual([]);
	const value = lastValue(onValueChange);

	expect(value).not.toContain('<script');
	expect(value).not.toContain('onclick');
	expect(value).not.toContain('javascript:');
	expectHtml(value, '<div class="c" style="color:red"><p><b>X</b></p><a>Y</a></div>');
});

test('RT-17: картинка из буфера без onUploadImage вставляется как data:', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteFile(content(), makeImageFile());
	await expect.poll(() => lastValueOrNull(onValueChange)?.includes('<img') ?? false, { timeout: 3000 }).toBe(true);
	const fragment = parseHtml(lastValue(onValueChange));
	const image = fragment.querySelector('img');

	expect(image).not.toBeNull();
	expect(image?.getAttribute('src') ?? '').toMatch(/^data:image\/png/);
});

test('RT-17: с onUploadImage картинка видна до ответа, в значение попадает после', async () => {
	const pending = deferred<string>();
	const onUploadImage = vi.fn<(file: File) => Promise<string>>(() => pending.promise);
	const file = makeImageFile();

	await renderEditor({ defaultValue: '<p>а[]б</p>', onUploadImage });
	await selectByBrackets();
	pasteFile(content(), file);
	await waitFrame(2);
	expect(onUploadImage).toHaveBeenCalledTimes(1);
	expect(onUploadImage.mock.calls[0]?.[0]).toBe(file);
	const shown = content().querySelector('img');

	if (!shown) {
		throw new Error('Картинка не появилась');
	}

	expect(shown.getAttribute('src') ?? '').not.toBe('');
	expect(shown.getClientRects().length).toBeGreaterThan(0);
	const pendingValue = lastValueOrNull(onValueChange);

	if (pendingValue !== null) {
		expect(pendingValue).not.toContain('<img');
	}

	pending.resolve('https://cdn.test/photo.png');
	await expect.poll(() => lastValueOrNull(onValueChange)?.includes('https://cdn.test/photo.png') ?? false).toBe(true);
	const fragment = parseHtml(lastValue(onValueChange));

	expect(fragment.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/photo.png');
});

test('RT-17: отказ загрузки убирает картинку', async () => {
	const pending = deferred<string>();
	const onUploadImage = vi.fn<(file: File) => Promise<string>>(() => pending.promise);

	await renderEditor({ defaultValue: '<p>а[]б</p>', onUploadImage });
	await selectByBrackets();
	pasteFile(content(), makeImageFile());
	await expect.poll(() => content().querySelector('img')).not.toBeNull();
	pending.reject(new Error('Не удалось'));
	await expect.poll(() => content().querySelector('img')).toBeNull();
	const value = lastValueOrNull(onValueChange);

	if (value !== null) {
		expect(value).not.toContain('<img');
	}
});

test('RT-17: с onUploadImage файл выбирается в окне картинки', async () => {
	const onUploadImage = vi.fn<(file: File) => Promise<string>>(() => Promise.resolve('https://cdn.test/from-dialog.png'));

	await renderEditor({ onUploadImage, defaultValue: '<p>[]</p>' });
	await selectByBrackets();
	await tool('Картинка').click();
	const dialog = page.getByRole('dialog', { name: 'Картинка', exact: true });

	await expect.element(dialog).toBeVisible();
	await expect.element(page.getByRole('button', { name: 'Выбрать файл', exact: true })).toBeVisible();
	const input = dialog.element().querySelector<HTMLInputElement>('input[type="file"]');

	if (!input) {
		throw new Error('Поле выбора файла не найдено');
	}

	await userEvent.upload(input, makeImageFile());
	await expect.poll(() => (page.getByLabelText('Адрес').element() as HTMLInputElement).value)
		.toBe('https://cdn.test/from-dialog.png');
	expect(onUploadImage).toHaveBeenCalledTimes(1);
	await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
	await expect.poll(() => onValueChange.mock.calls.length).toBeGreaterThan(0);
	const image = parseHtml(lastValue(onValueChange)).querySelector('img');

	expect(image?.getAttribute('src')).toBe('https://cdn.test/from-dialog.png');
});

test('RT-18: перетащенное вставляется туда, где отпустили, чистой вставкой', async () => {
	await renderEditor({ defaultValue: '<p>абвг</p>' });
	const point = pointAtText(content(), 'б', 0, true);

	dropHtml(content(), '<p class="c" style="color:red"><b>X</b></p>', point, 'X');
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), '<p>аб<b>X</b>вг</p>');
});

test('RT-18: свой текст переезжает вместе с оформлением', async () => {
	await renderEditor({ defaultValue: '<p><strong>[аб]</strong>вг</p>' });
	await selectByBrackets();
	await dragSelectionToText(content(), 'вг', true);
	await expect.poll(() => onValueChange.mock.calls.length).toBeGreaterThan(0);
	expectHtml(lastValue(onValueChange), '<p>вг<strong>аб</strong></p>');
});

const insertCases = [
	{
		name: 'один абзац в середину абзаца',
		before: '<p>а[]б</p>',
		insert: '<p>X</p>',
		after: '<p>аXб</p>'
	},
	{
		name: 'два абзаца в середину абзаца',
		before: '<p>а[]б</p>',
		insert: '<p>X</p><p>Y</p>',
		after: '<p>аX</p><p>Yб</p>'
	},
	{
		name: 'список в середину абзаца',
		before: '<p>а[]б</p>',
		insert: '<ul><li>X</li></ul>',
		after: '<p>а</p><ul><li>X</li></ul><p>б</p>'
	},
	{
		name: 'список в конец пункта списка',
		before: '<ul><li>а[]</li></ul>',
		insert: '<ul><li>X</li><li>Y</li></ul>',
		after: '<ul><li>а</li><li>X</li><li>Y</li></ul>'
	},
	{
		name: 'два абзаца в пункт списка',
		before: '<ul><li>а[]</li></ul>',
		insert: '<p>X</p><p>Y</p>',
		after: '<ul><li>аX<br>Y</li></ul>'
	}
] as const;

test.each(insertCases)('RT-19: insertHtml: $name', async ({ before, insert, after }) => {
	const { actions } = await renderWithActions({ defaultValue: before });

	await selectByBrackets();
	actions().insertHtml(insert);
	await waitFrame();
	expectHtml(lastValue(onValueChange), after);
});

test('RT-19: insertHtml в пустой редактор вставляет как есть', async () => {
	const { actions } = await renderWithActions();

	actions().insertHtml('<p><strong>X</strong></p>');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p><strong>X</strong></p>');
});

test('RT-19: insertHtml без курсора добавляет в конец', async () => {
	const { actions } = await renderWithActions({ defaultValue: '<p>аб</p>' });

	actions().insertHtml('<strong>в</strong>');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аб<strong>в</strong></p>');
});

test('RT-19: insertHtml не чистит, но вырезает опасное', async () => {
	installTrap();
	const { actions } = await renderWithActions({ defaultValue: '<p>а[]б</p>' });

	await selectByBrackets();
	actions().insertHtml(
		'<span class="c" style="color:red" onclick="window.__editorTrap(\'insert\')">X</span>'
		+ '<script>window.__editorTrap(\'script\')</script>'
	);
	await waitFrame(2);
	expect(trapCalls()).toEqual([]);
	const value = lastValue(onValueChange);

	expect(value).not.toContain('<script');
	expect(value).not.toContain('onclick');
	expectHtml(value, '<p>а<span class="c" style="color:red">X</span>б</p>');
});

test('RT-19: insertHtml ставит курсор после вставленного', async () => {
	const { actions } = await renderWithActions({ defaultValue: '<p>а[]б</p>' });

	await selectByBrackets();
	actions().insertHtml('<p>X</p>');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аXб</p>');
	await userEvent.keyboard('я');
	expectHtml(lastValue(onValueChange), '<p>аXяб</p>');
});

test('RT-19: actions.focus ставит фокус в текст', async () => {
	const { actions } = await renderWithActions({ defaultValue: '<p>аб</p>' });

	actions().focus();
	expect(document.activeElement).toBe(content());
});

test('RT-19: простая вставка текста с переносами строк', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteText(content(), 'X\nY');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>аX<br>Yб</p>');
});

test('RT-19: текст с тегом b из простого текста остаётся текстом', async () => {
	await renderEditor({ defaultValue: '<p>а[]б</p>' });
	await selectByBrackets();
	pasteText(content(), '<b>X</b>');
	await waitFrame();
	expectHtml(lastValue(onValueChange), '<p>а&lt;b&gt;X&lt;/b&gt;б</p>');
});

test.each([
	{
		name: 'два абзаца в середину абзаца',
		before: '<p>а[]б</p>',
		html: '<p>X</p><p>Y</p>',
		after: '<p>аX</p><p>Yб</p>'
	},
	{
		name: 'список в середину абзаца',
		before: '<p>а[]б</p>',
		html: '<ul><li>X</li></ul>',
		after: '<p>а</p><ul><li>X</li></ul><p>б</p>'
	},
	{
		name: 'список в конец пункта списка',
		before: '<ul><li>а[]</li></ul>',
		html: '<ul><li>X</li><li>Y</li></ul>',
		after: '<ul><li>а</li><li>X</li><li>Y</li></ul>'
	},
	{
		name: 'два абзаца в пункт списка',
		before: '<ul><li>а[]</li></ul>',
		html: '<p>X</p><p>Y</p>',
		after: '<ul><li>аX<br>Y</li></ul>'
	}
] as const)('RT-19: буфер вставляет по тем же правилам: $name', async ({ before, html, after }) => {
	await renderEditor({ defaultValue: before });
	await selectByBrackets();
	pasteHtml(content(), html);
	await waitFrame(2);
	expectHtml(lastValue(onValueChange), after);
});
