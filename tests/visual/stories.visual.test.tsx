import '#styles/tokens.css';

import { composeStories } from '@storybook/react-vite';
import type { ComponentType } from 'react';
import { userEvent, within } from 'storybook/test';
import { beforeAll, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { applyTheme, themeNames } from '#storybook/themes';

import flagsUrl from '../../src/components/phone-input/flags.webp';
import largeFlagsUrl from '../../src/components/phone-input/flags@2x.webp';

type StoryModule = Parameters<typeof composeStories>[0];

type Story = ComponentType & {
	/**
	 * `screenshot.play`: снять после `play`. У остальных он кликает по контролу и испортил бы снимок.
	 * `screenshot.selector`: снять этот элемент. Окно и уведомления лежат в `body`, а не в кадре истории.
	 */
	parameters?: { screenshot?: { play?: boolean; selector?: string } };
	play?: (context: object) => Promise<void>;
};

const modules = import.meta.glob<StoryModule>('../../src/**/*.stories.tsx', { eager: true });

const toKebabCase = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase();

// Новая история попадает сюда сама
const shots = Object.entries(modules).flatMap(([path, module]) => {
	const component = path.replace(/^.*\/|\.stories\.tsx$/g, '');
	// При разборе через glob типы историй теряются
	const stories = composeStories(module) as Record<string, Story>;

	return Object.entries(stories).flatMap(([story, Story]) =>
		themeNames.map((theme) => ({ name: `${component}-${toKebabCase(story)}-${theme}`, Story, theme })));
});

beforeAll(async () => {
	// календарь обводит сегодняшний день
	vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 19, 12) });

	// иначе в кадр попал бы номер до загрузки правил и страна без флага
	await import('#phone');

	for (const url of [flagsUrl, largeFlagsUrl]) {
		const image = new Image();

		image.src = url;
		await image.decode();
	}
});

const getElement = (selector: string) => {
	const element = document.querySelector(selector);

	if (!element) {
		throw new Error(`Снимать нечего: нет ${selector}`);
	}

	return element;
};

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

	const frame = page.getByTestId('frame');

	if (Story.parameters?.screenshot?.play) {
		await Story.play?.({ canvas: within(frame.element() as HTMLElement), userEvent });
	}

	const { selector } = Story.parameters?.screenshot ?? {};

	await expect.element(selector ? page.elementLocator(getElement(selector)) : frame).toMatchScreenshot(name);
});
