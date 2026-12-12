import '#styles/tokens.css';

import type { Preview } from '@storybook/react-vite';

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
		}
	},
	initialGlobals: { theme: 'classic' },
	decorators: [
		(Story, context) => {
			applyTheme(context.globals['theme'] as ThemeName);

			return <Story/>;
		}
	]
};

export default preview;
