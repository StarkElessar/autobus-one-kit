import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties, useRef, useState } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { AutoComplete } from './index';

const streets = ['Лесная улица, 5', 'Луговая улица, 12', 'Садовая улица, 3', 'Лесной проезд, 8'];

const meta = {
	component: AutoComplete<string>,
	args: {
		'aria-label': 'Адрес',
		'items': streets,
		'onValueChange': fn(),
		'onItemSelect': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof AutoComplete<string>>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Значение это текст: подсказку можно взять, а можно написать своё. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('combobox'), 'лес');
		await userEvent.click(await screen.findByRole('option', { name: 'Лесная улица, 5' }));
		await expect(args.onValueChange).toHaveBeenLastCalledWith('Лесная улица, 5');
		await expect(args.onItemSelect).toHaveBeenCalledWith('Лесная улица, 5');
	}
};

/** Первая подсказка сама не отмечается, её отмечают стрелкой или мышью. */
export const OpenList: Story = {
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 110 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('combobox'), 'лес');
		await userEvent.keyboard('{ArrowDown}');
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};

/** Подсказки ищет страница. Пока их нет, нет и панели. */
export const ServerSearch: Story = {
	args: { placeholder: 'Например, лес' },
	render: function ServerSearch(args) {
		const [items, setItems] = useState<string[]>([]);
		const timerRef = useRef(0);

		return (
			<AutoComplete
				{...args}
				items={items}
				onSearchChange={(query) => {
					// ответ на прежний текст уже не нужен
					window.clearTimeout(timerRef.current);
					setItems([]);

					if (query) {
						timerRef.current = window.setTimeout(() => {
							setItems(streets.filter((street) => street.toLowerCase().includes(query.toLowerCase())));
						}, 400);
					}
				}}
			/>
		);
	}
};
