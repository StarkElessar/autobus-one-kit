import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen } from 'storybook/test';

import { Button } from '#components/button';
import { KitProvider } from '#components/kit-provider';

import { type AlertOptions, DialogIcon, showAlert, showChoice, showConfirm } from './index';

interface ExampleProps extends AlertOptions {
	kind: 'alert' | 'confirm' | 'choice';
}

/** Кнопка зовёт функцию и показывает, чем она завершилась. */
function Example({ kind, ...options }: ExampleProps) {
	const [answer, setAnswer] = useState('');

	const ask = async () => {
		const choices = [{ value: 'act', text: 'Акт' }, { value: 'bill', text: 'Счёт' }, { value: 'contract', text: 'Договор' }];

		const result = await {
			alert: () => showAlert(options),
			confirm: () => showConfirm({ ...options, confirmText: 'Удалить', focusCancel: true }),
			choice: () => showChoice({ ...options, choices })
		}[kind]();

		setAnswer(String(result));
	};

	return (
		<KitProvider>
			<Button onClick={() => void ask()}>Спросить</Button>
			<output>{answer}</output>
		</KitProvider>
	);
}

const meta = {
	component: Example,
	args: { kind: 'alert', title: 'Внимание', content: 'Выберите строку', icon: DialogIcon.Warning },
	argTypes: { icon: { control: 'select', options: Object.values(DialogIcon) } },
	parameters: { screenshot: { play: true, selector: 'dialog' } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await expect(await screen.findByRole('alertdialog')).toBeVisible();
	}
} satisfies Meta<typeof Example>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `showAlert`: одна кнопка. */
export const Alert: Story = {};

/** `showConfirm`: вернёт `true` только по кнопке подтверждения. Фокус на отмене: удалённое не вернуть. */
export const Confirm: Story = {
	args: { kind: 'confirm', title: 'Удалить запись?', content: 'Вернуть её будет нельзя', icon: DialogIcon.Question }
};

/** `showChoice`: вернёт `value` нажатой кнопки или `null`. */
export const Choice: Story = {
	args: { kind: 'choice', title: 'Что создать?', content: undefined, icon: undefined }
};

export const Success: Story = { args: { title: 'Готово', content: 'Рейс создан', icon: DialogIcon.Success } };

export const Error: Story = { args: { title: 'Ошибка', content: 'Нет связи с сервером', icon: DialogIcon.Error } };

export const Info: Story = { args: { title: 'Новая версия', content: 'Обновите страницу', icon: DialogIcon.Info } };
