import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Button } from '#components/button';
import { infoCircleIcon } from '#icons';

import { Tooltip } from './index';

const meta = {
	component: Tooltip,
	decorators: [(Story) => <div style={{ width: 260, padding: '60px 160px' }}><Story/></div>],
	parameters: { screenshot: { play: true } },
	args: {
		content: 'Меняется сам, когда придёт оплата',
		children: <Button>Статус</Button>
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.tab();
		await expect(canvas.getByRole('tooltip')).toBeVisible();
	}
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Появляется при наведении, фокусе с клавиатуры и касании. */
export const Base: Story = {};

/** Значок рядом с фильтром. Это кнопка, чтобы до подсказки можно было дойти с клавиатуры. */
export const Icon: Story = {
	args: {
		content: (
			<>
				<b>Новая</b>
				{' ещё никто не открывал'}
				<br/>
				<b>В работе</b>
				{' есть ответственный'}
			</>
		),
		placement: 'right',
		children: <Button icon={infoCircleIcon} aria-label='О статусах'/>
	}
};

/** Над недоступной кнопкой подсказка появляется от мыши. */
export const Disabled: Story = {
	args: { content: 'Нет права удалять', placement: 'top', children: <Button disabled>Удалить</Button> },
	play: async ({ canvas, userEvent }) => {
		await userEvent.hover(canvas.getByRole('button'));
		await expect(await canvas.findByRole('tooltip')).toBeVisible();
	}
};
