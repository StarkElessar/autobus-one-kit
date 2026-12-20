import '#styles/tokens.css';

import type { Preview } from '@storybook/react-vite';

import { KitProvider } from '#components/kit-provider';

import { applyTheme, type ThemeName, themeNames } from './themes';

const preview: Preview = {
	globalTypes: {
		theme: {
			description: 'Тема кита',
			toolbar: {
				title: 'Тема',
				icon: 'paintbrush',
				items: [...themeNames],
				dynamicTitle: true
			}
		},
		locale: {
			description: 'Язык кита',
			toolbar: {
				title: 'Язык',
				icon: 'globe',
				items: ['ru', 'en'],
				dynamicTitle: true
			}
		}
	},
	initialGlobals: { theme: 'classic', locale: 'ru' },
	decorators: [
		(Story, context) => {
			applyTheme(context.globals['theme'] as ThemeName);

			const locale = context.globals['locale'] as string;

			// на русском кит работает и без провайдера, истории это и показывают
			return locale === 'ru' ? <Story/> : <KitProvider locale={locale}><Story/></KitProvider>;
		}
	]
};

export default preview;
