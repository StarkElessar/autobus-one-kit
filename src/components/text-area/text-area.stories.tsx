import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { TextArea } from './index';

const meta = {
	component: TextArea,
	args: { onValueChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { defaultValue: 'Встретить группу у входа' },
	play: async ({ args, canvas, userEvent }) => {
		const area = canvas.getByRole('textbox');

		await userEvent.clear(area);
		await userEvent.type(area, 'Первая{Enter}Вторая');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('Первая\nВторая');
	}
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: 'Встретить группу', invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: 'Встретить группу у входа', disabled: true }
};

/** Фокус есть, текст можно выделить и скопировать. */
export const ReadOnly: Story = {
	args: { defaultValue: 'Встретить группу у входа', readOnly: true }
};

/** Текст не помещается и прокручивается внутри. */
export const LongText: Story = {
	args: { defaultValue: 'Встретить группу у входа, раздать билеты.\nОбратно выезжаем в шесть вечера.\nСбор у фонтана.' }
};
