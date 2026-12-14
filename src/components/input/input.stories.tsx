import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Input } from './index';

const meta = {
	component: Input,
	args: { onValueChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof Input>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { defaultValue: 'Иван Петров' },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('textbox');

		await userEvent.clear(input);
		await userEvent.type(input, 'Анна');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('Анна');
	}
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: 'Иван', invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: 'Иван Петров', disabled: true }
};

/** Фокус есть, текст можно выделить и скопировать. */
export const ReadOnly: Story = {
	args: { defaultValue: 'Иван Петров', readOnly: true }
};

/** Только цифры, не больше десяти. Из вставки лишнее выбрасывается. */
export const OnlyDigits: Story = {
	args: { allow: /\d/, maxLength: 10 },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '12а34');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('1234');
	}
};
