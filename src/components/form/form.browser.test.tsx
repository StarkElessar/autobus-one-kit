import '#styles/tokens.css';

import { act, type ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Button } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { ComboBox } from '#components/combo-box';
import { DatePicker } from '#components/date-picker';
import { Input } from '#components/input';
import { KitProvider } from '#components/kit-provider';
import { NumericInput } from '#components/numeric-input';
import { Period } from '#components/period';
import { TextArea } from '#components/text-area';
import { applyTheme } from '#storybook/themes';

import { Form, type FormApi, FormError, FormField, FormMessage, type FormOptions, useForm } from './index';

interface Values {
	name: string;
	price: number | null;
	date: Date | null;
	note: string;
	tags: string[];
	city: string | null;
	active: boolean;
}

interface ShownValues {
	name: string;
	price: number | null;
	date: string | null;
	note: string;
	tags: string[];
	city: string | null;
	active: boolean;
}

const emptyValues: Values = {
	name: '',
	price: null,
	date: null,
	note: '',
	tags: [],
	city: null,
	active: false
};

const cityItems = [
	{ id: 'a', text: 'Первый' },
	{ id: 'b', text: 'Второй' }
];

const defaultVisible: readonly (keyof Values)[] = ['name', 'price', 'date', 'note'];

interface SampleProps {
	onSave: FormOptions<Values>['onSave'];
	initial?: Partial<Values> | undefined;
	required?: FormOptions<Values>['required'];
	validate?: FormOptions<Values>['validate'];
	visible?: ((current: Values) => readonly (keyof Values)[]) | undefined;
	extra?: ((form: FormApi<Values>) => ReactNode) | undefined;
	onForm?: ((form: FormApi<Values>) => void) | undefined;
}

function Sample({
	onSave,
	initial: initialValues,
	required,
	validate,
	visible,
	extra,
	onForm
}: SampleProps) {
	const form = useForm<Values>({
		initial: { ...emptyValues, ...(initialValues ?? {}) },
		onSave,
		...(required ? { required } : {}),
		...(validate ? { validate } : {})
	});
	const fields = visible ? visible(form.values) : defaultVisible;

	onForm?.(form);

	return (
		<KitProvider locale='ru'>
			<Form form={form}>
				{fields.includes('name') && (
					<FormField form={form} name='name' label='Название'>
						{(field) => <Input {...field}/>}
					</FormField>
				)}
				{fields.includes('price') && (
					<FormField form={form} name='price' label='Цена'>
						{(field) => <NumericInput {...field}/>}
					</FormField>
				)}
				{fields.includes('date') && (
					<FormField form={form} name='date' label='Дата'>
						{(field) => <DatePicker {...field}/>}
					</FormField>
				)}
				{fields.includes('note') && (
					<FormField form={form} name='note' label='Комментарий'>
						{(field) => <TextArea {...field}/>}
					</FormField>
				)}
				{fields.includes('city') && (
					<FormField form={form} name='city' label='Город'>
						{(field) => <ComboBox {...field} items={cityItems}/>}
					</FormField>
				)}
				{fields.includes('active') && (
					<FormField form={form} name='active' label='Согласен'>
						{(field) => <Checkbox checked={field.value} onCheckedChange={field.onValueChange}/>}
					</FormField>
				)}
				<FormMessage form={form}/>
				<Button type='submit'>Сохранить</Button>
				{extra?.(form)}
				<output data-testid='changed'>{String(form.isChanged)}</output>
				<output data-testid='saving'>{String(form.isSaving)}</output>
				<output data-testid='values'>{JSON.stringify(form.values)}</output>
			</Form>
		</KitProvider>
	);
}

const textbox = (name: string) => page.getByRole('textbox', { name, exact: true });
const combobox = (name: string) => page.getByRole('combobox', { name, exact: true });
const saveButton = () => page.getByRole('button', { name: 'Сохранить', exact: true });
const changed = () => page.getByTestId('changed').element().textContent;
const values = () => JSON.parse(page.getByTestId('values').element().textContent) as ShownValues;

const deferred = () => {
	let resolve!: () => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<void>((ok, fail) => {
		resolve = ok;
		reject = fail;
	});

	return { promise, resolve, reject };
};

const smallestWithText = (...parts: readonly string[]): HTMLElement | undefined => {
	const elements = [...document.body.querySelectorAll<HTMLElement>('*')].filter((element) => {
		const text = element.textContent;

		return parts.every((part) => text.includes(part));
	});

	return elements.sort((first, second) => first.textContent.length - second.textContent.length)[0];
};

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 800);
});

test('FM-1: change меняет переданные поля и не трогает остальные', async () => {
	const initialDate = new Date(2026, 0, 2);
	const initial: Values = { ...emptyValues, name: 'Анна', price: 120, date: initialDate, note: 'Заметка', tags: ['a'] };

	await render(
		<Sample
			initial={initial}
			onSave={vi.fn()}
			extra={(form) => (
				<Button
					type='button'
					onClick={() => {
						form.change({ name: 'Иван' });
					}}
				>
					Сменить имя
				</Button>
			)}
		/>
	);

	await page.getByRole('button', { name: 'Сменить имя' }).click();

	expect(values()).toMatchObject({ name: 'Иван', price: 120, note: 'Заметка', tags: ['a'], city: null, active: false });
	expect(values().date).toBe(initialDate.toISOString());
});

test('FM-1: change с функцией видит предыдущий change в том же обработчике', async () => {
	await render(
		<Sample
			onSave={vi.fn()}
			extra={(form) => (
				<Button
					type='button'
					onClick={() => {
						form.change({ name: 'Иван' });
						form.change((current) => ({ note: current.name }));
					}}
				>
					Дважды
				</Button>
			)}
		/>
	);

	await page.getByRole('button', { name: 'Дважды' }).click();

	expect(values()).toMatchObject({ name: 'Иван', note: 'Иван', price: null, tags: [] });
});

test('FM-2: поле внутри FormField обновляет значения, подпись ставит фокус и показывает звёздочку', async () => {
	await render(<Sample onSave={vi.fn()} required={() => ['name']} visible={() => ['name']}/>);
	const input = textbox('Название').element() as HTMLInputElement;

	expect(page.getByText('*').query()).not.toBeNull();

	await textbox('Название').fill('Анна');
	expect(values().name).toBe('Анна');

	await userEvent.tab();
	expect(document.activeElement).not.toBe(input);

	await page.getByText('Название', { exact: false }).click();
	expect(document.activeElement).toBe(input);
});

test('FM-3: скрытое поле сохраняет значение и уходит в onSave', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			visible={(current) => current.name ? ['name', 'note'] : ['name']}
		/>
	);

	expect(textbox('Комментарий').query()).toBeNull();

	await textbox('Название').fill('Показать');
	await textbox('Комментарий').fill('Секрет');
	await textbox('Название').fill('');
	expect(textbox('Комментарий').query()).toBeNull();

	await saveButton().click();

	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.lastCall?.[0]).toMatchObject({ name: '', note: 'Секрет' });
});

test('FM-4: возврат прежнего текста снимает изменение', async () => {
	await render(
		<Sample
			initial={{ ...emptyValues, name: 'Анна' }}
			onSave={vi.fn()}
			visible={() => ['name']}
		/>
	);

	expect(changed()).toBe('false');

	await textbox('Название').fill('Иван');
	expect(changed()).toBe('true');

	await textbox('Название').fill('Анна');
	expect(changed()).toBe('false');
});

test('FM-4: новая Date с тем же временем и новый массив с теми же элементами не считаются изменением', async () => {
	const initialDate = new Date(2026, 0, 2, 10, 30);

	await render(
		<Sample
			initial={{ ...emptyValues, date: initialDate, tags: ['a', 'b'] }}
			onSave={vi.fn()}
			visible={() => ['date']}
			extra={(form) => (
				<>
					<Button
						type='button'
						onClick={() => {
							form.change({ date: new Date(initialDate.getTime()) });
						}}
					>
						Новая дата
					</Button>
					<Button
						type='button'
						onClick={() => {
							form.change({ tags: ['a', 'b'] });
						}}
					>
						Новые теги
					</Button>
				</>
			)}
		/>
	);

	await page.getByRole('button', { name: 'Новая дата' }).click();
	expect(changed()).toBe('false');

	await page.getByRole('button', { name: 'Новые теги' }).click();
	expect(changed()).toBe('false');
});

test('FM-4: неверный текст даты при начальном null считается изменением', async () => {
	await render(<Sample onSave={vi.fn()} visible={() => ['date']}/>);

	expect(changed()).toBe('false');

	await textbox('Дата').fill('31.02.2026');
	await userEvent.tab();

	expect(changed()).toBe('true');
	expect(values().date).toBeNull();
});

test('FM-5: пустые обязательные поля показывают «Заполните поле» и не сохраняются', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: '', price: null, date: null, note: '   ', tags: [] }}
			required={() => ['name', 'price', 'date', 'note', 'tags']}
		/>
	);

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.poll(() => page.getByText('Заполните поле').elements().length).toBe(5);
});

test('FM-5: ноль и false считаются заполненными', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, price: 0, active: false }}
			required={() => ['price', 'active']}
			visible={() => ['price', 'active']}
		/>
	);

	await saveButton().click();

	expect(onSave).toHaveBeenCalledOnce();
	expect(page.getByText('Заполните поле').query()).toBeNull();
});

test('FM-5: обязательность зависит от значений', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			required={(current) => current.name ? ['price'] : []}
			visible={() => ['name', 'price']}
		/>
	);

	expect(page.getByText('*').query()).toBeNull();

	await saveButton().click();
	expect(onSave).toHaveBeenCalledOnce();
	onSave.mockClear();

	await textbox('Название').fill('Анна');
	expect(page.getByText('*').query()).not.toBeNull();

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();
});

test('FM-6: validate получает все значения формы', async () => {
	const initial: Values = {
		...emptyValues,
		name: 'Анна',
		price: 120,
		date: new Date(2026, 0, 2),
		note: 'Заметка',
		tags: ['a', 'b']
	};
	const validate = vi.fn<NonNullable<FormOptions<Values>['validate']>>(() => ({}));

	await render(<Sample initial={initial} validate={validate} onSave={vi.fn()}/>);

	await textbox('Название').fill('Иван');
	await saveButton().click();

	expect(validate).toHaveBeenCalled();
	expect(validate.mock.lastCall?.[0]).toEqual({ ...initial, name: 'Иван' });
});

test('FM-6: пустое обязательное поле показывает «Заполните поле» вместо ошибки validate', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: '', note: 'Есть' }}
			required={() => ['name']}
			validate={() => ({ name: 'Ошибка проверки', note: 'Ошибка заметки' })}
		/>
	);

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	expect(page.getByText('Ошибка проверки').query()).toBeNull();
	expect(page.getByText('Заполните поле').query()).not.toBeNull();
	expect(page.getByText('Ошибка заметки').query()).not.toBeNull();
});

test('FM-7: ошибки появляются все сразу при сохранении, до него их нет даже после ухода с поля', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: 'Анна', note: 'Текст' }}
			validate={() => ({ name: 'Имя занято', note: 'Заметка занята' })}
		/>
	);

	await textbox('Название').click();
	await userEvent.tab();

	expect(page.getByText('Имя занято').query()).toBeNull();
	expect(page.getByText('Заметка занята').query()).toBeNull();

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(page.getByText('Имя занято')).toBeVisible();
	await expect.element(page.getByText('Заметка занята')).toBeVisible();
});

test('FM-7: фокус встаёт в первое на экране поле с ошибкой, а не в первое по списку required', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			required={() => ['price', 'name']}
			visible={() => ['name', 'price']}
		/>
	);

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(textbox('Название')).toHaveFocus();
	expect(document.activeElement).not.toBe(textbox('Цена').element());
});

test('FM-8: исправленная ошибка гаснет сразу', async () => {
	await render(
		<Sample
			onSave={vi.fn()}
			required={() => ['name']}
			visible={() => ['name']}
		/>
	);

	await saveButton().click();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();

	await textbox('Название').fill('Анна');
	await expect.element(page.getByText('Заполните поле')).not.toBeInTheDocument();
});

test('FM-8: ошибка validate, зависящая от двух полей, гаснет при правке второго поля', async () => {
	const validate = vi.fn((current: Values) => ({
		note: current.name === current.note ? 'Поля совпадают' : undefined
	}));
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: 'А', note: 'Б' }}
			validate={validate}
			visible={() => ['name', 'note']}
		/>
	);

	await saveButton().click();
	expect(onSave).toHaveBeenCalledOnce();

	await textbox('Комментарий').fill('А');
	expect(page.getByText('Поля совпадают').query()).toBeNull();

	await saveButton().click();
	await expect.element(page.getByText('Поля совпадают')).toBeVisible();

	await textbox('Название').fill('В');
	await expect.element(page.getByText('Поля совпадают')).not.toBeInTheDocument();
});

test('FM-8: поле, ставшее неверным после сохранения, не краснеет до следующего сохранения', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: 'Анна' }}
			validate={(current) => ({ name: current.name.length < 3 ? 'Слишком коротко' : undefined })}
			visible={() => ['name']}
		/>
	);

	await saveButton().click();
	expect(onSave).toHaveBeenCalledOnce();

	await textbox('Название').fill('Аб');
	expect(page.getByText('Слишком коротко').query()).toBeNull();

	await saveButton().click();
	await expect.element(page.getByText('Слишком коротко')).toBeVisible();
});

test('FM-8: исправленная после сохранения ошибка не возвращается, когда поле снова стало неверным', async () => {
	await render(<Sample onSave={vi.fn()} required={() => ['name']} visible={() => ['name']}/>);

	await saveButton().click();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();

	await textbox('Название').fill('Анна');
	await textbox('Название').fill('');
	expect(page.getByText('Заполните поле').query()).toBeNull();
});

test('FM-9: неверная дата не сохраняется и оставляет фокус в поле даты', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['date']}/>);

	await textbox('Дата').fill('29.02.2025');
	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(textbox('Дата')).toHaveFocus();
});

test('FM-9: Enter в поле с неверной датой не сохраняет и оставляет фокус в нём', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['date']}/>);

	await textbox('Дата').fill('29.02.2025');
	await userEvent.keyboard('{Enter}');

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(textbox('Дата')).toHaveFocus();
});

test('FM-9: поле с неверной датой убрали с экрана: форма сохраняется', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={({ active }) => active ? ['active'] : ['date', 'active']}/>);

	await textbox('Дата').fill('29.02.2025');
	await userEvent.keyboard('{Tab}');
	await page.getByRole('checkbox').click();
	await saveButton().click();

	expect(onSave).toHaveBeenCalledOnce();
});

test('FM-10: поле с ошибкой убрали с экрана после сохранения: текст переходит в общую строку', async () => {
	await render(
		<Sample
			onSave={vi.fn()}
			required={() => ['name']}
			visible={({ active }) => active ? ['active'] : ['name', 'active']}
		/>
	);

	await saveButton().click();
	expect(page.getByText('Заполните поле').elements()).toHaveLength(1);

	await page.getByRole('checkbox').click();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();
	expect(textbox('Название').query()).toBeNull();
});

test('FM-10: ошибка поля без FormField видна в FormMessage и не дублируется у поля с FormField', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: 'Анна' }}
			validate={() => ({ tags: 'Список пуст', name: 'Имя занято' })}
			visible={() => ['name']}
		/>
	);

	await saveButton().click();

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(page.getByText('Список пуст')).toBeVisible();
	await expect.element(page.getByText('Имя занято')).toBeVisible();
	expect(page.getByText('Имя занято').elements()).toHaveLength(1);
	expect(page.getByText('Список пуст').elements()).toHaveLength(1);
});

test('FM-11: пока идёт сохранение, поля и кнопка недоступны, повторный save и change ничего не делают', async () => {
	const pending = deferred();
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => pending.promise);
	let api: FormApi<Values> | undefined;

	await render(
		<Sample
			onSave={onSave}
			initial={{ ...emptyValues, name: 'Анна' }}
			visible={() => ['name', 'price']}
			onForm={(form) => {
				api = form;
			}}
		/>
	);
	const form = api;

	if (!form) {
		throw new Error('Форма не создана');
	}

	await textbox('Название').fill('Иван');
	await saveButton().click();

	expect(onSave).toHaveBeenCalledOnce();
	expect(changed()).toBe('true');
	await expect.element(saveButton()).toBeDisabled();
	await expect.element(textbox('Название')).toBeDisabled();
	await expect.element(textbox('Цена')).toBeDisabled();
	await expect.element(page.getByTestId('saving')).toHaveTextContent('true');

	let second = true;

	await act(async () => {
		second = await form.save();
		form.change({ name: 'Не должно' });
	});

	expect(second).toBe(false);
	expect(onSave).toHaveBeenCalledOnce();
	expect(values().name).toBe('Иван');

	pending.resolve();

	await expect.element(saveButton()).toBeEnabled();
	await expect.element(textbox('Название')).toBeEnabled();
	await expect.element(page.getByTestId('saving')).toHaveTextContent('false');
});

test('FM-12: FormError раскладывает ошибку по полю, оставляет введённое и возвращает фокус', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => Promise.reject(new FormError('', { name: 'Такое имя уже есть' })));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);

	await textbox('Название').fill('Иван');
	await saveButton().click();

	await expect.element(page.getByText('Такое имя уже есть')).toBeVisible();
	await expect.element(textbox('Название')).toHaveFocus();
	await expect.element(textbox('Название')).toHaveValue('Иван');
	await expect.element(saveButton()).toBeEnabled();
	expect(page.getByText('Такое имя уже есть').elements()).toHaveLength(1);
});

test('FM-12: общая строка показывает переносы строк', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => Promise.reject(new FormError('Нет связи\nПовторите позже')));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();

	await expect.poll(() => smallestWithText('Нет связи', 'Повторите позже') !== undefined).toBe(true);
	const message = smallestWithText('Нет связи', 'Повторите позже');

	if (!message) {
		throw new Error('Общая строка не найдена');
	}

	const hasVisualBreak = /pre/.test(getComputedStyle(message).whiteSpace)
		|| message.querySelector('br') !== null
		|| message.children.length >= 2;

	expect(hasVisualBreak).toBe(true);
});

test('FM-12: перенос строки в ошибке сервера под полем виден', async () => {
	const onSave = vi.fn(() => Promise.reject(new FormError('', { name: 'Имя занято\nВыберите другое' })));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();

	await expect.poll(() => smallestWithText('Имя занято', 'Выберите другое') !== undefined).toBe(true);
	expect(getComputedStyle(smallestWithText('Имя занято', 'Выберите другое') as HTMLElement).whiteSpace).toBe('pre-line');
});

test('FM-12: HTML в тексте ошибки показывается как текст', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => Promise.reject(new FormError('<b>x</b>')));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();

	await expect.poll(() => document.body.textContent.includes('<b>x</b>')).toBe(true);
	expect(document.querySelector('b')).toBeNull();
});

test.each([
	['пустой Error', new Error('')],
	['null', null],
	['объект', { code: 500 }]
])('FM-12: %s показывает «Не удалось сохранить»', async (_, error) => {
	// Отказ может прийти не Error: форма обязана показать общий текст.
	// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => Promise.reject(error));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();

	await expect.element(page.getByText('Не удалось сохранить')).toBeVisible();
	await expect.element(saveButton()).toBeEnabled();
});

test('FM-12: ошибка FormError у поля без FormField видна в общей строке', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => Promise.reject(new FormError('', { price: 'Цена не подходит' })));

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();

	await expect.element(page.getByText('Цена не подходит')).toBeVisible();
});

test('FM-13: ошибка поля гаснет после правки, общая строка до следующего сохранения', async () => {
	let attempt = 0;
	const onSave = vi.fn<(values: Values) => Promise<void> | void>(() => {
		attempt += 1;

		if (attempt === 1) {
			return Promise.reject(new FormError('Общий отказ', { name: 'Такое имя уже есть' }));
		}

		return Promise.resolve();
	});

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);

	await textbox('Название').fill('Иван');
	await saveButton().click();

	await expect.element(page.getByText('Такое имя уже есть')).toBeVisible();
	await expect.element(page.getByText('Общий отказ')).toBeVisible();

	await textbox('Название').fill('Иван2');
	await expect.element(page.getByText('Такое имя уже есть')).not.toBeInTheDocument();
	await expect.element(page.getByText('Общий отказ')).toBeVisible();

	await saveButton().click();
	await expect.element(page.getByText('Общий отказ')).not.toBeInTheDocument();
	expect(onSave).toHaveBeenCalledTimes(2);
});

test('FM-14: успешное сохранение делает значения начальными, повторная правка снова меняет форму', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['name', 'note']}/>);

	await textbox('Название').fill('Иван');
	await textbox('Комментарий').fill('Текст');
	expect(changed()).toBe('true');

	await saveButton().click();

	expect(onSave).toHaveBeenCalledOnce();
	await expect.element(page.getByTestId('changed')).toHaveTextContent('false');
	await expect.element(textbox('Название')).toHaveValue('Иван');
	await expect.element(textbox('Комментарий')).toHaveValue('Текст');
	expect(values()).toMatchObject({ name: 'Иван', note: 'Текст' });

	await textbox('Название').fill('Пётр');
	await expect.element(page.getByTestId('changed')).toHaveTextContent('true');
});

test('FM-15: Enter в Input сохраняет форму один раз', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);

	await textbox('Название').fill('Анна');
	await userEvent.keyboard('{Enter}');

	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.lastCall?.[0]).toMatchObject({ name: 'Анна' });
});

test('FM-15: Enter в NumericInput сохраняет недописанное число', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['price']}/>);

	await textbox('Цена').click();
	await userEvent.keyboard('150{Enter}');

	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.lastCall?.[0]).toMatchObject({ price: 150 });
});

test('FM-15: Enter в DatePicker сохраняет набранную дату', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['date']}/>);

	const input = textbox('Дата').element() as HTMLInputElement;

	input.focus();
	await userEvent.keyboard('02.01.2026{Enter}');

	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.lastCall?.[0].date).toEqual(new Date(2026, 0, 2));
});

test('FM-15: Enter в TextArea переносит строку и не сохраняет', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['note']}/>);

	await textbox('Комментарий').fill('Первая');
	await userEvent.keyboard('{Enter}Вторая');

	expect(onSave).not.toHaveBeenCalled();
	expect((textbox('Комментарий').element() as HTMLTextAreaElement).value).toBe('Первая\nВторая');
});

test('FM-15: Enter в открытом списке ComboBox выбирает пункт и не сохраняет, следующий Enter сохраняет', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['city']}/>);

	const city = combobox('Город');

	await city.fill('Перв');
	await expect.element(page.getByRole('listbox')).toBeVisible();

	await userEvent.keyboard('{Enter}');

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(city).toHaveValue('Первый');
	await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();

	await userEvent.keyboard('{Enter}');

	expect(onSave).toHaveBeenCalledOnce();
	expect(onSave.mock.lastCall?.[0]).toMatchObject({ city: 'a' });
});

test('FM-9: в периоде фокус встаёт в ту дату, где неверный текст', async () => {
	const onSave = vi.fn();

	function PeriodForm() {
		const form = useForm<{ period: { from: Date | null; to: Date | null } }>({ initial: { period: { from: null, to: null } }, onSave });

		return (
			<KitProvider locale='ru'>
				<Form form={form}>
					<FormField form={form} name='period' label='Период'>{(field) => <Period {...field}/>}</FormField>
					<Button type='submit'>Сохранить</Button>
				</Form>
			</KitProvider>
		);
	}

	await render(<PeriodForm/>);
	await textbox('Начало').fill('01.02.2025');
	await textbox('Конец').fill('29.02.2025');
	await userEvent.keyboard('{Enter}');

	expect(onSave).not.toHaveBeenCalled();
	await expect.element(textbox('Конец')).toHaveFocus();
});

test('FM-16: исправили число и сразу нажали «Сохранить»: ошибка погасла, кнопка сдвинулась, форма сохранилась', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} required={() => ['price']} visible={() => ['price']}/>);
	await saveButton().click();
	await expect.element(page.getByText('Заполните поле')).toBeVisible();

	await textbox('Цена').fill('150');
	await saveButton().click();

	await expect.poll(() => onSave.mock.calls.length).toBe(1);
	expect(onSave.mock.calls[0]?.[0].price).toBe(150);
});

test('FM-16: обычный клик сохраняет один раз', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);
	await saveButton().click();
	await new Promise((resolve) => {
		setTimeout(resolve, 50);
	});

	expect(onSave).toHaveBeenCalledOnce();
});

type PressType = 'pointerdown' | 'pointerup' | 'pointercancel';

const press = (target: Element, type: PressType, at: { x: number; y: number }, pointerType = 'mouse') => {
	target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 7, pointerType, clientX: at.x, clientY: at.y }));
};

const pause = () => new Promise((resolve) => {
	setTimeout(resolve, 50);
});

test('FM-16: отпустили мышь мимо кнопки: не сохраняется, на месте кнопки: сохраняется', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);

	const button = saveButton().element();
	const { left, top } = button.getBoundingClientRect();
	const on = { x: left + 2, y: top + 2 };

	press(button, 'pointerdown', on);
	press(document.body, 'pointerup', { x: left - 50, y: top + 200 });
	await pause();
	expect(onSave).not.toHaveBeenCalled();

	press(button, 'pointerdown', on);
	press(document.body, 'pointerup', on);
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
});

test('FM-16: касание и отменённый жест не сохраняют', async () => {
	const onSave = vi.fn<(values: Values) => Promise<void> | void>();

	await render(<Sample onSave={onSave} visible={() => ['name']}/>);

	const button = saveButton().element();
	const { left, top } = button.getBoundingClientRect();
	const on = { x: left + 2, y: top + 2 };

	press(button, 'pointerdown', on, 'touch');
	press(document.body, 'pointerup', on, 'touch');
	press(button, 'pointerdown', on);
	press(document.body, 'pointercancel', on);
	press(document.body, 'pointerup', on);
	await pause();

	expect(onSave).not.toHaveBeenCalled();
});

test('FM-16: восстановленный клик идёт через обработчик кнопки, в том числе вне формы с атрибутом form', async () => {
	const onSave = vi.fn();
	let isAllowed = false;

	function OutsideButton() {
		const form = useForm<{ name: string }>({ initial: { name: '' }, onSave });

		return (
			<>
				<Form form={form} id='editor'>
					<FormField form={form} name='name' label='Название'>{(field) => <Input {...field}/>}</FormField>
				</Form>
				<button
					type='submit'
					form='editor'
					onClick={(event) => {
						if (!isAllowed) {
							event.preventDefault();
						}
					}}
				>
					Сохранить
				</button>
			</>
		);
	}

	await render(<OutsideButton/>);

	const button = saveButton().element();
	const { left, top } = button.getBoundingClientRect();
	const on = { x: left + 2, y: top + 2 };

	press(button, 'pointerdown', on);
	press(document.body, 'pointerup', on);
	await pause();
	expect(onSave).not.toHaveBeenCalled();

	isAllowed = true;
	press(button, 'pointerdown', on);
	press(document.body, 'pointerup', on);
	await expect.poll(() => onSave.mock.calls.length).toBe(1);
});
