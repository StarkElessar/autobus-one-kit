import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { KitProvider } from '#components/kit-provider';
import { createDate } from '#internal/date/date';

import { Calendar } from './index';

const isWeekend = (date: Date) => date.getDay() % 6 === 0;

const meta = {
	component: Calendar,
	args: {
		defaultValue: createDate(2026, 11, 18),
		onValueChange: fn()
	},
	decorators: [(Story) => <KitProvider isNonWorkingDay={isWeekend}><Story/></KitProvider>]
} satisfies Meta<typeof Calendar>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Сегодняшний день обведён, выходные приложение передало через `KitProvider`. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: /^вторник, 15 декабря/ }));
		await expect(args.onValueChange).toHaveBeenCalledWith(createDate(2026, 11, 15));
	}
};

export const Months: Story = {
	args: { unit: 'month' }
};

export const Years: Story = {
	args: { unit: 'year' }
};

/** Выбирать можно с 10 по 25 декабря, кроме воскресений. */
export const Limits: Story = {
	args: {
		min: createDate(2026, 11, 10),
		max: createDate(2026, 11, 25),
		isDateDisabled: (date) => date.getDay() === 0
	}
};

export const Disabled: Story = {
	args: { disabled: true }
};

export const English: Story = {
	decorators: [(Story) => <KitProvider locale='en'><Story/></KitProvider>]
};
