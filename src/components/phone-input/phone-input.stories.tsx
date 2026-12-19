import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, screen, waitFor } from 'storybook/test';

import { PhoneInput } from './index';

const meta = {
	component: PhoneInput,
	args: { onValueChange: fn() },
	decorators: [(Story, { parameters }) => <div style={{ width: 240, ...parameters.box as CSSProperties }}><Story/></div>]
} satisfies Meta<typeof PhoneInput>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Номер расставляется по ходу набора, наружу уходит с плюсом и одними цифрами. Флаг следует за номером. */
export const Base: Story = {
	args: { defaultValue: '+79123456789' },
	play: async ({ args, canvas, userEvent }) => {
		const input = canvas.getByRole('textbox');

		// правила номеров приходят отдельным файлом
		await waitFor(() => expect(input).toHaveValue('+7 912 345-67-89'));
		await userEvent.clear(input);
		await userEvent.type(input, '89123456789');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('+79123456789');
	}
};

/** Подсказка показывает, в каком виде ждут номер. */
export const Empty: Story = {};

/** Пустое поле другой страны: номер без кода относится к ней. */
export const OtherCountry: Story = {
	args: { defaultCountry: 'ae' }
};

export const Invalid: Story = {
	args: { defaultValue: '+7912', invalid: true }
};

export const Disabled: Story = {
	args: { defaultValue: '+79123456789', disabled: true }
};

/** Изменить нельзя, посмотреть и скопировать можно. Страну сменить тоже нельзя. */
export const ReadOnly: Story = {
	args: { defaultValue: '+375291234567', readOnly: true }
};

/** Список открыт на выбранной стране. Ищет по названию, двум буквам и телефонному коду. */
export const OpenList: Story = {
	args: { defaultValue: '+79123456789' },
	// панель лежит поверх страницы, и без запаса не попала бы в снимок
	parameters: { box: { width: 360, height: 400 }, screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		// пробелы появились, значит правила загрузились: до этого список не открывается
		await waitFor(() => expect(canvas.getByRole('textbox')).toHaveValue('+7 912 345-67-89'));
		await userEvent.click(canvas.getByRole('button'));
		await expect(await screen.findByRole('listbox')).toBeVisible();
	}
};
