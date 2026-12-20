import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { createDate } from '#internal/date/date';

import { TimePicker } from './index';

const meta = {
	component: TimePicker,
	args: {
		'aria-label': 'Время',
		'defaultValue': createDate(2026, 11, 18, 9, 5),
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof TimePicker>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Время набирают как удобно: `9`, `930`, `9:30`. День у значения не меняется. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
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

/** Времени 09:05 в списке нет: отмечен ближайший пункт, он не выбран. */
export const OpenList: Story = {
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 260 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};
