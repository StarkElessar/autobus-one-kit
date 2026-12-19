import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Field } from '#components/field';
import { Input } from '#components/input';

import { ExpansionPanel } from './index';

const meta = {
	component: ExpansionPanel,
	decorators: [(Story) => <div style={{ inlineSize: 400 }}><Story/></div>],
	args: {
		title: 'Персональные данные',
		onOpenChange: fn(),
		children: (
			<Field.Root style={{ padding: 12 }}>
				<Field.Label>Имя</Field.Label>
				<Field.Control><Input defaultValue='Иван'/></Field.Control>
			</Field.Root>
		)
	}
} satisfies Meta<typeof ExpansionPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await expect(args.onOpenChange).toHaveBeenCalledWith(true);
		await userEvent.click(canvas.getByRole('button'));
		await expect(canvas.queryByRole('textbox')).toBeNull();
	}
};

/** Содержимое стоит вплотную к рамке, отступ задаёт страница: таблице он не нужен. */
export const Open: Story = {
	args: { defaultOpen: true }
};

/** Несколько блоков просто стоят друг под другом, открыты могут быть любые. */
export const Several: Story = {
	render: ({ onOpenChange }) => (
		<div style={{ display: 'grid', gap: 6 }}>
			<ExpansionPanel title='Персональные данные' onOpenChange={onOpenChange}/>
			<ExpansionPanel title='Доп. информация' defaultOpen onOpenChange={onOpenChange}>Примечаний нет</ExpansionPanel>
			<ExpansionPanel title='История' disabled/>
		</div>
	)
};
