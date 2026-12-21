import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { Field } from '#components/field';

import { Slider } from './index';

const meta = {
	component: Slider,
	args: {
		'aria-label': 'Значение',
		'defaultValue': 30,
		'onValueChange': fn()
	},
	decorators: [(Story) => <div style={{ width: 360 }}><Story/></div>]
} satisfies Meta<typeof Slider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { min: 0, max: 100, defaultValue: 30 }
};

export const Fraction: Story = {
	args: {
		min: 0.5,
		max: 1.5,
		step: 0.01,
		defaultValue: 1,
		formatValue: (value: number) => `×${value.toFixed(2).replace('.', ',')}`
	}
};

export const Disabled: Story = {
	args: { disabled: true }
};

export const ReadOnly: Story = {
	args: { readOnly: true }
};

export const InField: Story = {
	render: () => (
		<Field.Root required>
			<Field.Label>Значение</Field.Label>
			<Field.Control>
				<Slider defaultValue={30}/>
			</Field.Control>
		</Field.Root>
	)
};
