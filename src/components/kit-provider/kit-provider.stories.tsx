import type { Meta, StoryObj } from '@storybook/react-vite';

import { useTranslate } from '#internal/use-translate';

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
	name: 'Встроенный русский'
};

export const English: Story = {
	name: 'Английский, словарь полный',
	args: {
		locale: 'en',
		messages: {
			noData: { en: 'No data' },
			selectedOfTotal: { en: '{selected} of {total}' }
		}
	}
};

export const PartialEnglish: Story = {
	name: 'Английский, переведён один текст',
	args: {
		locale: 'en',
		messages: { noData: { en: 'No data' } }
	}
};
