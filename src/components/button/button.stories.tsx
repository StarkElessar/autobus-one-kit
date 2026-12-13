import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { pencilIcon, saveIcon } from '#icons';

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

export const WithIcon: Story = {
	args: { icon: saveIcon }
};

export const IconOnly: Story = {
	args: { 'icon': saveIcon, 'children': undefined, 'aria-label': 'Сохранить' }
};

/** Настоящая ссылка: открывается в новой вкладке средней кнопкой мыши, адрес виден при наведении. */
export const AsLink: Story = {
	render: () => (
		<div style={{ display: 'flex', gap: 8 }}>
			<Button as='a' href='#order'>Открыть заказ</Button>
			<Button as='a' href='#order' icon={pencilIcon} aria-label='Изменить заказ'/>
		</div>
	)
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
