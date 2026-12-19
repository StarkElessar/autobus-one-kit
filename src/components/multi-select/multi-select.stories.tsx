import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties, useRef, useState } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { MultiSelect } from './index';

interface Manager {
	id: number;
	text: string;
	department: string;
}

const managers: Manager[] = [
	{ id: 1, text: 'Анна Белова', department: 'Продажи' },
	{ id: 2, text: 'Борис Громов', department: 'Продажи' },
	{ id: 3, text: 'Вера Дёмина', department: 'Продажи' },
	{ id: 4, text: 'Глеб Ершов', department: 'Логистика' },
	{ id: 5, text: 'Дарья Жукова', department: 'Логистика' },
	{ id: 6, text: 'Егор Зимин', department: 'Логистика' }
];

const meta = {
	component: MultiSelect<Manager>,
	args: {
		'aria-label': 'Менеджеры',
		'items': managers,
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof MultiSelect<Manager>>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Клик и Enter добавляют или убирают пункт, список остаётся открытым. */
export const Base: Story = {
	args: { defaultValue: [1, 4] },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.click(await screen.findByRole('option', { name: 'Вера Дёмина' }));
		await expect(args.onValueChange).toHaveBeenCalledWith([1, 4, 3], [managers[0], managers[3], managers[2]]);
		await expect(screen.getByRole('listbox')).toBeVisible();
	}
};

export const Empty: Story = {};

/** Выбрано больше трёх: вместо названий число. Порог меняет `maxVisible`. */
export const Many: Story = {
	args: { defaultValue: [1, 2, 3, 4] }
};

/** `withAll` ставит первым пункт «Все». Странице он приходит как `[-1]`. */
export const WithAll: Story = {
	args: { withAll: true, defaultValue: [-1], groupBy: ({ department }) => department },
	parameters: { box: { height: 290 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('option', { name: 'Все' })).toBeVisible();
	}
};

/** Плашка на каждый пункт, поле растёт вниз. Крестик убирает одну, Backspace все. */
export const Chips: Story = {
	args: { display: 'chips', defaultValue: [1, 2, 3, 4] }
};

export const Invalid: Story = {
	args: { defaultValue: [1], invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: [1, 2], disabled: true }
};

export const DisabledChips: Story = {
	args: { display: 'chips', defaultValue: [1, 2], disabled: true }
};

export const ReadOnly: Story = {
	args: { defaultValue: [1, 2], readOnly: true }
};

/** Список открыт, отмеченный стрелкой пункт подсвечен. */
export const OpenList: Story = {
	args: { defaultValue: [2, 3] },
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 220 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};

/** Ищет страница. Выбранное раньше остаётся, хотя в новом ответе его нет. */
export const ServerSearch: Story = {
	args: { defaultValue: [5], selectedItems: managers.slice(4, 5), display: 'chips' },
	parameters: { box: { height: 160 }, screenshot: { play: true } },
	render: function ServerSearch(args) {
		const [items, setItems] = useState<Manager[]>([]);
		const [loading, setLoading] = useState(false);
		const timerRef = useRef(0);

		return (
			<MultiSelect
				{...args}
				items={items}
				loading={loading}
				onSearchChange={(query) => {
					// ответ на прежний текст уже не нужен
					window.clearTimeout(timerRef.current);
					setItems([]);
					setLoading(query !== '');

					if (query) {
						timerRef.current = window.setTimeout(() => {
							setItems(managers.filter(({ text }) => text.toLowerCase().includes(query.toLowerCase())));
							setLoading(false);
						}, 400);
					}
				}}
			/>
		);
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('combobox'), 'анна');
		await userEvent.click(await screen.findByRole('option', { name: 'Анна Белова' }));
		await expect(canvas.getByText('Дарья Жукова')).toBeVisible();
	}
};
