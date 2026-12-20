import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { createDate } from '#internal/date/date';

import { DateTimePicker } from './index';

const meta = {
	component: DateTimePicker,
	args: {
		'aria-label': 'Выезд',
		'defaultValue': createDate(2026, 11, 18, 9, 5),
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof DateTimePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Выбор дня сохраняет время, выбор времени сохраняет день. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Показать время' }));
		await userEvent.click(await screen.findByRole('option', { name: '10:30' }));
		await expect(args.onValueChange).toHaveBeenCalledWith(createDate(2026, 11, 18, 10, 30));
	}
};

export const Empty: Story = {
	args: { defaultValue: null }
};

export const Disabled: Story = {
	args: { disabled: true }
};

/** Открыта панель времени. */
export const OpenTime: Story = {
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 260 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Показать время' }));
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};
