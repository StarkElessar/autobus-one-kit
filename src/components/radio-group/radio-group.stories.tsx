import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { NumericInput } from '#components/numeric-input';

import { RadioGroup } from './index';

const meta = {
	component: RadioGroup.Root,
	subcomponents: { Item: RadioGroup.Item },
	args: {
		onValueChange: fn(),
		defaultValue: 'all',
		children: (
			<>
				<RadioGroup.Item value='all'>Все заказы</RadioGroup.Item>
				<RadioGroup.Item value='mine'>Только мои</RadioGroup.Item>
				<RadioGroup.Item value='unpaid'>Неоплаченные</RadioGroup.Item>
			</>
		)
	},
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof RadioGroup.Root<string>>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Стрелки вверх и вниз сразу выбирают соседний вариант. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Только мои'));
		await expect(canvas.getByRole('radio', { name: 'Только мои' })).toBeChecked();
		await expect(args.onValueChange).toHaveBeenLastCalledWith('mine');
	}
};

/** Поле стоит рядом с вариантом. Его стрелки меняют число, а не выбор. */
export const WithInput: Story = {
	args: {
		defaultValue: 'interval',
		children: (
			<>
				<div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
					<RadioGroup.Item value='interval'>Каждый</RadioGroup.Item>
					<NumericInput style={{ width: 40 }} min={1} defaultValue={2} aria-label='Сколько дней'/>
					день
				</div>
				<RadioGroup.Item value='workdays'>Каждый будний день</RadioGroup.Item>
			</>
		)
	}
};

/** Пока ничего не выбрано. */
export const Empty: Story = {
	args: { defaultValue: null }
};

export const Invalid: Story = {
	args: { defaultValue: null, invalid: true }
};

/** Недоступна вся группа. Один вариант закрывает `disabled` у `Item`. */
export const Disabled: Story = {
	args: { disabled: true }
};
