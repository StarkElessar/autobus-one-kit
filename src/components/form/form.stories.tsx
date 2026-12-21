import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { Button, ButtonVariant } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { DatePicker } from '#components/date-picker';
import { Input } from '#components/input';
import { NumericInput } from '#components/numeric-input';
import { TextArea } from '#components/text-area';

import { Form, FormError, FormField, FormMessage, useForm } from './index';

interface Tour {
	name: string;
	price: number | null;
	hasDeparture: boolean;
	departure: Date | null;
	note: string;
}

const emptyTour: Tour = { name: '', price: null, hasDeparture: false, departure: null, note: '' };

const delay = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

/** Обязательные поля зависят от значений, сервер отказывает по имени «Обзорная». */
function TourForm() {
	const form = useForm<Tour>({
		initial: emptyTour,
		required: ({ hasDeparture }) => hasDeparture ? ['name', 'price', 'departure'] : ['name', 'price'],
		validate: ({ price }) => ({ price: price !== null && price < 0 ? 'Цена не может быть меньше нуля' : undefined }),
		onSave: async ({ name }) => {
			await delay(400);

			if (name.trim() === 'Обзорная') {
				throw new FormError('Сервер не принял экскурсию', { name: 'Такая экскурсия уже есть' });
			}
		}
	});

	return (
		<Form form={form} style={{ display: 'grid', gap: 8, inlineSize: 480, maxInlineSize: '100%' }}>
			<FormField form={form} name='name' label='Название'>{(field) => <Input {...field}/>}</FormField>
			<FormField form={form} name='price' label='Цена'>{(field) => <NumericInput {...field} decimals={2}/>}</FormField>
			<FormField form={form} name='hasDeparture' label='Дата выезда'>
				{({ value, onValueChange }) => <Checkbox checked={value} onCheckedChange={onValueChange}>известна</Checkbox>}
			</FormField>
			{form.values.hasDeparture && (
				<FormField form={form} name='departure' label='Выезд'>{(field) => <DatePicker {...field}/>}</FormField>
			)}
			<FormField form={form} name='note' label='Заметка'>{(field) => <TextArea {...field}/>}</FormField>
			<FormMessage form={form}/>
			<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
				<Button type='submit' variant={ButtonVariant.Primary}>Сохранить</Button>
			</div>
		</Form>
	);
}

const meta = {
	component: TourForm
} satisfies Meta<typeof TourForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Пустые обязательные поля краснеют при сохранении, исправленное гаснет сразу. */
export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Сохранить' }));
		await expect(canvas.getAllByText('Заполните поле')).toHaveLength(2);
		await expect(canvas.getByRole('textbox', { name: 'Название' })).toHaveFocus();

		await userEvent.keyboard('Обзорная');
		await expect(canvas.getAllByText('Заполните поле')).toHaveLength(1);
	}
};

/** Сервер отказал: ошибка встаёт под поле, введённое остаётся. */
export const ServerError: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox', { name: 'Название' }), 'Обзорная');
		await userEvent.type(canvas.getByRole('textbox', { name: 'Цена' }), '150{Enter}');
		await waitFor(() => expect(canvas.getByText('Такая экскурсия уже есть')).toBeVisible());
		await expect(canvas.getByText('Сервер не принял экскурсию')).toBeVisible();
		await expect(canvas.getByRole('textbox', { name: 'Название' })).toHaveValue('Обзорная');
	}
};
