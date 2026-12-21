/**
 * Сверяет контролы кита с темой Kendo: `pnpm stand:check`.
 * Приводит обе стороны в каждое состояние настоящей мышью и фокусом, сравнивает вычисленные стили.
 * Пары снимков складывает в stand/shots, чтобы сравнить глазами.
 */
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

import { type Browser, chromium, type Locator, type Page } from 'playwright';
import { createServer } from 'vite';

import { diffStyles } from './diff-styles.ts';
import { StandState } from './stand-case.ts';

const shotsDir = resolve(import.meta.dirname, 'shots');

const openSide = async (browser: Browser, url: string): Promise<Page> => {
	const page = await browser.newPage();

	await page.goto(url);
	await page.locator('[data-case]').first().waitFor();
	// иначе стили прочитаются посреди плавного перехода
	await page.addStyleTag({ content: '*, ::before, ::after { transition: none !important; }' });

	return page;
};

/** `control` получает мышь и фокус. У поля это сам `<input>`, а сравниваются стили его рамки. */
const enterState = async (page: Page, control: Locator, state: StandState): Promise<void> => {
	// сбросить прошлое состояние: увести мышь до отпускания, чтобы не вышел клик
	await page.mouse.move(0, 0);
	await page.mouse.up();
	await control.blur();

	if (state === StandState.Hover || state === StandState.Active) {
		await control.hover();
	}

	if (state === StandState.Active) {
		await page.mouse.down();
	}

	if (state === StandState.Focus) {
		await control.focus();
	}
};

/** Выполняется в браузере. Цвета приводит к `r,g,b,a`: браузер отдаёт их то как rgb(), то как color(). */
const readStyles = (target: Element): Record<string, string> => {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

	if (!context) {
		throw new Error('Браузер не дал canvas');
	}

	const toRgba = (color: string): string => {
		context.clearRect(0, 0, 1, 1);
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);

		return context.getImageData(0, 0, 1, 1).data.join(',');
	};

	const colorsToRgba = (value: string): string => value.replace(/[a-z]+\([^)]*\)/g, toRgba);

	const { width, height } = target.getBoundingClientRect();
	const style = getComputedStyle(target);
	const icon = target.querySelector('svg');

	return {
		width: `${String(width)}px`,
		height: `${String(height)}px`,
		paddingInline: style.paddingInline,
		gap: style.columnGap,
		fontFamily: style.fontFamily,
		fontSize: style.fontSize,
		fontWeight: style.fontWeight,
		lineHeight: style.lineHeight,
		borderStyle: style.borderStyle,
		borderWidth: style.borderWidth,
		borderColor: colorsToRgba(style.borderColor),
		borderRadius: style.borderRadius,
		color: toRgba(style.color),
		backgroundColor: toRgba(style.backgroundColor),
		backgroundImage: style.backgroundImage,
		boxShadow: colorsToRgba(style.boxShadow),
		outline: style.outlineStyle === 'none' ? 'none' : colorsToRgba(style.outline),
		textDecoration: style.textDecorationLine,
		opacity: style.opacity,
		filter: style.filter,
		...(icon && {
			// рисунок вписан в меньшую сторону, рамка <svg> у Kendo бывает шире него
			iconSize: `${String(Math.min(icon.clientWidth, icon.clientHeight))}px`,
			iconColor: toRgba(getComputedStyle(icon).fill)
		})
	};
};

const server = await createServer({ configFile: resolve(import.meta.dirname, 'vite.config.ts') });
await server.listen();
const browser = await chromium.launch();

try {
	const origin = server.resolvedUrls?.local[0] ?? '';
	const reference = await openSide(browser, `${origin}reference.html`);
	const kit = await openSide(browser, `${origin}kit.html`);
	const cases = await reference.evaluate(() => window.standCases) ?? [];
	const lines: string[] = [];

	if (cases.length === 0) {
		throw new Error('На странице эталона нет случаев');
	}

	rmSync(shotsDir, { recursive: true, force: true });

	for (const { name, target, states, accepted } of cases) {
		for (const state of states) {
			const measure = async (page: Page, side: keyof typeof target): Promise<Record<string, string>> => {
				const frame = page.locator(`[data-case="${name}"]`);

				const element = frame.locator(target[side]);
				const controls = page.locator('button, input, textarea, [tabindex]');
				const control = element.and(controls).or(element.locator(controls)).first();

				// у поля со стрелкой внутри ещё и кнопка, первым идёт сам ввод; образец и стрелка получают мышь сами
				await enterState(page, await control.count() > 0 ? control : element, state);
				await frame.screenshot({ path: resolve(shotsDir, `${name}-${state}-${side}.png`) });

				return frame.locator(target[side]).evaluate(readStyles);
			};

			const differences = diffStyles(await measure(reference, 'reference'), await measure(kit, 'kit'), accepted);

			lines.push(...differences.map(({ property, reference: expected, kit: actual }) =>
				`${name}, ${state}: ${property} в эталоне ${expected}, в ките ${actual}`));
		}
	}

	process.stdout.write(`${lines.length > 0 ? lines.join('\n') : 'Расхождений нет'}\n`);
	process.exitCode = lines.length > 0 ? 1 : 0;
}
finally {
	await browser.close();
	await server.close();
}
