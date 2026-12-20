import type { Meta, StoryObj } from '@storybook/react-vite';

import { useTranslate } from '#internal/kit-context';

import { KitProvider } from './index';

/** Все тексты кита на текущем языке. */
function Texts() {
	const translate = useTranslate();

	return (
		<ul>
			<li>{translate('noData')}</li>
			<li>{translate('selectedOfTotal', { selected: 2, total: 5 })}</li>
		</ul>
	);
}

const meta = {
	component: KitProvider,
	args: { children: <Texts/> }
} satisfies Meta<typeof KitProvider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Russian: Story = {
	name: 'Русский, встроенный'
};

export const English: Story = {
	name: 'Английский, встроенный',
	args: { locale: 'en' }
};

const common = {
	noData: { tr: 'Veri yok' },
	selectedOfTotal: { tr: '{selected} / {total}' }
};
const site = { noData: { tr: 'Sipariş yok' } };

export const Layers: Story = {
	name: 'Турецкий: общий словарь и поверх него словарь сайта',
	args: {
		locale: 'tr',
		messages: [common, site]
	}
};
