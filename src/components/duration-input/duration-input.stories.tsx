import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { DurationInput } from './index';

const meta = {
	component: DurationInput,
	args: {
		'aria-label': 'В пути',
		'defaultValue': 1530,
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof DurationInput>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Часов бывает больше 24. Набирают `25:30`, `2530` или `5`, это пять часов. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.click(await screen.findByRole('option', { name: '24:00' }));
		await expect(args.onValueChange).toHaveBeenCalledWith(1440);
	}
};

/** От -12 до 12 часов через полчаса. */
export const Negative: Story = {
	args: { min: -720, max: 720, step: 30, defaultValue: -90 }
};

/** Чем дольше, тем реже пункты. */
export const OpenList: Story = {
	args: { defaultValue: 60 },
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 260 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};
