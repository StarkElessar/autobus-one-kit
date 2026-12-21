import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen } from 'storybook/test';

import { Field } from '#components/field';

import { ColorPicker, ColorSwatch } from './index';

const customPalette = [
	{ value: '#1e88e5', label: 'Синий' },
	{ value: '#43a047', label: 'Зелёный' },
	{ value: '#fb8c00', label: 'Оранжевый' },
	{ value: '#8e24aa', label: 'Фиолетовый' },
	{ value: '#e53935', label: 'Красный' },
	{ value: '#6d4c41', label: 'Коричневый' }
];

const meta = {
	component: ColorPicker,
	args: {
		'aria-label': 'Цвет',
		'defaultValue': '#1e88e5',
		'onValueChange': fn()
	},
	decorators: [(Story) => <div style={{ display: 'grid', gap: 6, width: 480 }}><Story/></div>]
} satisfies Meta<typeof ColorPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Цвет' }));
		await userEvent.click(await screen.findByRole('button', { name: 'Палитра' }));
		await userEvent.click(await screen.findByRole('option', { name: '#ed1c24' }));
		await userEvent.click(screen.getByRole('button', { name: 'Применить' }));
		await expect(args.onValueChange).toHaveBeenCalledWith('#ed1c24');
	}
};

export const WithoutButtons: Story = {
	args: { buttons: false }
};

export const PaletteOnly: Story = {
	args: { views: ['palette'] }
};

export const CustomPalette: Story = {
	args: { views: ['palette'], palette: customPalette }
};

export const Empty: Story = {
	args: { defaultValue: null }
};

export const Invalid: Story = {
	args: { defaultValue: null, invalid: true }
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
			<Field.Label>Цвет</Field.Label>
			<Field.Control>
				<ColorPicker aria-label='Цвет' defaultValue='#1e88e5'/>
			</Field.Control>
		</Field.Root>
	)
};

export const ViewMode: Story = {
	render: () => (
		<Field.Root editing={false}>
			<Field.Label>Цвет</Field.Label>
			<Field.Value>
				<ColorSwatch value='#1e88e5'/>
			</Field.Value>
		</Field.Root>
	)
};
