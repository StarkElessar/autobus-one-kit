import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useState } from 'react';
import { expect, screen } from 'storybook/test';

import { Button, ButtonVariant } from '#components/button';
import { Field } from '#components/field';
import { Input } from '#components/input';

import { Window } from './index';

/** Кнопка, которая открывает окно: закрытого окна в разметке нет. */
function Opener({ children }: { children: (close: () => void) => ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);

	const close = () => {
		setIsOpen(false);
	};

	return (
		<>
			<Button
				onClick={() => {
					setIsOpen(true);
				}}
			>
				Открыть
			</Button>
			{isOpen && children(close)}
		</>
	);
}

const meta = {
	component: Window.Root,
	subcomponents: { 'Window.Content': Window.Content, 'Window.Actions': Window.Actions },
	args: {
		title: 'Новый рейс',
		width: 420,
		onClose: () => undefined,
		children: (
			<>
				<Window.Content>
					<Field.Root>
						<Field.Label>Маршрут</Field.Label>
						<Field.Control><Input autoFocus defaultValue='Минск - Брест'/></Field.Control>
					</Field.Root>
				</Window.Content>
				<Window.Actions>
					<Button>Отмена</Button>
					<Button variant={ButtonVariant.Primary}>Сохранить</Button>
				</Window.Actions>
			</>
		)
	},
	parameters: { screenshot: { play: true, selector: 'dialog' } },
	render: (args) => <Opener>{(close) => <Window.Root {...args} onClose={close}/>}</Opener>
} satisfies Meta<typeof Window.Root>;

export default meta;

type Story = StoryObj<typeof meta>;

const open: Story['play'] = async ({ canvas, userEvent }) => {
	await userEvent.click(canvas.getByRole('button'));
	await expect(screen.getByRole('dialog', { name: 'Новый рейс' })).toBeVisible();
};

export const Base: Story = { play: open };

/** Страница под окном затемнена и недоступна. */
export const Modal: Story = { args: { modal: true }, play: open };

/** Кнопка в шапке разворачивает окно на весь экран. Двойной клик по шапке делает это и без неё. */
export const Maximizable: Story = { args: { maximizable: true }, play: open };

/** Прокручивается содержимое, шапка и кнопки на месте. */
export const LongContent: Story = {
	play: open,
	args: {
		children: (
			<>
				<Window.Content>
					{Array.from({ length: 60 }, (_, index) => <p key={index}>Остановка {index + 1}</p>)}
				</Window.Content>
				<Window.Actions><Button variant={ButtonVariant.Primary}>Сохранить</Button></Window.Actions>
			</>
		)
	}
};

/** Второе окно рядом с основным: без `title` нет шапки, закрывает его страница. */
export const WithoutHeader: Story = {
	args: { title: undefined, 'aria-label': 'Подробности', children: <Window.Content>Остановки по пути</Window.Content> },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await expect(screen.getByRole('dialog', { name: 'Подробности' })).toBeVisible();
	}
};
