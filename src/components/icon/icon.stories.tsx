import type { Meta, StoryObj } from '@storybook/react-vite';

import * as icons from '#icons';

import { Icon } from './index';

const meta = {
	component: Icon,
	args: { icon: icons.saveIcon }
} satisfies Meta<typeof Icon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllIcons: Story = {
	name: 'Все иконки',
	render: () => (
		<ul
			style={{
				display: 'grid',
				gridTemplateColumns: 'repeat(3, max-content)',
				gap: 12,
				margin: 0,
				padding: 0,
				listStyle: 'none'
			}}
		>
			{Object.entries(icons).map(([name, icon]) => (
				<li key={name} style={{ display: 'flex', gap: 8 }}>
					<Icon icon={icon}/>
					<code>{name}</code>
				</li>
			))}
		</ul>
	)
};
