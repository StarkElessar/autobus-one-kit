import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties, useRef, useState } from 'react';
import { expect, fn, screen, waitFor } from 'storybook/test';

import { Button } from '#components/button';
import { pencilIcon } from '#icons';

import { ComboBox } from './index';

interface Client {
	id: number;
	text: string;
	city: string;
}

const clients: Client[] = [
	{ id: 1, text: 'Альфа Тур', city: 'Москва' },
	{ id: 2, text: 'Балтика', city: 'Санкт-Петербург' },
	{ id: 3, text: 'Весёлые каникулы', city: 'Москва' },
	{ id: 4, text: 'Горизонт', city: 'Казань' },
	{ id: 5, text: 'Детский лагерь «Дальние берега», филиал на Чёрном море', city: 'Казань' },
	{ id: 6, text: 'Европа', city: 'Москва' }
];

const meta = {
	component: ComboBox<Client>,
	args: {
		'aria-label': 'Клиент',
		'items': clients,
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof ComboBox<Client>>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Набор текста ищет по вхождению, Enter выбирает отмеченный. Стёртый текст сбрасывает значение в `null`. */
export const Base: Story = {
	args: { defaultValue: 1 },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('combobox');

		await userEvent.clear(input);
		await userEvent.type(input, 'весел');
		await userEvent.keyboard('{Enter}');
		await expect(args.onValueChange).toHaveBeenLastCalledWith(3, clients[2]);
		await expect(input).toHaveValue('Весёлые каникулы');
	}
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: 1, invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: 1, disabled: true }
};

export const ReadOnly: Story = {
	args: { defaultValue: 1, readOnly: true }
};

/** Список открыт на выбранном пункте, под ним отмеченный стрелкой. */
export const OpenList: Story = {
	args: { defaultValue: 4 },
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 250 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.keyboard('{ArrowDown}');
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};

/** `groupBy` возвращает название группы. Заголовок текущей группы закреплён сверху. */
export const Groups: Story = {
	args: { groupBy: ({ city }) => city, defaultValue: 2 },
	parameters: { box: { height: 290 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByText('Казань')).toBeVisible();
	}
};

const statuses = [
	{ id: 'new', text: 'Новая', color: '#fff2cc' },
	{ id: 'paid', text: 'Оплачена', color: '#d5f5d5' },
	{ id: 'canceled', text: 'Отменена', color: '#f8d7da' }
];

/** Вид пункта меняет `renderItem`, фон поля страница задаёт через `style`. */
export const Colors: Story = {
	parameters: { box: { height: 150 }, screenshot: { play: true } },
	render: function Colors() {
		const [status, setStatus] = useState<string | null>('paid');

		return (
			<ComboBox
				aria-label='Статус'
				items={statuses}
				value={status}
				onValueChange={setStatus}
				style={{ backgroundColor: statuses.find(({ id }) => id === status)?.color }}
				renderItem={({ text, color }) => (
					<>
						<span style={{ inlineSize: 12, blockSize: 12, border: '1px solid', backgroundColor: color }}/>
						{text}
					</>
				)}
			/>
		);
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};

const cities = ['Москва', 'Санкт-Петербург', 'Казань'].map((text) => ({ id: text, text }));

/** Каскад собирает страница: клиент недоступен, пока не выбран город, и сбрасывается вместе с ним. Единственный выбирается сам. */
export const Cascade: Story = {
	render: function Cascade() {
		const [city, setCity] = useState<string | null>(null);
		const [client, setClient] = useState<number | null>(null);

		return (
			<div style={{ display: 'grid', gap: 8 }}>
				<ComboBox
					aria-label='Город'
					placeholder='Город'
					items={cities}
					value={city}
					onValueChange={(next) => {
						setCity(next);
						setClient(null);
					}}
				/>
				<ComboBox
					aria-label='Клиент'
					placeholder='Клиент'
					autoSelectSingle
					disabled={city === null}
					items={clients.filter((item) => item.city === city)}
					value={client}
					onValueChange={setClient}
				/>
			</div>
		);
	},
	play: async ({ canvas, userEvent }) => {
		await expect(canvas.getByRole('combobox', { name: 'Клиент' })).toBeDisabled();
		await userEvent.type(canvas.getByRole('combobox', { name: 'Город' }), 'санкт{Enter}');
		await expect(canvas.getByRole('combobox', { name: 'Клиент' })).toHaveValue('Балтика');
	}
};

/** Рядом стоит кнопка перехода на карточку выбранного. */
export const WithButton: Story = {
	render: function WithButton(args) {
		const [client, setClient] = useState<number | null>(1);

		return (
			<div style={{ display: 'flex', gap: 4 }}>
				<ComboBox {...args} value={client} onValueChange={setClient}/>
				<Button icon={pencilIcon} aria-label='Открыть карточку' disabled={client === null}/>
			</div>
		);
	}
};

/** Ищет страница: `onSearchChange` приходит с третьей буквы, на время запроса страница ставит `loading`. */
export const ServerSearch: Story = {
	parameters: { box: { height: 130 }, screenshot: { play: true } },
	render: function ServerSearch(args) {
		const [items, setItems] = useState<Client[]>([]);
		const [loading, setLoading] = useState(false);
		const timerRef = useRef(0);

		return (
			<ComboBox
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
							setItems(clients.filter(({ text }) => text.toLowerCase().includes(query.toLowerCase())));
							setLoading(false);
						}, 400);
					}
				}}
			/>
		);
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('combobox'), 'гор');
		await waitFor(() => expect(screen.getByRole('option', { name: 'Горизонт' })).toBeVisible());
	}
};
