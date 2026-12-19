import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Checkbox } from './index';

const meta = {
	component: Checkbox,
	args: { children: 'Копировать фото', onCheckedChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Переключают и квадрат, и подпись, и пробел. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Копировать фото'));
		await expect(canvas.getByRole('checkbox')).toBeChecked();

		await userEvent.keyboard(' ');
		await expect(canvas.getByRole('checkbox')).not.toBeChecked();
		await expect(args.onCheckedChange).toHaveBeenCalledTimes(2);
	}
};

export const Checked: Story = {
	args: { defaultChecked: true }
};

/** Один квадрат, например в ячейке таблицы. Имя ему даёт `aria-label`. */
export const WithoutLabel: Story = {
	args: { 'children': undefined, 'aria-label': 'Копировать фото' }
};

/** Квадрат остаётся у первой строки. */
export const LongLabel: Story = {
	args: { children: 'Копировать фото, описание и расписание в новую экскурсию', defaultChecked: true }
};

export const Invalid: Story = {
	args: { invalid: true }
};

export const Disabled: Story = {
	args: { disabled: true, defaultChecked: true }
};
