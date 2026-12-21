import '#styles/tokens.css';

import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme } from '#storybook/themes';

import { Checkbox } from '../checkbox';
import { Slider } from '../slider';

import { ListView, type ListViewProps } from '.';

interface Item {
	id: number;
	name: string;
}

const firstItem: Item = { id: 1, name: 'Первая' };
const secondItem: Item = { id: 2, name: 'Вторая' };
const thirdItem: Item = { id: 3, name: 'Третья' };
const fourthItem: Item = { id: 4, name: 'Четвёртая' };
const items: Item[] = [firstItem, secondItem, thirdItem, fourthItem];
const manyItems: Item[] = Array.from({ length: 20 }, (_, index) => ({
	id: index + 1,
	name: `Запись ${String(index + 1)}`
}));

const getItemKey = (item: Item) => item.id;
const renderName = (item: Item) => <span>{item.name}</span>;
const renderInputItem = (item: Item) => (
	<>
		<span>{item.name}</span>
		<input aria-label={`Поле ${item.name}`}/>
	</>
);
const renderControls = (item: Item) => (
	<>
		<span>{item.name}</span>
		<button type='button'>Кнопка {item.name}</button>
		<input aria-label={`Поле ${item.name}`}/>
	</>
);
const renderRow = (item: Item) => <span style={{ display: 'block', height: 40 }}>{item.name}</span>;
const renderCheckboxItem = (item: Item) => (
	<>
		<span>{item.name}</span>
		<Checkbox>Подпись {item.name}</Checkbox>
	</>
);
const renderSliderItem = (item: Item) => (
	<>
		<span>{item.name}</span>
		<Slider aria-label={`Громкость ${item.name}`}/>
	</>
);

const list = (props: Partial<ListViewProps<Item>> = {}) => (
	<ListView
		data-testid='list'
		items={items}
		getKey={getItemKey}
		renderItem={renderName}
		{...props}
	/>
);

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const root = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-testid="list"]');

	if (!element) {
		throw new Error('Корень списка не найден');
	}

	return element;
};

const content = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-list-view-content]');

	if (!element) {
		throw new Error('Область записей не найдена');
	}

	return element;
};

const itemElements = (container: ParentNode = document) =>
	[...container.querySelectorAll<HTMLElement>('[data-list-view-item]')];

const itemByKey = (key: number, container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>(
		`[data-list-view-item][data-key="${String(key)}"]`
	);

	if (!element) {
		throw new Error(`Запись ${String(key)} не найдена`);
	}

	return element;
};

const itemNames = (container: ParentNode = document) =>
	itemElements(container).map((element) => element.textContent.trim());

const inputOf = (key: number) => {
	const input = itemByKey(key).querySelector('input');

	if (!(input instanceof HTMLInputElement)) {
		throw new Error('Поле не найдено');
	}

	return input;
};

const buttonOf = (key: number) => {
	const button = itemByKey(key).querySelector('button');

	if (!(button instanceof HTMLButtonElement)) {
		throw new Error('Кнопка не найдена');
	}

	return button;
};

const sliderHandleOf = (key: number) => {
	const handle = itemByKey(key).querySelector<HTMLElement>('[role="slider"]');

	if (!handle) {
		throw new Error('Бегунок не найден');
	}

	return handle;
};

const isSelected = (element: HTMLElement) =>
	element.hasAttribute('data-selected') || element.getAttribute('aria-selected') === 'true';

const selectedKeys = (container: ParentNode = document) =>
	itemElements(container)
		.filter(isSelected)
		.map((element) => element.getAttribute('data-key'));

const centerOf = (element: Element) => {
	const rect = element.getBoundingClientRect();

	return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

const clickAt = async (element: Element) => {
	const { x, y } = centerOf(element);

	await userEvent.pointer({ keys: '[MouseLeft]', coords: { x, y } });
};

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('LV-1: записи идут в порядке items, у каждой data-key равен String(id)', async () => {
	await render(list());
	expect(itemNames()).toEqual(['Первая', 'Вторая', 'Третья', 'Четвёртая']);
	expect(itemElements().map((element) => element.getAttribute('data-key'))).toEqual(['1', '2', '3', '4']);
});

test('LV-1: после rerender запись на другом месте сохраняет input и введённый текст', async () => {
	const view = (listItems: readonly Item[]) => (
		<ListView
			data-testid='list'
			items={listItems}
			getKey={getItemKey}
			renderItem={renderInputItem}
		/>
	);
	const { rerender } = await render(view(items));
	const input = inputOf(1);

	await userEvent.type(input, 'абв');
	expect(input.value).toBe('абв');
	await rerender(view([secondItem, firstItem, thirdItem, fourthItem]));
	expect(itemNames()).toEqual(['Вторая', 'Первая', 'Третья', 'Четвёртая']);
	expect(inputOf(1)).toBe(input);
	expect(inputOf(1).value).toBe('абв');
});

test('LV-2: без записей и загрузки показан встроенный текст пустого списка', async () => {
	await render(list({ items: [] }));
	const empty = document.querySelector<HTMLElement>('[data-list-view-empty]');

	expect(empty).not.toBeNull();
	expect(empty?.textContent.trim()).toBe('Нет записей для отображения');
});

test('LV-2: emptyText с разметкой показывает кнопку и вызывает её onClick', async () => {
	const onRetry = vi.fn();

	await render(list({
		items: [],
		emptyText: <span>Ошибка <button type='button' onClick={onRetry}>Повторить</button></span>
	}));
	const empty = document.querySelector<HTMLElement>('[data-list-view-empty]');
	const retry = page.getByRole('button', { name: 'Повторить' });

	expect(empty?.textContent).toContain('Ошибка');
	await expect.element(retry).toBeVisible();
	await userEvent.click(retry.element());
	expect(onRetry).toHaveBeenCalledOnce();
});

test('LV-3: под загрузкой записи на месте, статус и aria-busy, область inert, клик не выбирает', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, loading: true, onSelectedKeyChange }));
	expect(itemNames()).toEqual(['Первая', 'Вторая', 'Третья', 'Четвёртая']);
	await expect.element(page.getByRole('status', { name: 'Загрузка…' })).toBeInTheDocument();
	expect(root().getAttribute('aria-busy')).toBe('true');
	expect(content().hasAttribute('inert')).toBe(true);

	await clickAt(itemByKey(2));
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-3: при пустых записях и загрузке текста пустого списка нет, статус есть', async () => {
	await render(list({ items: [], loading: true }));
	expect(document.querySelector('[data-list-view-empty]')).toBeNull();
	await expect.element(page.getByRole('status', { name: 'Загрузка…' })).toBeInTheDocument();
	expect(root().getAttribute('aria-busy')).toBe('true');
});

test('LV-3: после загрузки фокус возвращается на запись', async () => {
	const view = (loading: boolean) => (
		<ListView
			data-testid='list'
			items={items}
			getKey={getItemKey}
			renderItem={renderName}
			selectable
			loading={loading}
		/>
	);
	const { rerender } = await render(view(false));
	const record = itemByKey(1);

	record.focus();
	expect(document.activeElement).toBe(record);
	await rerender(view(true));
	await frames();
	await rerender(view(false));
	await expect.poll(() => document.activeElement).toBe(record);
});

test('LV-4: при ограниченной высоте прокручиваются записи, подвал остаётся внутри корня', async () => {
	await render(
		<ListView
			data-testid='list'
			items={manyItems}
			getKey={getItemKey}
			renderItem={renderRow}
			style={{ maxHeight: 120 }}
			footer={<div data-testid='footer'>Подвал</div>}
		/>
	);
	const area = content();
	const rootRect = root().getBoundingClientRect();
	const footer = page.getByTestId('footer');

	expect(area.scrollHeight).toBeGreaterThan(area.clientHeight);
	await expect.element(footer).toBeVisible();
	const footerRect = footer.element().getBoundingClientRect();

	expect(footerRect.bottom).toBeLessThanOrEqual(rootRect.bottom + 1);
	expect(footerRect.top).toBeGreaterThanOrEqual(rootRect.top);
});

test('LV-5: footer идёт после области записей и вне её', async () => {
	await render(list({ footer: <div data-testid='footer'>Подвал</div> }));
	const area = content();
	const footer = page.getByTestId('footer').element();

	expect(area.contains(footer)).toBe(false);
	expect(area.compareDocumentPosition(footer)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

test('LV-6: клик по второй выбирает её, повторный клик не зовёт обработчик', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, onSelectedKeyChange }));
	const record = itemByKey(2);

	expect(selectedKeys()).toEqual([]);
	await userEvent.click(record);
	expect(record.getAttribute('aria-selected')).toBe('true');
	expect(record.hasAttribute('data-selected')).toBe(true);
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, secondItem);

	await userEvent.click(record);
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(selectedKeys()).toEqual(['2']);
});

test('LV-6: клик по кнопке и полю внутри третьей записи выбор не меняет', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({
		selectable: true,
		defaultSelectedKey: 2,
		renderItem: renderControls,
		onSelectedKeyChange
	}));

	await userEvent.click(buttonOf(3));
	await userEvent.click(inputOf(3));
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-6: управляемый selectedKey не меняется без обновления страницей', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, selectedKey: 1, onSelectedKeyChange }));
	await userEvent.click(itemByKey(2));
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, secondItem);
	expect(selectedKeys()).toEqual(['1']);
});

test('LV-6: без selectable клик не выбирает, роли list и listitem', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ onSelectedKeyChange }));
	expect(itemElements()).toHaveLength(4);
	expect(content().getAttribute('role')).toBe('list');
	expect(itemElements().every((element) => element.getAttribute('role') === 'listitem')).toBe(true);
	await userEvent.click(itemByKey(2));
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-6: с selectable роли listbox и option', async () => {
	await render(list({ selectable: true }));
	expect(content().getAttribute('role')).toBe('listbox');
	expect(itemElements().every((element) => element.getAttribute('role') === 'option')).toBe(true);
});

test('LV-7: Tab фокусирует первую запись без выбора, у остальных tabIndex -1', async () => {
	await render(list({ selectable: true }));
	expect(itemByKey(1).tabIndex).toBe(0);
	expect(itemElements().slice(1).map((element) => element.tabIndex)).toEqual([-1, -1, -1]);
	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual([]);
});

test('LV-7: стрелки переводят фокус и выбирают вперёд и назад', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, onSelectedKeyChange }));
	await userEvent.tab();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(2));
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, secondItem);
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(3));
	expect(selectedKeys()).toEqual(['3']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(3, thirdItem);
	await userEvent.keyboard('{ArrowUp}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(2));
	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(2, secondItem);
	await userEvent.keyboard('{ArrowLeft}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual(['1']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(1, firstItem);
});

test('LV-7: End и Home переводят к последней и первой, на первой ArrowUp ничего не делает', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, onSelectedKeyChange }));
	await userEvent.tab();
	await userEvent.keyboard('{ArrowUp}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{End}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(4));
	expect(selectedKeys()).toEqual(['4']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(4, fourthItem);

	await userEvent.keyboard('{Home}');
	await frames();
	expect(document.activeElement).toBe(itemByKey(1));
	expect(selectedKeys()).toEqual(['1']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(1, firstItem);
});

test('LV-7: Tab приходит на выбранную третью запись', async () => {
	await render(list({ selectable: true, defaultSelectedKey: 3 }));
	expect(itemByKey(3).tabIndex).toBe(0);
	expect(itemByKey(1).tabIndex).toBe(-1);
	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(3));
	expect(selectedKeys()).toEqual(['3']);
});

test('LV-7: End в области с maxHeight 80 прокручивает к последней записи', async () => {
	await render(
		<ListView
			data-testid='list'
			items={manyItems}
			getKey={getItemKey}
			renderItem={renderRow}
			selectable
			style={{ maxHeight: 80 }}
		/>
	);
	const area = content();
	const last = itemByKey(20);

	itemByKey(1).focus();
	await userEvent.keyboard('{End}');
	await frames();
	const areaRect = area.getBoundingClientRect();
	const lastRect = last.getBoundingClientRect();

	expect(area.scrollTop).toBeGreaterThan(0);
	expect(lastRect.top).toBeGreaterThanOrEqual(areaRect.top - 1);
	expect(lastRect.bottom).toBeLessThanOrEqual(areaRect.bottom + 1);
	expect(document.activeElement).toBe(last);
});

test('LV-7: ArrowDown в поле внутри записи не меняет выбор', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({
		selectable: true,
		defaultSelectedKey: 1,
		renderItem: renderInputItem,
		onSelectedKeyChange
	}));
	const input = inputOf(1);

	input.focus();
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(selectedKeys()).toEqual(['1']);
	expect(document.activeElement).toBe(input);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-7: обработанная стрелка отменяет действие браузера по умолчанию', async () => {
	await render(list({ selectable: true }));
	const first = itemByKey(1);
	const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });

	first.focus();
	first.dispatchEvent(event);
	expect(event.defaultPrevented).toBe(true);
});

test('LV-7: без selectable у записей нет атрибута tabindex', async () => {
	await render(list());
	expect(itemElements().every((element) => !element.hasAttribute('tabindex'))).toBe(true);
});

test('LV-8: пропавшая выбранная запись снимает выбор и зовёт обработчик', async () => {
	const onSelectedKeyChange = vi.fn();
	const view = (listItems: readonly Item[]) => (
		<ListView
			data-testid='list'
			items={listItems}
			getKey={getItemKey}
			renderItem={renderName}
			selectable
			defaultSelectedKey={2}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);
	const { rerender } = await render(view(items));

	expect(selectedKeys()).toEqual(['2']);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
	await rerender(view([firstItem, thirdItem, fourthItem]));
	await frames();
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(null, null);
	expect(selectedKeys()).toEqual([]);
});

test('LV-8: управляемый selectedKey зовёт обработчик один раз на исчезновение', async () => {
	const onSelectedKeyChange = vi.fn();
	const remaining = [firstItem, thirdItem, fourthItem];
	const view = (listItems: readonly Item[]) => (
		<ListView
			data-testid='list'
			items={listItems}
			getKey={getItemKey}
			renderItem={renderName}
			selectable
			selectedKey={2}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);
	const { rerender } = await render(view(items));

	expect(selectedKeys()).toEqual(['2']);
	await rerender(view(remaining));
	await frames();
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(null, null);
	expect(selectedKeys()).toEqual([]);
	await rerender(view(remaining));
	await frames();
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
});

test('LV-8: во время загрузки выбор не снимается, после загрузки снимается', async () => {
	const onSelectedKeyChange = vi.fn();
	const remaining = [firstItem, thirdItem, fourthItem];
	const view = (listItems: readonly Item[], loading: boolean) => (
		<ListView
			data-testid='list'
			items={listItems}
			getKey={getItemKey}
			renderItem={renderName}
			selectable
			defaultSelectedKey={2}
			loading={loading}
			onSelectedKeyChange={onSelectedKeyChange}
		/>
	);
	const { rerender } = await render(view(items, false));

	await rerender(view(remaining, true));
	await frames();
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
	await rerender(view(remaining, false));
	await frames();
	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(null, null);
	expect(selectedKeys()).toEqual([]);
});

test('LV-9: disabled не даёт выбрать кликом, записи вне Tab, корень с data-disabled', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, disabled: true, onSelectedKeyChange }));
	expect(root().hasAttribute('data-disabled')).toBe(true);
	expect(content().getAttribute('aria-disabled')).toBe('true');
	expect(itemElements().map((element) => element.tabIndex)).toEqual([-1, -1, -1, -1]);
	await clickAt(itemByKey(2));
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-8: пропавшая запись вернулась, но выбор не восстанавливается', async () => {
	const view = (listItems: readonly Item[]) => (
		<ListView items={listItems} getKey={getItemKey} renderItem={renderName} selectable defaultSelectedKey={2}/>
	);
	const { rerender } = await render(view(items));

	await rerender(view([firstItem, thirdItem]));
	await frames();
	await rerender(view(items));
	await frames();

	expect(selectedKeys()).toEqual([]);
});

test('LV-8: страница перерисовывается с новыми функциями и массивом, о пропаже сообщается один раз', async () => {
	const onSelectedKeyChange = vi.fn();
	const view = () => (
		<ListView
			items={[firstItem, thirdItem]}
			getKey={(item) => item.id}
			renderItem={(item) => <span>{item.name}</span>}
			selectable
			selectedKey={2}
			onSelectedKeyChange={(key, item) => {
				onSelectedKeyChange(key, item);
			}}
		/>
	);
	const { rerender } = await render(view());

	await frames();
	await rerender(view());
	await frames();
	await rerender(view());
	await frames();

	expect(onSelectedKeyChange).toHaveBeenCalledOnce();
});

test('LV-6: список внутри подписи: клик по записи выбирает её', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(<label>{list({ selectable: true, onSelectedKeyChange })}</label>);
	await userEvent.click(itemByKey(2));

	expect(onSelectedKeyChange).toHaveBeenCalledWith(2, secondItem);
});

test('LV-7: Home на первой записи без выбора ничего не выбирает', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ selectable: true, onSelectedKeyChange }));
	await userEvent.keyboard('{Tab}');
	await userEvent.keyboard('{Home}');

	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-6: клик по подписи Checkbox внутри записи переключает флажок и не выбирает запись', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({
		selectable: true,
		renderItem: renderCheckboxItem,
		onSelectedKeyChange
	}));
	await page.getByText(`Подпись ${secondItem.name}`).click();

	expect(inputOf(2).checked).toBe(true);
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-7: ArrowRight на бегунке Slider внутри записи меняет значение и не меняет выбор', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({
		selectable: true,
		defaultSelectedKey: 1,
		renderItem: renderSliderItem,
		onSelectedKeyChange
	}));
	const handle = sliderHandleOf(1);

	handle.focus();
	expect(document.activeElement).toBe(handle);
	await userEvent.keyboard('{ArrowRight}');
	await frames();
	await expect.poll(() => handle.getAttribute('aria-valuenow')).toBe('1');
	expect(selectedKeys()).toEqual(['1']);
	expect(document.activeElement).toBe(handle);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-9: список внутри выключенного fieldset не выбирает кликом и стрелками', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(<fieldset disabled>{list({ selectable: true, onSelectedKeyChange })}</fieldset>);
	await userEvent.click(itemByKey(2));
	expect(selectedKeys()).toEqual([]);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();

	const first = itemByKey(1);

	first.focus();
	expect(document.activeElement).toBe(first);
	await userEvent.keyboard('{ArrowDown}');
	await frames();
	expect(selectedKeys()).toEqual([]);
	expect(document.activeElement).toBe(first);
	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-7: пробел на единственной записи после Tab выбирает её', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ items: [firstItem], selectable: true, onSelectedKeyChange }));
	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(1));
	await userEvent.keyboard(' ');
	expect(selectedKeys()).toEqual(['1']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(1, firstItem);
});

test('LV-7: Enter на первой записи после Tab выбирает её', async () => {
	const onSelectedKeyChange = vi.fn();

	await render(list({ items: [firstItem, secondItem], selectable: true, onSelectedKeyChange }));
	await userEvent.tab();
	expect(document.activeElement).toBe(itemByKey(1));
	await userEvent.keyboard('{Enter}');
	expect(selectedKeys()).toEqual(['1']);
	expect(onSelectedKeyChange).toHaveBeenLastCalledWith(1, firstItem);
});

test('LV-6: aria-label из props попадает на область записей', async () => {
	await render(list({ selectable: true, 'aria-label': 'Каталог' }));
	await expect.element(page.getByRole('listbox', { name: 'Каталог' })).toBeInTheDocument();
	expect(content().getAttribute('aria-label')).toBe('Каталог');
	expect(root().hasAttribute('aria-label')).toBe(false);
});

test('LV-6: aria-labelledby из props попадает на область записей', async () => {
	await render(
		<>
			<span id='catalog-title'>Каталог</span>
			{list({ selectable: true, 'aria-labelledby': 'catalog-title' })}
		</>
	);
	await expect.element(page.getByRole('listbox', { name: 'Каталог' })).toBeInTheDocument();
	expect(content().getAttribute('aria-labelledby')).toBe('catalog-title');
	expect(root().hasAttribute('aria-labelledby')).toBe(false);
});

test('LV-6: контрол страницы без роли отменил клик через preventDefault: запись не выбирается', async () => {
	const onSelectedKeyChange = vi.fn();
	await render(list({
		selectable: true,
		onSelectedKeyChange,
		renderItem: (item: Item) => (
			<span
				data-testid={`own-${String(item.id)}`}
				onClick={(event) => {
					event.preventDefault();
				}}
			>{item.name}</span>
		)
	}));
	await userEvent.click(page.getByTestId('own-2'));

	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});

test('LV-7: контрол страницы без роли отменил стрелку через preventDefault: выбор и фокус не меняются', async () => {
	const onSelectedKeyChange = vi.fn();
	await render(list({
		selectable: true,
		onSelectedKeyChange,
		renderItem: (item: Item) => (
			<span
				data-testid={`own-${String(item.id)}`}
				tabIndex={0}
				onKeyDown={(event) => {
					event.preventDefault();
				}}
			>
				{item.name}
			</span>
		)
	}));
	const own = page.getByTestId('own-1').element() as HTMLElement;

	own.focus();
	await userEvent.keyboard('{ArrowDown}');

	expect(onSelectedKeyChange).not.toHaveBeenCalled();
	expect(document.activeElement).toBe(own);
});

test('LV-6: кнопка страницы с role button без preventDefault: клик по ней запись не выбирает', async () => {
	const onSelectedKeyChange = vi.fn();
	await render(list({
		selectable: true,
		onSelectedKeyChange,
		renderItem: (item: Item) => (
			<span role='button' tabIndex={0} data-testid={`own-${String(item.id)}`}>{item.name}</span>
		)
	}));
	await userEvent.click(page.getByTestId('own-2'));

	expect(onSelectedKeyChange).not.toHaveBeenCalled();
});
