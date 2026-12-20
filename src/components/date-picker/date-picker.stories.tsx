import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import { createDate } from '#internal/date/date';

import { DatePicker } from './index';

const isWeekend = (date: Date) => date.getDay() % 6 === 0;

const meta = {
	component: DatePicker,
	args: {
		'aria-label': 'Дата',
		'defaultValue': createDate(2026, 11, 18),
		'onValueChange': fn()
	},
	decorators: [
		(Story, { parameters }) => (
			<KitProvider isNonWorkingDay={isWeekend}>
				<div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>
			</KitProvider>
		)
	]
} satisfies Meta<typeof DatePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Дату набирают как удобно: `1.2.26`, `01022026`, `2026-02-01`. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('textbox'));
		await userEvent.click(await screen.findByRole('button', { name: /^вторник, 15 декабря/ }));
		await expect(args.onValueChange).toHaveBeenCalledWith(createDate(2026, 11, 15));
	}
};

export const Empty: Story = {
	args: { defaultValue: null }
};

/** В поле месяц, в календаре месяцы. */
export const Month: Story = {
	args: { unit: 'month' }
};

export const Year: Story = {
	args: { unit: 'year' }
};

export const Disabled: Story = {
	args: { disabled: true }
};

export const ReadOnly: Story = {
	args: { readOnly: true }
};

/** Неверный текст остаётся в поле, ошибку показывает `Field`. */
export const WrongDate: Story = {
	parameters: { screenshot: { play: true } },
	render: (args) => (
		<Field.Root>
			<Field.Label>Выезд</Field.Label>
			<Field.Control><DatePicker {...args} aria-label='Дата'/></Field.Control>
			<Field.Error/>
		</Field.Root>
	),
	play: async ({ canvas, userEvent }) => {
		await userEvent.clear(canvas.getByRole('textbox'));
		await userEvent.type(canvas.getByRole('textbox'), '31.02.2026');
		await userEvent.tab();
		await expect(canvas.getByText('Неверная дата')).toBeVisible();
	}
};

/** Календарь открыт под полем. */
export const OpenCalendar: Story = {
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 370 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('textbox'));
		await expect(await screen.findByRole('grid')).toBeVisible();
	}
};
