import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent } from 'storybook/test';

import { Menu } from '#components/menu';
import { pencilIcon, trashIcon } from '#icons';

import { ContextMenu } from './index';

const meta = {
	component: ContextMenu,
	subcomponents: { 'Menu.Item': Menu.Item, 'Menu.Sub': Menu.Sub, 'Menu.Separator': Menu.Separator },
	args: {
		'aria-label': 'Рейс',
		items: (
			<>
				<Menu.Item icon={pencilIcon}>Править</Menu.Item>
				<Menu.Separator/>
				<Menu.Item icon={trashIcon}>Удалить</Menu.Item>
			</>
		),
		children: <div style={{ width: 300, height: 160 }}>Нажмите правой кнопкой</div>
	}
} satisfies Meta<typeof ContextMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	parameters: { screenshot: { play: true } },
	play: async ({ canvas }) => {
		const area = canvas.getByText('Нажмите правой кнопкой');
		const { left, top } = area.getBoundingClientRect();

		await fireEvent.contextMenu(area, { clientX: left + 80, clientY: top + 40 });
		await expect(await canvas.findByRole('menu')).toBeVisible();
	}
};
