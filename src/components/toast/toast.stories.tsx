import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { expect, screen } from 'storybook/test';

import { Button } from '#components/button';
import { KitProvider } from '#components/kit-provider';

import { showToast, ToastKind, type ToastOptions } from './index';

/** Кнопка показывает ещё одно уведомление. Первые четыре уже на экране. */
function Example(options: ToastOptions) {
	useEffect(() => {
		const closers = [
			showToast({ kind: ToastKind.Success, content: 'Рейс сохранён', duration: null }),
			showToast({ kind: ToastKind.Error, content: 'Нет связи с сервером', duration: null }),
			showToast({ kind: ToastKind.Warning, content: 'У заявки нет телефона, смс не уйдёт', duration: null }),
			showToast({ kind: ToastKind.Info, content: <>Создан <a href='#bill'>счёт 7</a></>, duration: null })
		];

		return () => {
			for (const close of closers) {
				close();
			}
		};
	}, []);

	return (
		<KitProvider>
			<Button
				onClick={() => {
					showToast(options);
				}}
			>
				Показать
			</Button>
		</KitProvider>
	);
}

const meta = {
	component: Example,
	args: { kind: ToastKind.Success, content: 'Сохранено', duration: 5000 },
	argTypes: { kind: { control: 'select', options: Object.values(ToastKind) } }
} satisfies Meta<typeof Example>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	parameters: { screenshot: { play: true, selector: '[aria-live="polite"]' } },
	play: async () => {
		await expect(await screen.findByText('Рейс сохранён')).toBeVisible();
	}
};
