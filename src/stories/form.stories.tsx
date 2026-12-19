import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';

import { Button, ButtonVariant } from '#components/button';
import { ButtonGroup } from '#components/button-group';
import { Checkbox } from '#components/checkbox';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { MaskedInput } from '#components/masked-input';
import { formatNumber, NumericInput } from '#components/numeric-input';
import { PasswordInput } from '#components/password-input';
import { PhoneInput } from '#components/phone-input';
import { RadioGroup } from '#components/radio-group';
import { TextArea } from '#components/text-area';
import { formatPhone } from '#phone';

export interface Tour {
	name: string;
	password: string;
	price: number | null;
	account: string;
	phone: string;
	comment: string;
	kind: string | null;
	days: readonly number[];
	isPublic: boolean;
}

export type TourErrors = Partial<Record<keyof Tour, string>>;

const kinds = { group: 'Групповая', personal: 'Личная' };
const dayNames = new Map([[1, 'Пн'], [2, 'Вт'], [3, 'Ср'], [4, 'Чт'], [5, 'Пт']]);

const emptyTour: Tour = {
	name: '',
	password: '',
	price: null,
	account: '',
	phone: '',
	comment: '',
	kind: null,
	days: [],
	isPublic: false
};

const savedTour: Tour = {
	name: 'Вечерний город',
	password: 'secret',
	price: 1500,
	account: '12-345/A',
	phone: '+79123456789',
	comment: 'Встреча у фонтана',
	kind: 'group',
	days: [1, 3],
	isPublic: true
};

/** Поддельный сервер: каждое поле обязательно. */
const validate = (tour: Tour): TourErrors => ({
	...!tour.name && { name: 'Введите название' },
	...!tour.password && { password: 'Введите пароль' },
	...tour.price === null && { price: 'Введите цену' },
	...!tour.account && { account: 'Введите договор' },
	...!tour.phone && { phone: 'Введите телефон' },
	...!tour.comment && { comment: 'Введите комментарий' },
	...tour.kind === null && { kind: 'Выберите вид' },
	...tour.days.length === 0 && { days: 'Выберите дни' },
	...!tour.isPublic && { isPublic: 'Нужно согласие' }
});

interface TourFormProps {
	initialTour: Tour;
	initialEditing: boolean;
	/** Что ушло на сервер. */
	onSave: (tour: Tour) => void;
}

function TourForm({ initialTour, initialEditing, onSave }: TourFormProps) {
	const [saved, setSaved] = useState(initialTour);
	const [tour, setTour] = useState(initialTour);
	const [errors, setErrors] = useState<TourErrors>({});
	const [isEditing, setIsEditing] = useState(initialEditing);

	/** Значение поля, его ошибка и то, как их менять. */
	const bind = <K extends keyof Tour>(name: K) => ({
		field: {
			error: errors[name],
			onErrorClear: () => {
				setErrors((current) => ({ ...current, [name]: undefined }));
			}
		},
		set: (value: Tour[K]) => {
			setTour((current) => ({ ...current, [name]: value }));
		}
	});

	const name = bind('name');
	const password = bind('password');
	const price = bind('price');
	const account = bind('account');
	const phone = bind('phone');
	const comment = bind('comment');
	const kind = bind('kind');
	const days = bind('days');
	const isPublic = bind('isPublic');

	const save = async () => {
		// правила номеров уже загрузило поле, а если нет, import() их дождётся
		const { parsePhone } = await import('#phone');
		const parsed = tour.phone ? parsePhone(tour.phone) : undefined;

		if (parsed === null) {
			setErrors((current) => ({ ...current, phone: 'Некорректно введён номер телефона' }));
			return;
		}

		const request = { ...tour, phone: parsed?.number ?? '' };
		const nextErrors = validate(request);

		onSave(request);
		setErrors(nextErrors);

		if (Object.keys(nextErrors).length === 0) {
			setSaved(request);
			setTour(request);
			setIsEditing(false);
		}
	};

	return (
		<form
			noValidate
			style={{ display: 'grid', gap: 6, width: 480 }}
			onSubmit={(event) => {
				event.preventDefault();
				void save();
			}}
		>
			<Field.Mode editing={isEditing}>
				<Field.Root required {...name.field}>
					<Field.Label>Название</Field.Label>
					<Field.Value>{tour.name}</Field.Value>
					<Field.Control><Input value={tour.name} onValueChange={name.set}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...password.field}>
					<Field.Label>Пароль группы</Field.Label>
					<Field.Value>••••••</Field.Value>
					<Field.Control>
						<PasswordInput autoComplete='new-password' value={tour.password} onValueChange={password.set}/>
					</Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...price.field}>
					<Field.Label>Цена</Field.Label>
					<Field.Value>{tour.price === null ? 'Нет' : `${formatNumber(tour.price, { decimals: 2 })} ₽`}</Field.Value>
					<Field.Control>
						<NumericInput decimals={2} min={0} suffix=' ₽' value={tour.price} onValueChange={price.set}/>
					</Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...account.field}>
					<Field.Label>Договор</Field.Label>
					<Field.Value>{tour.account}</Field.Value>
					<Field.Control><MaskedInput mask='00-000/A' value={tour.account} onValueChange={account.set}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...phone.field}>
					<Field.Label>Телефон</Field.Label>
					<Field.Value>{formatPhone(tour.phone)}</Field.Value>
					<Field.Control><PhoneInput value={tour.phone} onValueChange={phone.set}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...comment.field}>
					<Field.Label>Комментарий</Field.Label>
					<Field.Value>{tour.comment}</Field.Value>
					<Field.Control><TextArea value={tour.comment} onValueChange={comment.set}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...kind.field}>
					<Field.Label>Вид</Field.Label>
					<Field.Value>{tour.kind === 'group' ? kinds.group : kinds.personal}</Field.Value>
					<Field.Control>
						<RadioGroup.Root value={tour.kind} onValueChange={kind.set}>
							{Object.entries(kinds).map(([value, label]) => (
								<RadioGroup.Item key={value} value={value}>{label}</RadioGroup.Item>
							))}
						</RadioGroup.Root>
					</Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root required {...days.field}>
					<Field.Label>Дни</Field.Label>
					<Field.Value>{tour.days.map((day) => dayNames.get(day)).join(', ')}</Field.Value>
					<Field.Control>
						<ButtonGroup.Root multiple value={tour.days} onValueChange={days.set}>
							{[...dayNames].map(([value, label]) => (
								<ButtonGroup.Item key={value} value={value}>{label}</ButtonGroup.Item>
							))}
						</ButtonGroup.Root>
					</Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root {...isPublic.field}>
					<Field.Label>Публикация</Field.Label>
					<Field.Value>{tour.isPublic ? 'На сайте' : 'Скрыта'}</Field.Value>
					<Field.Control>
						<Checkbox checked={tour.isPublic} onCheckedChange={isPublic.set}>Показывать на сайте</Checkbox>
					</Field.Control>
					<Field.Error/>
				</Field.Root>
			</Field.Mode>
			<div style={{ display: 'flex', gap: 8 }}>
				{isEditing
					? (
						<>
							<Button key='save' type='submit' variant={ButtonVariant.Primary}>Сохранить</Button>
							<Button
								key='cancel'
								onClick={() => {
									setTour(saved);
									setErrors({});
									setIsEditing(false);
								}}
							>
								Отменить
							</Button>
						</>
					)
					: (
						<Button
							key='edit'
							onClick={() => {
								setIsEditing(true);
							}}
						>
							Править
						</Button>
					)}
			</div>
		</form>
	);
}

const meta = {
	title: 'Форма',
	component: TourForm,
	args: { initialTour: emptyTour, initialEditing: true, onSave: fn() },
	parameters: { controls: { disable: true } }
} satisfies Meta<typeof TourForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Все контролы этапа. «Сохранить» отдаёт данные поддельному серверу, ошибки от него подсвечивают поля. */
export const Empty: Story = {
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Сохранить' }));
		await expect(await canvas.findByText('Введите название')).toBeVisible();

		await userEvent.type(canvas.getByRole('textbox', { name: /Название/ }), 'Ночной город');
		await expect(canvas.queryByText('Введите название')).toBeNull();
		await expect(canvas.getByText('Введите телефон')).toBeVisible();
	}
};

/** Открыта для чтения. «Отменить» возвращает прежние значения. */
export const ViewMode: Story = {
	args: { initialTour: savedTour, initialEditing: false },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Править' }));
		await userEvent.type(canvas.getByRole('textbox', { name: /Название/ }), ' 2');
		await userEvent.click(canvas.getByRole('button', { name: 'Отменить' }));
		await expect(canvas.getByText('Вечерний город')).toBeVisible();
	}
};
