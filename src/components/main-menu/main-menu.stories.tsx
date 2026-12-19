import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';

import { Menu } from '#components/menu';

import { MainMenu } from './index';

const meta = {
	component: MainMenu,
	decorators: [(Story) => <div style={{ inlineSize: 600, blockSize: 160 }}><Story/></div>],
	parameters: { layout: 'fullscreen' },
	args: {
		'aria-label': 'Главное меню',
		children: (
			<>
				<Menu.Item href='#main' current>Главная</Menu.Item>
				<Menu.Sub label='CRM'>
					<Menu.Item href='#messengers'>Мессенджеры</Menu.Item>
					<Menu.Item href='#clients'>Клиенты</Menu.Item>
					<Menu.Sub label='Ещё'>
						<Menu.Item href='#archive'>Архив</Menu.Item>
						<Menu.Item href='#sources'>Источники заявок</Menu.Item>
					</Menu.Sub>
				</Menu.Sub>
				<Menu.Sub label='Отчёты'>
					<Menu.Item href='#sales'>Продажи</Menu.Item>
				</Menu.Sub>
			</>
		),
		end: <Menu.Item onSelect={fn()}>Создать задачу</Menu.Item>
	}
} satisfies Meta<typeof MainMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Наведение открывает меню через 200 мс, клик сразу. До открытия его пунктов в DOM нет. */
export const Default: Story = {};

export const Opened: Story = {
	parameters: { screenshot: { play: true } },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('menuitem', { name: 'CRM' }));
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowRight}');
		await waitFor(() => expect(canvas.getByRole('menuitem', { name: 'Архив' })).toHaveFocus());
	}
};

/** Лишнее листают стрелки по краям, пункты справа остаются на виду. */
export const Narrow: Story = {
	decorators: [(Story) => <div style={{ inlineSize: 280 }}><Story/></div>]
};
