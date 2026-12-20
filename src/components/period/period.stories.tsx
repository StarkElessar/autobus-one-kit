import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { createDate, DateUnit, endOf } from '#internal/date/date';

import { Period } from './index';

const meta = {
	component: Period,
	args: {
		'aria-label': 'Период',
		'defaultValue': { from: createDate(2026, 11, 1), to: createDate(2026, 11, 18) },
		'onValueChange': fn()
	},
	decorators: [(Story) => <div style={{ width: 400 }}><Story/></div>]
} satisfies Meta<typeof Period>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Начало позже конца: второе поле подтягивается, страница получает оба значения одним вызовом. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		const start = canvas.getByRole('textbox', { name: 'Начало' });

		await userEvent.clear(start);
		await userEvent.type(start, '20.12.2026{Enter}');
		await expect(args.onValueChange).toHaveBeenLastCalledWith({
			from: createDate(2026, 11, 20),
			to: createDate(2026, 11, 20)
		});
	}
};

export const Month: Story = {
	args: { kind: 'month', defaultValue: { from: createDate(2026, 0), to: endOf(createDate(2026, 11), DateUnit.Month) } }
};

export const DateTime: Story = {
	args: { kind: 'date-time', defaultValue: { from: createDate(2026, 11, 1, 9), to: createDate(2026, 11, 18, 18, 30) } }
};

export const Time: Story = {
	args: { kind: 'time', defaultValue: { from: createDate(2026, 11, 1, 9), to: createDate(2026, 11, 1, 18, 30) } }
};

/** Не больше года. Пустое поле рядом с заполненным получает самую дальнюю дату. */
export const MaxYears: Story = {
	args: { maxYears: 1, defaultValue: undefined }
};

export const Invalid: Story = {
	args: { invalid: true }
};

export const Disabled: Story = {
	args: { disabled: true }
};
