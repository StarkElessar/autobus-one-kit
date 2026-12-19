import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentType, ReactNode } from 'react';
import { expect, fn } from 'storybook/test';

import { pencilIcon, saveIcon, trashIcon } from '#icons';

import { ButtonGroup } from './index';

/** Оба режима вместе: из объединения типов Storybook не выводит `args`. */
interface StoryProps {
	multiple?: boolean;
	defaultValue?: string | number | null | readonly number[];
	onValueChange?: () => void;
	invalid?: boolean;
	disabled?: boolean;
	children?: ReactNode;
}

const meta = {
	component: ButtonGroup.Root as ComponentType<StoryProps>,
	subcomponents: { Item: ButtonGroup.Item },
	args: {
		onValueChange: fn(),
		children: (
			<>
				<ButtonGroup.Item value='full'>Полная форма</ButtonGroup.Item>
				<ButtonGroup.Item value='short'>Упрощённая форма</ButtonGroup.Item>
			</>
		)
	}
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

/** Повторный клик выбор не снимает. Стрелки влево и вправо только переносят фокус. */
export const Single: Story = {
	args: { defaultValue: 'full' },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Упрощённая форма'));
		await userEvent.click(canvas.getByText('Упрощённая форма'));
		await expect(args.onValueChange).toHaveBeenCalledOnce();
		await expect(args.onValueChange).toHaveBeenCalledWith('short');
	}
};

/** Значения приходят в порядке кнопок, в каком бы порядке их ни нажимали. */
export const Multiple: Story = {
	args: {
		multiple: true,
		defaultValue: [3],
		children: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day, index) => (
			<ButtonGroup.Item key={day} value={index + 1}>{day}</ButtonGroup.Item>
		))
	},
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Пн'));
		await expect(args.onValueChange).toHaveBeenLastCalledWith([1, 3]);
	}
};

export const WithIcons: Story = {
	args: {
		defaultValue: 'save',
		children: (
			<>
				<ButtonGroup.Item value='save' icon={saveIcon}>Сохранить</ButtonGroup.Item>
				<ButtonGroup.Item value='edit' icon={pencilIcon} aria-label='Изменить'/>
				<ButtonGroup.Item value='remove' icon={trashIcon} aria-label='Удалить'/>
			</>
		)
	}
};

/** Пока ничего не выбрано. */
export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: 'full', invalid: true }
};

/** Недоступна вся группа. Одну кнопку закрывает `disabled` у `Item`. */
export const Disabled: Story = {
	args: { defaultValue: 'full', disabled: true }
};
