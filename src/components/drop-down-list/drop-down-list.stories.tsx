import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { DropDownList } from './index';

const sizes = [10, 20, 50, 100].map((size) => ({ id: size, text: `${String(size)} на странице` }));

const meta = {
	component: DropDownList<typeof sizes[number]>,
	args: {
		'aria-label': 'Строк на странице',
		'items': sizes,
		'defaultValue': 20,
		'onValueChange': fn()
	},
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof DropDownList<typeof sizes[number]>>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Короткий список без поиска. С клавиатуры его открывают стрелки, пробел, Enter и буквы. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.click(await screen.findByRole('option', { name: '50 на странице' }));
		await expect(args.onValueChange).toHaveBeenCalledWith(50, sizes[2]);
	}
};

export const Empty: Story = {
	args: { defaultValue: null }
};

export const Invalid: Story = {
	args: { defaultValue: null, invalid: true }
};

export const Disabled: Story = {
	args: { disabled: true }
};

export const ReadOnly: Story = {
	args: { readOnly: true }
};

/** Список открыт на выбранном пункте. */
export const OpenList: Story = {
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { height: 170 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('combobox'));
		await userEvent.keyboard('{ArrowDown}');
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};
