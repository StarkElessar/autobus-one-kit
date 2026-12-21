import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Field } from '#components/field';

import { RangeSlider } from './index';

const meta = {
	component: RangeSlider,
	args: {
		'aria-label': 'Диапазон',
		'min': 0,
		'max': 600,
		'formatValue': (value: number) => `${String(value)} мин`,
		'onValueChange': fn()
	},
	decorators: [(Story) => <div style={{ width: 360 }}><Story/></div>]
} satisfies Meta<typeof RangeSlider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { defaultValue: [0, 600] },
	play: async ({ canvas, userEvent }) => {
		const second = canvas.getByRole('slider', { name: 'Конец диапазона' });

		second.focus();
		await userEvent.keyboard('{Home}');
		await expect(second).toHaveAttribute('aria-valuenow', '0');
	}
};

export const Narrow: Story = {
	args: { defaultValue: [120, 300] }
};

export const Invalid: Story = {
	args: { invalid: true }
};

export const Disabled: Story = {
	args: { disabled: true }
};

export const InField: Story = {
	render: () => (
		<Field.Root required>
			<Field.Label>Время ответа (мин)</Field.Label>
			<Field.Control>
				<RangeSlider
					min={0}
					max={600}
					defaultValue={[0, 600]}
					formatValue={(value: number) => `${String(value)} мин`}
				/>
			</Field.Control>
		</Field.Root>
	)
};
