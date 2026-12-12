import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Button, ButtonVariant } from './index';

const meta = {
	component: Button,
	args: { children: 'Сохранить', onClick: fn() }
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await expect(args.onClick).toHaveBeenCalledOnce();
	}
};

export const Primary: Story = {
	args: { variant: ButtonVariant.Primary }
};

export const Disabled: Story = {
	args: { disabled: true }
};

/** Отправляет форму только кнопка с `type="submit"`. */
export const Submit: Story = {
	render: () => (
		<form
			style={{ display: 'flex', gap: 8 }}
			onSubmit={(event) => {
				event.preventDefault();
			}}
		>
			<Button type='submit' variant={ButtonVariant.Primary}>Отправить</Button>
			<Button>Отмена</Button>
		</form>
	)
};
