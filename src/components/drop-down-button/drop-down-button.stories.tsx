import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { ButtonVariant } from '#components/button';
import { Menu } from '#components/menu';
import { pencilIcon, plusIcon, trashIcon } from '#icons';

import { DropDownButton } from './index';

const onSelect = fn();

const meta = {
	component: DropDownButton,
	subcomponents: { 'Menu.Item': Menu.Item, 'Menu.Sub': Menu.Sub, 'Menu.Separator': Menu.Separator },
	args: {
		children: 'Действия',
		items: (
			<>
				<Menu.Item icon={pencilIcon} onSelect={onSelect}>Править</Menu.Item>
				<Menu.Item href='https://example.com' target='_blank'>Открыть в новой вкладке</Menu.Item>
				<Menu.Separator/>
				<Menu.Item icon={trashIcon} disabled>Удалить</Menu.Item>
			</>
		)
	}
} satisfies Meta<typeof DropDownButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await userEvent.click(canvas.getByRole('menuitem', { name: 'Править' }));
		await expect(onSelect).toHaveBeenCalledOnce();
		await expect(canvas.queryByRole('menu')).toBeNull();
	}
};

export const Primary: Story = { args: { variant: ButtonVariant.Primary, icon: plusIcon, children: 'Создать' } };

export const IconOnly: Story = { args: { icon: pencilIcon, children: undefined, 'aria-label': 'Действия' } };

export const Disabled: Story = { args: { disabled: true } };

/** Недоступный пункт стрелки проходят, а мышь не подсвечивает. */
export const Open: Story = {
	decorators: [(Story) => <div style={{ width: 280, height: 220 }}><Story/></div>],
	// меню лежит поверх страницы, и без запаса не попало бы в снимок
	parameters: { screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		canvas.getByRole('button').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect(canvas.getByRole('menuitem', { name: 'Править' })).toHaveFocus();
	}
};

/** Вложенное меню: `Menu.Sub`. */
export const Nested: Story = {
	args: {
		items: (
			<>
				<Menu.Item>Править</Menu.Item>
				<Menu.Sub icon={plusIcon} label='Создать'>
					<Menu.Item>Акт</Menu.Item>
					<Menu.Sub label='Договор'><Menu.Item>На рейс</Menu.Item></Menu.Sub>
				</Menu.Sub>
			</>
		)
	},
	decorators: [(Story) => <div style={{ width: 520, height: 180 }}><Story/></div>],
	parameters: { screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		canvas.getByRole('button').focus();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
		await expect(await canvas.findByRole('menuitem', { name: 'Акт' })).toHaveFocus();
	}
};
