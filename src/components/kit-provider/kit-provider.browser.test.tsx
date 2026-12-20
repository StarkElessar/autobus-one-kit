import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { useTranslate } from '#internal/kit-context';

import { KitProvider } from './kit-provider';

const messages = { noData: { en: 'Empty' } };

function Probe({ onRender }: { onRender?: () => void }) {
	const translate = useTranslate();

	onRender?.();

	return <span data-testid='probe'>{translate('noData')}</span>;
}

test('без провайдера текст русский', async () => {
	await render(<Probe/>);

	await expect.element(page.getByTestId('probe')).toHaveTextContent('Нет данных');
});

test('провайдер без настроек оставляет русские тексты', async () => {
	await render(<KitProvider><Probe/></KitProvider>);

	await expect.element(page.getByTestId('probe')).toHaveTextContent('Нет данных');
});

test('английский есть в ките', async () => {
	await render(<KitProvider locale='en'><Probe/></KitProvider>);

	await expect.element(page.getByTestId('probe')).toHaveTextContent('No data');
});

test('словари накладываются по порядку', async () => {
	const site = { noData: { en: 'No orders' } };
	const screen = await render(<KitProvider locale='en' messages={[messages, site]}><Probe/></KitProvider>);
	await expect.element(page.getByTestId('probe')).toHaveTextContent('No orders');

	await screen.rerender(<KitProvider locale='en' messages={[site, messages]}><Probe/></KitProvider>);
	await expect.element(page.getByTestId('probe')).toHaveTextContent('Empty');
});

test('список словарей, созданный в разметке, не трогает компоненты внутри', async () => {
	const onRender = vi.fn();
	const probe = <Probe onRender={onRender}/>;
	const screen = await render(<KitProvider messages={[messages]}>{probe}</KitProvider>);
	onRender.mockClear();

	await screen.rerender(<KitProvider messages={[messages]}>{probe}</KitProvider>);
	expect(onRender).not.toHaveBeenCalled();
});

test('смена locale обновляет текст, недостающий язык показывается по-русски', async () => {
	const screen = await render(<KitProvider locale='en' messages={messages}><Probe/></KitProvider>);
	const element = page.getByTestId('probe').element();
	expect(element.textContent).toBe('Empty');

	await screen.rerender(<KitProvider locale='tr' messages={messages}><Probe/></KitProvider>);
	expect(element.textContent).toBe('Нет данных');
	expect(element.isConnected).toBe(true);
});

test('новый словарь обновляет текст', async () => {
	const screen = await render(<KitProvider locale='en' messages={messages}><Probe/></KitProvider>);

	await screen.rerender(<KitProvider locale='en' messages={{ noData: { en: 'Nothing' } }}><Probe/></KitProvider>);
	await expect.element(page.getByTestId('probe')).toHaveTextContent('Nothing');
});

test.for([
	{ name: 'без настроек', settings: {} },
	{ name: 'с тем же языком и словарём', settings: { locale: 'en', messages, labelTag: 'div' as const } }
])('перерисовка провайдера $name не трогает компоненты внутри', async ({ settings }) => {
	const onRender = vi.fn();
	const probe = <Probe onRender={onRender}/>;
	const screen = await render(<KitProvider {...settings}>{probe}</KitProvider>);
	onRender.mockClear();

	await screen.rerender(<KitProvider {...settings}>{probe}</KitProvider>);
	expect(onRender).not.toHaveBeenCalled();
});

test('знаки чисел, созданные в разметке, не трогают компоненты внутри', async () => {
	const onRender = vi.fn();
	const probe = <Probe onRender={onRender}/>;
	const screen = await render(<KitProvider numberFormat={{ group: ',', decimal: '.' }}>{probe}</KitProvider>);
	onRender.mockClear();

	await screen.rerender(<KitProvider numberFormat={{ group: ',', decimal: '.' }}>{probe}</KitProvider>);
	expect(onRender).not.toHaveBeenCalled();
});
