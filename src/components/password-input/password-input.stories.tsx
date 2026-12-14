import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { PasswordInput } from './index';

const meta = {
	component: PasswordInput,
	args: { defaultValue: 'не настоящий' },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof PasswordInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Показать пароль' }));
		await expect(canvas.getByRole('textbox')).toHaveValue('не настоящий');
	}
};

export const Empty: Story = {
	args: { defaultValue: '' }
};

export const Invalid: Story = {
	args: { invalid: true }
};

export const Disabled: Story = {
	args: { disabled: true }
};

/** Изменить нельзя, посмотреть можно. */
export const ReadOnly: Story = {
	args: { readOnly: true }
};
