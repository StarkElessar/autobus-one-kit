import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';

import { Button } from '#components/button';
import { KitProvider } from '#components/kit-provider';

import { NumericInput, type NumericInputProps } from './index';

const meta = {
	component: NumericInput,
	args: { onValueChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof NumericInput>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Целое число: пробелы между тысячами появляются во время набора, наружу число уходит при уходе с поля. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '1234567');
		await expect(args.onValueChange).not.toHaveBeenCalled();
		await userEvent.tab();
		await expect(args.onValueChange).toHaveBeenCalledWith(1234567);
	}
};

/** Сумма: точка становится запятой, после ухода копейки дописываются до двух знаков. Минус не вводится. */
export const Money: Story = {
	args: { decimals: 2, min: 0, defaultValue: 1234.5 },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('textbox');

		await userEvent.clear(input);
		await userEvent.type(input, '98765.4');
		await userEvent.tab();
		await expect(input).toHaveValue('98\u00a0765,40');
		await expect(args.onValueChange).toHaveBeenLastCalledWith(98765.4);
	}
};

/** Знак процента стоит за числом и во время набора. Стрелки вверх и вниз меняют число на 5. */
export const Percent: Story = {
	args: { min: 0, max: 100, step: 5, suffix: ' %', defaultValue: 15 },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('textbox');

		await userEvent.click(input);
		await userEvent.keyboard('{ArrowUp}{Enter}');
		await expect(input).toHaveValue('20 %');
		await expect(args.onValueChange).toHaveBeenLastCalledWith(20);
	}
};

/** Другие знаки для всего приложения задают в `KitProvider`. */
export const EnglishFormat: Story = {
	args: { decimals: 2, defaultValue: 1234567.5 },
	decorators: [(Story) => <KitProvider numberFormat={{ group: ',', decimal: '.' }}><Story/></KitProvider>]
};

/** Год показан без пробелов. */
export const Year: Story = {
	args: { defaultValue: 2026, grouping: false }
};

/** Число за границей становится границей, когда с поля ушли. */
export const Limits: Story = {
	args: { min: 10, max: 100 },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '150');
		await userEvent.tab();
		await expect(args.onValueChange).toHaveBeenCalledWith(100);
	}
};

function PriceForm({ onValueChange, ...props }: NumericInputProps) {
	const [price, setPrice] = useState<number | null>(1200);
	const [sent, setSent] = useState('ничего');

	return (
		<form
			style={{ display: 'grid', gap: 8 }}
			onSubmit={(event) => {
				event.preventDefault();
				setSent(String(price));
			}}
		>
			<NumericInput
				{...props}
				value={price}
				onValueChange={(next) => {
					setPrice(next);
					onValueChange?.(next);
				}}
			/>
			<Button type='submit'>Сохранить</Button>
			<output>Отправлено: {sent}</output>
		</form>
	);
}

/** Форма отправляет новое число и по Enter, и по кнопке: поле фиксирует его раньше. */
export const InForm: Story = {
	args: { decimals: 2 },
	render: (args) => <PriceForm {...args}/>,
	play: async ({ canvas, userEvent }) => {
		const input = canvas.getByRole('textbox');

		await userEvent.clear(input);
		await userEvent.type(input, '150{Enter}');
		await expect(canvas.getByRole('status')).toHaveTextContent('Отправлено: 150');

		await userEvent.clear(input);
		await userEvent.type(input, '99.5');
		await userEvent.click(canvas.getByRole('button'));
		await expect(canvas.getByRole('status')).toHaveTextContent('Отправлено: 99.5');
	}
};

/** Старое значение с лишними знаками видно целиком и без правки не меняется. */
export const ExtraDigits: Story = {
	args: { defaultValue: 12.7 }
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: 1234, invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: 1234, disabled: true }
};

/** Изменить нельзя, посмотреть и скопировать можно. */
export const ReadOnly: Story = {
	args: { defaultValue: 1234, readOnly: true }
};
