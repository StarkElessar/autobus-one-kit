import '#styles/tokens.css';

import { type ReactNode, StrictMode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { Input } from '#components/input';
import { openLayer } from '#internal/layers';
import { applyTheme } from '#storybook/themes';

import { Tooltip, type TooltipProps } from './index';

const tooltip = () => page.getByRole('tooltip');
const tooltipBox = () => tooltip().element().getBoundingClientRect();
const button = () => page.getByRole('button', { name: 'Статус', exact: true });
const pause = (ms: number) => new Promise((resolve) => {
	setTimeout(resolve, ms);
});

const example = (props: Partial<TooltipProps> = {}, after: ReactNode = null) => (
	<div style={{ padding: 120 }}>
		<Tooltip content='Меняется сам' {...props}>
			<Button>Статус</Button>
		</Tooltip>
		{after}
	</div>
);

beforeEach(async () => {
	applyTheme('classic');
	await userEvent.unhover(document.body);
});

test('TP-1: появляется после паузы, исчезает, когда мышь ушла', async () => {
	await render(example());
	await userEvent.hover(button());
	expect(tooltip().query()).toBeNull();

	await expect.element(tooltip()).toHaveTextContent('Меняется сам');

	await userEvent.unhover(button());
	await expect.poll(() => tooltip().query()).toBeNull();
});

test('TP-1: мышь прошла мимо, подсказки не было', async () => {
	await render(example());
	await userEvent.hover(button());
	await userEvent.unhover(button());
	await pause(200);

	expect(tooltip().query()).toBeNull();
});

test('TP-1: остаётся, пока мышь на ней самой', async () => {
	await render(example());
	await userEvent.hover(button());
	await userEvent.hover(tooltip());
	await pause(250);
	expect(tooltip().query()).not.toBeNull();

	await userEvent.unhover(tooltip());
	await expect.poll(() => tooltip().query()).toBeNull();
});

test('TP-1: нажатие прячет и обратно она не появляется', async () => {
	const onClick = vi.fn();

	await render(
		<Tooltip content='Меняется сам'><Button onClick={onClick}>Статус</Button></Tooltip>
	);
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();
	await userEvent.click(button());
	await pause(200);

	expect(onClick).toHaveBeenCalledOnce();
	expect(tooltip().query()).toBeNull();
});

test('TP-1: текст выделяется, хотя кнопка при этом теряет фокус', async () => {
	await render(example());
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();
	await userEvent.dblClick(tooltip(), { position: { x: 12, y: 10 } });
	await pause(200);

	expect(document.activeElement).not.toBe(button().element());
	expect(window.getSelection()?.toString().trim()).toBe('Меняется');
	expect(tooltip().query()).not.toBeNull();
});

test('TP-1: нажатие с клавиатуры тоже прячет', async () => {
	await render(example());
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();
	await userEvent.keyboard('{Enter}');

	expect(tooltip().query()).toBeNull();
});

test('TP-1: клик по тексту не нажимает флажок, в подписи которого стоит подсказка', async () => {
	const onCheckedChange = vi.fn();

	await render(
		<Checkbox onCheckedChange={onCheckedChange}>
			{'Срочно '}
			<Tooltip content='Меняется сам'><Button>Статус</Button></Tooltip>
		</Checkbox>
	);
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();
	await userEvent.click(tooltip());

	expect(onCheckedChange).not.toHaveBeenCalled();
});

test('TP-2: появляется при фокусе с клавиатуры, исчезает вместе с ним', async () => {
	await render(example({}, <button type='button'>Дальше</button>));
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();

	// мышь задела кнопку и ушла, а фокус остался
	await userEvent.hover(button());
	await userEvent.unhover(button());
	await pause(200);
	expect(tooltip().query()).not.toBeNull();

	await userEvent.tab();
	await expect.poll(() => tooltip().query()).toBeNull();
});

test('TP-3: стоит снизу по центру, стрелка указывает на середину элемента', async () => {
	await render(example());
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();

	const anchor = button().element().getBoundingClientRect();
	const arrow = () => tooltip().element().lastElementChild?.getBoundingClientRect() ?? new DOMRect();
	const middle = ({ left, width }: DOMRect) => Math.round(left + width / 2);

	await expect.poll(() => tooltipBox().top).toBeCloseTo(anchor.bottom + 4.5, 0);
	expect(Math.abs(middle(tooltipBox()) - middle(anchor))).toBeLessThanOrEqual(1);
	expect(Math.abs(middle(arrow()) - middle(anchor))).toBeLessThanOrEqual(1);
	expect(arrow().bottom).toBeCloseTo(tooltipBox().top, 0);
	expect(arrow().top + arrow().height / 2).toBeCloseTo(anchor.bottom, 0);
});

test.each([
	['top', (box: DOMRect, anchor: DOMRect) => box.bottom < anchor.top],
	['left', (box: DOMRect, anchor: DOMRect) => box.right < anchor.left],
	['right', (box: DOMRect, anchor: DOMRect) => box.left > anchor.right]
] as const)('TP-3: placement %s', async (placement, isInPlace) => {
	await render(example({ placement }));
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();

	await expect.poll(() => isInPlace(tooltipBox(), button().element().getBoundingClientRect())).toBe(true);
});

test('TP-3: места сверху нет, встаёт снизу и стрелка переезжает', async () => {
	await render(<Tooltip content='Меняется сам' placement='top'><Button>Статус</Button></Tooltip>);
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();

	await expect.poll(() => tooltipBox().top).toBeGreaterThan(button().element().getBoundingClientRect().bottom);
	expect(tooltip().element().lastElementChild?.getBoundingClientRect().bottom).toBeLessThanOrEqual(tooltipBox().top + 1);
});

test('TP-4: Esc прячет только подсказку', async () => {
	const onEscape = vi.fn();
	const closeWindow = openLayer({ takesEscape: () => true, onEscape });

	await render(example());
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();
	await userEvent.keyboard('{Escape}');
	expect(tooltip().query()).toBeNull();
	expect(onEscape).not.toHaveBeenCalled();

	await userEvent.keyboard('{Escape}');
	expect(onEscape).toHaveBeenCalledOnce();
	closeWindow();
});

test('TP-5: текст подсказки это описание элемента, прежнее описание остаётся', async () => {
	await render(
		<>
			<span id='note'>Обязательно.</span>
			<Tooltip content='Меняется сам'><Button aria-describedby='note'>Статус</Button></Tooltip>
		</>
	);
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();
	await expect.element(button()).toHaveAccessibleDescription('Обязательно. Меняется сам');

	await userEvent.keyboard('{Escape}');
	expect(button().element().getAttribute('aria-describedby')).toBe('note');
});

test('TP-5: описание сменилось, пока подсказка открыта', async () => {
	const field = (note: string) => <Tooltip content='Без пробелов'><Input aria-label='Код' aria-describedby={note}/></Tooltip>;
	const notes = (
		<>
			<span id='hint'>Шесть цифр.</span>
			<span id='error'>Неверный код.</span>
		</>
	);
	const screen = await render(<>{notes}{field('hint')}</>);
	const input = page.getByRole('textbox');

	await userEvent.tab();
	await expect.element(input).toHaveAccessibleDescription('Шесть цифр. Без пробелов');
	await screen.rerender(<>{notes}{field('error')}</>);
	await expect.element(input).toHaveAccessibleDescription('Неверный код. Без пробелов');

	await userEvent.keyboard('{Escape}');
	expect(input.element().getAttribute('aria-describedby')).toBe('error');
});

test('TP-5: у поля описание получает сам <input>', async () => {
	await render(<Tooltip content='Без пробелов'><Input aria-label='Код'/></Tooltip>);
	await userEvent.tab();
	await expect.element(tooltip()).toBeVisible();

	await expect.element(page.getByRole('textbox')).toHaveAccessibleDescription('Без пробелов');
});

test.each([null, undefined, false, ''])('TP-6: с content %j ничего не показывает', async (content) => {
	await render(example({ content }));
	await userEvent.hover(button());
	await pause(200);

	expect(tooltip().query()).toBeNull();
});

test('TP-7: на сенсорном экране открывает касание, закрывает касание мимо', async () => {
	await render(example());

	const touch = (element: Element, type: string) => {
		element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', relatedTarget: document.body }));
	};

	touch(button().element(), 'pointerover');
	touch(button().element(), 'pointerdown');
	touch(button().element(), 'pointerout');
	await expect.element(tooltip()).toBeVisible();
	await pause(200);
	expect(tooltip().query()).not.toBeNull();

	touch(document.body, 'pointerdown');
	await expect.poll(() => tooltip().query()).toBeNull();
});

test('TP-8: появляется над недоступной кнопкой', async () => {
	await render(<Tooltip content='Нет прав'><Button disabled>Статус</Button></Tooltip>);
	await userEvent.hover(button(), { force: true });

	await expect.element(tooltip()).toHaveTextContent('Нет прав');
});

test('не меняет раскладку: элемент остаётся участником flex', async () => {
	await render(
		<div style={{ display: 'flex', width: 300 }}>
			<Tooltip content='Меняется сам'><Button style={{ flex: 1 }}>Статус</Button></Tooltip>
		</div>
	);

	expect(button().element().getBoundingClientRect().width).toBe(300);
});

test('длинный текст переносится, в StrictMode работает', async () => {
	await render(<StrictMode>{example({ content: 'Очень длинный текст '.repeat(30) })}</StrictMode>);
	await userEvent.hover(button());
	await expect.element(tooltip()).toBeVisible();

	expect(tooltipBox().width).toBeLessThanOrEqual(360);
});
