import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentType, ReactNode } from 'react';
import { expect, fn } from 'storybook/test';

import { Field } from '#components/field';
import { Input } from '#components/input';

import { Tabs } from './index';

/** Тип значения Storybook из дженерика не выводит. */
interface StoryProps {
	defaultValue?: string | number | null;
	onValueChange?: () => void;
	children?: ReactNode;
}

const meta = {
	component: Tabs.Root as ComponentType<StoryProps>,
	subcomponents: { List: Tabs.List, Tab: Tabs.Tab, Panel: Tabs.Panel },
	args: {
		defaultValue: 'calls',
		onValueChange: fn(),
		children: (
			<>
				<Tabs.List aria-label='События'>
					<Tabs.Tab value='calls'>Звонки</Tabs.Tab>
					<Tabs.Tab value='meetings'>Встречи</Tabs.Tab>
					<Tabs.Tab value='site' disabled>Сайт</Tabs.Tab>
					<Tabs.Tab value='letters'>Письма</Tabs.Tab>
				</Tabs.List>
				<Tabs.Panel value='calls'>
					<Field.Root>
						<Field.Label>Клиент</Field.Label>
						<Field.Control><Input defaultValue='Иван'/></Field.Control>
					</Field.Root>
				</Tabs.Panel>
				<Tabs.Panel value='meetings'>Встреч пока нет</Tabs.Panel>
				<Tabs.Panel value='letters'>Писем пока нет</Tabs.Panel>
			</>
		)
	}
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

/** Стрелки влево и вправо сразу выбирают вкладку, недоступную пропускают. */
export const Default: Story = {
	play: async ({ args, canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('tab', { name: 'Встречи' }));
		await userEvent.keyboard('{ArrowRight}');
		await expect(args.onValueChange).toHaveBeenLastCalledWith('letters');
		await expect(canvas.getByRole('tabpanel')).toHaveTextContent('Писем пока нет');
	}
};

/** Не поместившиеся вкладки листают стрелки по краям. Выбранная всегда на виду. */
export const ManyTabs: Story = {
	decorators: (renderStory) => <div style={{ inlineSize: 600 }}>{renderStory()}</div>,
	args: {
		defaultValue: 8,
		children: (
			<>
				<Tabs.List aria-label='Файлы'>
					{Array.from({ length: 20 }, (_, index) => (
						<Tabs.Tab key={index} value={index}>{`Документ ${String(index + 1)}`}</Tabs.Tab>
					))}
				</Tabs.List>
				<Tabs.Panel value={8}>Девятый документ</Tabs.Panel>
			</>
		)
	}
};

/** Введённое остаётся после ухода с вкладки. Для того, что дорого создавать заново: просмотр файла, таблица с прокруткой. */
export const KeepMounted: Story = {
	args: {
		defaultValue: 'draft',
		children: (
			<>
				<Tabs.List aria-label='Заявка'>
					<Tabs.Tab value='draft'>Черновик</Tabs.Tab>
					<Tabs.Tab value='history'>История</Tabs.Tab>
				</Tabs.List>
				<Tabs.Panel value='draft' keepMounted><Input aria-label='Комментарий'/></Tabs.Panel>
				<Tabs.Panel value='history'>Изменений нет</Tabs.Panel>
			</>
		)
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(canvas.getByRole('textbox'), 'Перезвонить');
		await userEvent.click(canvas.getByRole('tab', { name: 'История' }));
		await userEvent.click(canvas.getByRole('tab', { name: 'Черновик' }));
		await expect(canvas.getByRole('textbox')).toHaveValue('Перезвонить');
	}
};
