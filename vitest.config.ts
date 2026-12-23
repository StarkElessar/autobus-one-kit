import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.ts';

/** Chromium для одного проекта. Имя обязательно: у двух проектов с одинаковым браузером оно иначе совпадёт. */
const chromium = (name: string) => ({
	enabled: true,
	headless: true,
	// полосы прокрутки занимают место, как у людей с мышью: иначе не видно, что окно под них заходит
	provider: playwright({ launchOptions: { ignoreDefaultArgs: name === 'browser' ? ['--hide-scrollbars'] : [] } }),
	instances: [{ browser: 'chromium' as const, name }],
	// с обычным допуском 0.1 снимок не замечает, что цвет стал чуть светлее
	// край иконки Chromium иногда сглаживает на точку иначе, без допуска CI падал бы случайно
	expect: { toMatchScreenshot: { comparatorOptions: { threshold: 0.01, allowedMismatchedPixels: 3 } } }
});

export default mergeConfig(viteConfig, defineConfig({
	// иначе Vite находит пакет уже во время прогона и перезагружает тесты
	optimizeDeps: {
		include: [
			'classnames',
			'fflate',
			'@floating-ui/dom',
			'@maskito/core',
			'@maskito/kit',
			'@maskito/react',
			'libphonenumber-js/min',
			'libphonenumber-js/metadata.min.json'
		]
	},
	test: {
		restoreMocks: true,
		projects: [
			{
				extends: true,
				test: {
					name: 'unit',
					environment: 'node',
					include: ['{src,scripts,stand,tests}/**/*.test.ts']
				}
			},
			{
				extends: true,
				test: {
					name: 'browser',
					include: ['src/**/*.browser.test.tsx'],
					// буфер обмена один на все файлы: параллельные тесты вставки подменяют друг другу текст
					fileParallelism: false,
					browser: chromium('browser')
				}
			},
			{
				extends: true,
				plugins: [storybookTest({ configDir: '.storybook' })],
				test: {
					name: 'storybook',
					browser: chromium('storybook')
				}
			},
			{
				extends: true,
				test: {
					name: 'visual',
					include: ['tests/visual/*.visual.test.tsx'],
					// обычное окно в 414px обрезает широкие истории
					browser: { ...chromium('visual'), viewport: { width: 1280, height: 900 } }
				}
			}
		]
	}
}));
