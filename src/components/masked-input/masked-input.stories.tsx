import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { MaskedInput } from './index';

const meta = {
	component: MaskedInput,
	args: { mask: '000000000', onValueChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof MaskedInput>;

export default meta;

type Story = StoryObj<typeof meta>;

/** БИК: девять цифр, буквы не вводятся. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '04а45');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('0445');
	}
};

/** Дефис и косая черта появляются сами. */
export const WithSeparators: Story = {
	args: { mask: '00-000/A' },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '12345A');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('12-345/A');
	}
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: '044525', invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: '044525225', disabled: true }
};

/** Изменить нельзя, посмотреть и скопировать можно. */
export const ReadOnly: Story = {
	args: { defaultValue: '044525225', readOnly: true }
};

/** Маска ещё не пришла с сервера: поле обычное. */
export const WithoutMask: Story = {
	args: { mask: undefined }
};
