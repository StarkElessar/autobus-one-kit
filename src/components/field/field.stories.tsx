import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentProps, useState } from 'react';
import { expect } from 'storybook/test';

import { Input } from '#components/input';

import { Field } from './index';

const meta = {
	component: Field.Root,
	subcomponents: { Label: Field.Label, Control: Field.Control, Error: Field.Error },
	args: {
		children: (
			<>
				<Field.Label>Название</Field.Label>
				<Field.Control><Input defaultValue='Экскурсия'/></Field.Control>
				<Field.Error/>
			</>
		)
	},
	decorators: [(Story) => <div style={{ display: 'grid', gap: 6, width: 480 }}><Story/></div>]
} satisfies Meta<typeof Field.Root>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Название'));
		await expect(canvas.getByRole('textbox', { name: 'Название' })).toHaveFocus();
	}
};

export const Required: Story = {
	args: { required: true }
};

function ClearingField(props: ComponentProps<typeof Field.Root>) {
	const [error, setError] = useState(props.error);

	return (
		<Field.Root
			{...props}
			error={error}
			onErrorClear={() => {
				setError(undefined);
			}}
		/>
	);
}

/** Ошибку хранит страница и убирает её по `onErrorClear`, как только значение исправили. */
export const WithError: Story = {
	args: { error: 'Такое название уже есть' },
	render: (args) => <ClearingField {...args}/>,
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), ' по городу');
		await expect(canvas.queryByText('Такое название уже есть')).toBeNull();
	}
};

/** Ширину на всю форму задаёт переменная, строка со своим `labelColumns` от неё отличается. */
export const Widths: Story = {
	render: () => (
		<>
			<style>{'.wide-labels { --autobus-field-label-width: calc(100% * 4 / 12); }'}</style>
			<div className='wide-labels' style={{ display: 'grid', gap: 6 }}>
				<Field.Root>
					<Field.Label>4 колонки</Field.Label>
					<Field.Control><Input/></Field.Control>
				</Field.Root>
				<Field.Root labelColumns={6}>
					<Field.Label>6 колонок, подпись длиннее остальных и переносится</Field.Label>
					<Field.Control><Input/></Field.Control>
				</Field.Root>
			</div>
		</>
	)
};

export const WithoutLabel: Story = {
	args: {
		error: 'Заполните комментарий',
		children: (
			<>
				<Field.Control><Input/></Field.Control>
				<Field.Error/>
			</>
		)
	}
};
