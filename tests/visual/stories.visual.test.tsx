import '#styles/tokens.css';

import { composeStories } from '@storybook/react-vite';
import type { ComponentType } from 'react';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme, themeNames } from '#storybook/themes';

type StoryModule = Parameters<typeof composeStories>[0];

const modules = import.meta.glob<StoryModule>('../../src/**/*.stories.tsx', { eager: true });

const toKebabCase = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase();

// Новая история попадает сюда сама
const shots = Object.entries(modules).flatMap(([path, module]) => {
	const component = path.replace(/^.*\/|\.stories\.tsx$/g, '');
	// При разборе через glob типы историй теряются
	const stories = composeStories(module) as Record<string, ComponentType>;

	return Object.entries(stories).flatMap(([story, Story]) =>
		themeNames.map((theme) => ({ name: `${component}-${toKebabCase(story)}-${theme}`, Story, theme })));
});

test.for(shots)('$name', async ({ name, Story, theme }) => {
	applyTheme(theme);
	await render(
		<div
			data-testid='frame'
			style={{ width: 'fit-content', padding: 8, background: 'var(--autobus-color-surface)' }}
		>
			<Story/>
		</div>
	);

	await expect.element(page.getByTestId('frame')).toMatchScreenshot(name);
});
