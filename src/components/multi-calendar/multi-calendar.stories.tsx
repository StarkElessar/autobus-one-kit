import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { KitProvider } from '#components/kit-provider';
import { createDate } from '#internal/date/date';

import { MultiCalendar } from './index';

const isWeekend = (date: Date) => date.getDay() % 6 === 0;
const days = [8, 9, 12].map((day) => createDate(2026, 11, day));

const meta = {
	component: MultiCalendar,
	args: {
		defaultValue: days,
		onValueChange: fn()
	},
	decorators: [(Story) => <KitProvider isNonWorkingDay={isWeekend}><Story/></KitProvider>]
} satisfies Meta<typeof MultiCalendar>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Клик по номеру недели или по дню недели берёт весь ряд. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Неделя 53' }));
		await expect(args.onValueChange).toHaveBeenCalledWith(
			[8, 9, 12, 28, 29, 30, 31].map((day) => createDate(2026, 11, day))
		);
	}
};

const shifts: Record<number, { title: string; style: { backgroundColor: string; color: string } } | undefined> = {
	0: { title: 'Дневная смена', style: { backgroundColor: '#ffe082', color: '#000' } },
	1: { title: 'Ночная смена', style: { backgroundColor: '#b39ddb', color: '#000' } }
};

/** График смен: цвет задаёт `getDayProps`, менять ничего нельзя. */
export const Shifts: Story = {
	args: {
		readOnly: true,
		defaultValue: [],
		getDayProps: (date) => shifts[date.getDate() % 4]
	}
};

/** Число задач под числом месяца. */
export const Counts: Story = {
	args: {
		getDayProps: (date) => date.getDate() % 5 === 0
			? { title: 'Задач: 3', children: <>{date.getDate()}<br/>3</> }
			: undefined
	}
};

/** Выбирать можно с 10 по 25 декабря. */
export const Limits: Story = {
	args: { min: createDate(2026, 11, 10), max: createDate(2026, 11, 25) }
};

export const Disabled: Story = {
	args: { disabled: true }
};
