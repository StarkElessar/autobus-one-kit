import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fireEvent, screen } from 'storybook/test';

import { Button, ButtonVariant } from '#components/button';
import { ContextMenu } from '#components/context-menu';
import { DialogIcon, showConfirm } from '#components/dialog';
import { DropDownButton } from '#components/drop-down-button';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { KitProvider } from '#components/kit-provider';
import { Menu } from '#components/menu';
import { PhoneInput } from '#components/phone-input';
import { showToast, ToastKind } from '#components/toast';
import { Tooltip } from '#components/tooltip';
import { Window } from '#components/window';
import { pencilIcon, trashIcon } from '#icons';

interface Order {
	id: number;
	name: string;
	phone: string;
	tour: string;
}

const tours = ['Вечерний город', 'Замки за один день', 'Старый порт'];

const rowStyle = {
	fontFamily: 'var(--autobus-font-family)',
	display: 'flex',
	gap: 12,
	alignItems: 'center',
	width: 480,
	padding: 6
};

const initialOrders: Order[] = [
	{ id: 1, name: 'Анна', phone: '+79123456789', tour: 'Вечерний город' },
	{ id: 2, name: 'Борис', phone: '', tour: 'Старый порт' }
];

interface TourWindowProps {
	onSelect: (tour: string) => void;
	onClose: () => void;
}

/** Открывается поверх окна заявки. */
function TourWindow({ onSelect, onClose }: TourWindowProps) {
	return (
		<Window.Root title='Экскурсия' width={320} onClose={onClose}>
			<Window.Content>
				{tours.map((tour) => (
					<p key={tour}>
						<Button
							onClick={() => {
								onSelect(tour);
							}}
						>
							{tour}
						</Button>
					</p>
				))}
			</Window.Content>
		</Window.Root>
	);
}

interface OrderWindowProps {
	order: Order;
	onSave: (order: Order) => void;
	onClose: () => void;
}

function OrderWindow({ order, onSave, onClose }: OrderWindowProps) {
	const [draft, setDraft] = useState(order);
	const [isSelecting, setIsSelecting] = useState(false);

	const save = async () => {
		if (await showConfirm({ title: 'Сохранить заявку?', icon: DialogIcon.Question })) {
			onSave(draft);
			showToast({ kind: ToastKind.Success, content: 'Заявка сохранена' });
		}
	};

	return (
		<>
			<Window.Root title={`Заявка ${String(order.id)}`} modal width={480} onClose={onClose}>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void save();
					}}
				>
					<Window.Content>
						<Field.Root>
							<Field.Label>Имя</Field.Label>
							<Field.Control>
								<Input
									value={draft.name}
									onValueChange={(name) => {
										setDraft({ ...draft, name });
									}}
								/>
							</Field.Control>
						</Field.Root>
						<Field.Root>
							<Field.Label>Телефон</Field.Label>
							<Field.Control>
								<PhoneInput
									value={draft.phone}
									onValueChange={(phone) => {
										setDraft({ ...draft, phone });
									}}
								/>
							</Field.Control>
						</Field.Root>
						<Field.Root>
							<Field.Label>Экскурсия</Field.Label>
							<Field.Control>
								<Button
									onClick={() => {
										setIsSelecting(true);
									}}
								>
									{draft.tour}
								</Button>
							</Field.Control>
						</Field.Root>
					</Window.Content>
					<Window.Actions>
						<Button type='submit' variant={ButtonVariant.Primary}>Сохранить</Button>
						<Button onClick={onClose}>Отмена</Button>
					</Window.Actions>
				</form>
			</Window.Root>
			{isSelecting && (
				<TourWindow
					onSelect={(tour) => {
						setDraft({ ...draft, tour });
						setIsSelecting(false);
					}}
					onClose={() => {
						setIsSelecting(false);
					}}
				/>
			)}
		</>
	);
}

function OrdersPage() {
	const [orders, setOrders] = useState(initialOrders);
	const [editedId, setEditedId] = useState<number | null>(null);
	const edited = orders.find(({ id }) => id === editedId);

	const remove = async ({ id, name }: Order) => {
		const isConfirmed = await showConfirm({
			title: 'Удалить заявку?',
			content: name,
			icon: DialogIcon.Warning,
			confirmText: 'Удалить',
			focusCancel: true
		});

		if (isConfirmed) {
			setOrders((current) => current.filter((order) => order.id !== id));
			showToast({ kind: ToastKind.Info, content: 'Заявка удалена' });
		}
	};

	const getActions = (order: Order) => (
		<>
			<Menu.Item
				icon={pencilIcon}
				onSelect={() => {
					setEditedId(order.id);
				}}
			>
				Править
			</Menu.Item>
			<Menu.Separator/>
			<Menu.Item icon={trashIcon} onSelect={() => void remove(order)}>Удалить</Menu.Item>
		</>
	);

	return (
		<KitProvider>
			{orders.map((order) => (
				<ContextMenu key={order.id} aria-label='Заявка' items={() => getActions(order)}>
					<div style={rowStyle}>
						<span style={{ flex: 1 }}>{order.name}</span>
						<span>{order.tour}</span>
						<Tooltip content='Править или удалить'>
							<DropDownButton items={() => getActions(order)}>Действия</DropDownButton>
						</Tooltip>
					</div>
				</ContextMenu>
			))}
			{edited && (
				<OrderWindow
					order={edited}
					onSave={(saved) => {
						setOrders(orders.map((order) => order.id === saved.id ? saved : order));
						setEditedId(null);
					}}
					onClose={() => {
						setEditedId(null);
					}}
				/>
			)}
		</KitProvider>
	);
}

const meta = {
	title: 'Страница',
	component: OrdersPage,
	parameters: { controls: { disable: true } }
} satisfies Meta<typeof OrdersPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Меню по правой кнопке открывает окно, из него открывается второе, сохранение спрашивает и показывает уведомление. */
export const Base: Story = {
	play: async ({ canvas, userEvent }) => {
		await fireEvent.contextMenu(canvas.getByText('Анна'));
		await userEvent.click(await screen.findByRole('menuitem', { name: 'Править' }));
		await expect(await screen.findByRole('dialog', { name: 'Заявка 1' })).toBeVisible();
	}
};
