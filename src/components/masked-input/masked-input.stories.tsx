import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';

import { Button } from '#components/button';

import { MaskedInput, type MaskedInputProps } from './index';

const meta = {
	component: MaskedInput,
	args: { mask: '000000000', onValueChange: fn() },
	decorators: [(Story) => <div style={{ width: 240 }}><Story/></div>]
} satisfies Meta<typeof MaskedInput>;

export default meta;

type Story = StoryObj<typeof meta>;

/** БИК: девять цифр, буквы не вводятся. */
export const Base: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '04а45');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('0445');
	}
};

/** Дефис и косая черта появляются сами. */
export const WithSeparators: Story = {
	args: { mask: '00-000/A' },
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), '12345A');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('12-345/A');
	}
};

/** Значение от страницы длиннее маски: целиком остаётся в поле, длиннее не становится. */
export const LongerThanMask: Story = {
	args: { defaultValue: '1234567890' }
};

const accountMask = '00-000/A';
const bikMask = '000000000';

function MaskSwitch(props: MaskedInputProps) {
	const [mask, setMask] = useState(accountMask);

	return (
		<div style={{ display: 'grid', gap: 8 }}>
			<MaskedInput
				{...props}
				mask={mask}
			/>
			<Button
				onClick={() => {
					setMask(mask === accountMask ? bikMask : accountMask);
				}}
			>
				{mask === accountMask ? 'Маска 000000000' : 'Маска 00-000/A'}
			</Button>
		</div>
	);
}

/** Смена маски текст не меняет. Пока он новой маске не подходит, дописать можно только её символы и до её длины. */
export const ChangeMask: Story = {
	args: { defaultValue: '12-345/A' },
	// маску меняет кнопка
	parameters: { controls: { exclude: ['mask'] } },
	render: (args) => <MaskSwitch {...args}/>,
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button'));
		await expect(canvas.getByRole('textbox')).toHaveValue('12-345/A');
		await expect(args.onValueChange).not.toHaveBeenCalled();
	}
};

export const Empty: Story = {};

export const Invalid: Story = {
	args: { defaultValue: '044525', invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: '044525225', disabled: true }
};

/** Изменить нельзя, посмотреть и скопировать можно. */
export const ReadOnly: Story = {
	args: { defaultValue: '044525225', readOnly: true }
};

/** Маска ещё не пришла с сервера: поле обычное. */
export const WithoutMask: Story = {
	args: { mask: undefined }
};
