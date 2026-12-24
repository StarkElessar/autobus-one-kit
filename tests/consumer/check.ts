/**
 * Ставит кит в пробный проект так, как его поставит настоящий: `pnpm test:consumer`.
 * Берёт рабочую папку вместе с незакоммиченными файлами. Нужна сеть: пакеты ставит npm.
 */
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

import { chromium } from 'playwright';
import type * as Vite from 'vite';

const root = resolve(import.meta.dirname, '../..');
// realpath: в macOS временная папка это ссылка, а Vite сверяет настоящие пути
const workDir = realpathSync(mkdtempSync(join(tmpdir(), 'autobus-one-kit-')));
const kitRepo = join(workDir, 'kit');
const consumer = join(workDir, 'consumer');
const installedKit = join(consumer, 'node_modules/@stark/autobus-one-kit');

/**
 * Окружение без личных и системных настроек npm и git: иначе проверяем свою машину, а не пакет.
 * GIT_DIR из git-хука к тому же отправил бы пробные коммиты в настоящий репозиторий.
 */
const env = {
	...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(npm|git)_/i.test(name))),
	NPM_CONFIG_USERCONFIG: join(workDir, 'no-user-npmrc'),
	NPM_CONFIG_GLOBALCONFIG: join(workDir, 'no-global-npmrc'),
	GIT_CONFIG_GLOBAL: '/dev/null',
	GIT_CONFIG_NOSYSTEM: '1'
};

const run = async (cwd: string, command: string, ...args: string[]): Promise<string> => {
	const { stdout } = await promisify(execFile)(command, args, { cwd, env, timeout: 300_000 });

	return stdout;
};

const npm = (...args: string[]) => run(consumer, 'npx', '-y', 'npm@12.2.3', ...args);
const node = (script: string, ...args: string[]) => run(consumer, process.execPath, join('node_modules', script), ...args);
const git = (...args: string[]) => run(kitRepo, 'git', '-c', 'user.name=check', '-c', 'user.email=check@localhost', ...args);

const expect = (condition: boolean, problem: string): void => {
	if (!condition) {
		throw new Error(problem);
	}
};

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as unknown;

const readVersion = (dir: string) => (readJson(join(dir, 'package.json')) as { version: string }).version;

/** Выпускает версию кита: коммит и тег в пробном репозитории. Возвращает адрес для npm. */
const release = async (version: string): Promise<string> => {
	const manifestPath = join(kitRepo, 'package.json');

	writeFileSync(manifestPath, JSON.stringify({ ...readJson(manifestPath) as object, version }));
	await git('add', '-A');
	await git('commit', '-q', '-m', version);
	await git('tag', version);

	return `git+${pathToFileURL(kitRepo).href}#${version}`;
};

const prepare = async (): Promise<void> => {
	const files = await run(root, 'git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard');

	for (const file of files.split('\0')) {
		// удалённый, но ещё не закоммиченный файл git тоже перечисляет
		if (file && existsSync(join(root, file))) {
			cpSync(join(root, file), join(kitRepo, file));
		}
	}

	await git('init', '-q');
	cpSync(join(import.meta.dirname, 'template'), consumer, { recursive: true });
	renameSync(join(consumer, '.npmrc.template'), join(consumer, '.npmrc'));

	// настройки TypeScript у проекта мягче, чем у кита: ошибка бывает видна только там
	const parts = readdirSync(join(root, 'src/components')).concat('excel', 'icons', 'phone');

	writeFileSync(
		join(consumer, 'src/all.ts'),
		parts.map((part, index) => `export * as part${String(index)} from '@stark/autobus-one-kit/${part}';\n`).join('')
	);
};

const checkInstall = async (): Promise<void> => {
	const cleanInstall = async (version: string): Promise<void> => {
		rmSync(join(consumer, 'node_modules'), { recursive: true });
		await npm('ci');
		expect(readVersion(installedKit) === version, `После npm ci стоит не ${version}`);
	};

	await npm('install', await release('0.0.1'));
	await cleanInstall('0.0.1');
	await npm('install', '--allow-git=all', await release('0.0.2'));
	await cleanInstall('0.0.2');
};

const checkFiles = (): void => {
	const files = readdirSync(installedKit, { recursive: true, encoding: 'utf8' });
	const extra = files.filter((file) => /\.(test|stories)\.|__screenshots__|^(stand|tests|docs|scripts)\b/.test(file));
	const lost = ['LICENSE', 'LICENSE-APACHE', 'NOTICE'].filter((file) => !files.includes(file));

	expect(extra.length === 0, `Лишнее в пакете: ${extra.join(', ')}`);
	expect(lost.length === 0, `Нет в пакете: ${lost.join(', ')}`);
	expect(!existsSync(join(consumer, 'node_modules/@progress')), 'Вместе с китом поставились пакеты Kendo');
};

const checkTypes = async (): Promise<void> => {
	await node('typescript/lib/tsc.js', '-p', 'tsconfig.backoffice.json');
	await node('typescript-5/lib/tsc.js', '-p', 'tsconfig.cms.json');
};

const checkBuild = async (): Promise<void> => {
	await node('vite/bin/vite.js', 'build');

	const modules = readJson(join(consumer, 'dist/modules.json')) as { id: string; file: string }[];
	/** В каких файлах сборки лежит модуль, без повторов. `index` это главный. */
	const filesOf = (part: string) => [...new Set(modules.filter(({ id }) => id.includes(part)).map(({ file }) => file))].join(', ');
	const count = (part: string) => modules.filter(({ id }) => id.includes(part)).length;

	expect(count('/react/cjs/react.production.js') === 1, `React в сборке: ${String(count('/react/cjs/react.production.js'))}`);
	expect(filesOf('/icons/save-icon') === 'index', 'В главном файле нет нужной иконки');
	expect(count('/icons/trash-icon') === 0, 'В сборку попала лишняя иконка');

	const formOnly = [
		'/kit-provider/', '/window/', '/tabs/', '/expansion-panel/', '/main-menu/', '/internal/calendar-base',
		'/internal/date/', '/internal/message-outlet', '/internal/toast-outlet',
		'/@maskito/', '/@floating-ui/', '/@tanstack/'
	];

	for (const part of formOnly) {
		expect(filesOf(part) === 'form', `${part} нужен только форме, а лежит в ${filesOf(part)}`);
	}

	expect(filesOf('/libphonenumber-js/') === 'phone', `Правила номеров лежат не в отдельном файле, а в ${filesOf('/libphonenumber-js/')}`);
};

const checkPage = async (url: string | undefined): Promise<void> => {
	const browser = await chromium.launch();

	try {
		const page = await browser.newPage();
		const errors: string[] = [];

		page.on('pageerror', (error) => errors.push(error.message));
		// стили, картинка флагов, правила номеров
		page.on('response', (response) => {
			if (!response.ok() && response.status() !== 304) {
				errors.push(`${String(response.status())} ${response.url()}`);
			}
		});
		await page.goto(url ?? '');

		const styles = await page.getByRole('button', { name: 'Сохранить' }).evaluate((button) => {
			const { backgroundColor, height, letterSpacing, wordSpacing } = getComputedStyle(button);

			return [backgroundColor, height, letterSpacing, wordSpacing].join(' | ');
		});

		expect(styles === 'rgb(217, 236, 245) | 30px | 1px | 2px', `Вид кнопки: ${styles}`);

		await page.getByRole('textbox', { name: 'Телефон' }).pressSequentially('89123456789');
		await page.getByRole('button', { name: 'Отправить' }).click();
		await page.locator('output', { hasText: /./ }).waitFor();

		const sent = await page.locator('output').textContent();

		const flagsUrl = await page.locator('[data-country="ru"]').first()
			.evaluate((flag) => /url\("(.*?)"\)/.exec(getComputedStyle(flag).backgroundImage)?.[1] ?? '');
		const flags = await page.request.get(flagsUrl);

		expect(await page.getByRole('menuitem').count() === 2, 'Пункты закрытого меню уже на странице');
		await page.getByRole('textbox', { name: 'Дата' }).fill('1.2.26');
		await page.getByRole('textbox', { name: 'Дата' }).press('Enter');
		expect(await page.getByRole('textbox', { name: 'Выезд' }).inputValue() === '01.02.2026 00:00', 'Дата не дошла до страницы');
		await page.getByRole('menuitem', { name: 'CRM' }).hover();
		await page.getByRole('menuitem', { name: 'Клиенты' }).click();
		await page.getByRole('tab', { name: 'Вторая' }).click();
		await page.getByText('Внутри блока').waitFor();

		// прокрутка закрывает меню, а место для него внизу страницы
		await page.getByText('Правая кнопка').scrollIntoViewIfNeeded();
		await page.evaluate(() => new Promise((resolve) => {
			requestAnimationFrame(() => requestAnimationFrame(resolve));
		}));
		await page.getByText('Правая кнопка').click({ button: 'right' });
		await page.getByRole('menuitem', { name: 'Править' }).click();
		await page.getByRole('dialog', { name: 'Окно' }).waitFor();
		await page.keyboard.press('Escape');
		await page.getByRole('alertdialog', { name: 'Закрыть окно?' }).waitFor();
		await page.keyboard.press('Enter');
		await page.getByText('Окно закрыто').waitFor();
		expect(await page.getByRole('dialog').count() === 0, 'Окно не закрылось');

		expect(flags.headers()['content-type'] === 'image/webp', `Картинка флагов: ${flagsUrl}`);
		expect(sent === '+79123456789', `Телефон на странице: ${String(sent)}`);
		expect(errors.length === 0, `Ошибки на странице: ${errors.join('; ')}`);
	}
	finally {
		await browser.close();
	}
};

const checkPages = async (): Promise<void> => {
	// Vite самого потребителя, а не кита
	const vitePath = createRequire(join(consumer, 'package.json')).resolve('vite');
	const vite = await import(pathToFileURL(vitePath).href) as typeof Vite;

	const preview = await vite.preview({ root: consumer, logLevel: 'error' });
	await checkPage(preview.resolvedUrls?.local[0]).finally(() => preview.close());

	const dev = await vite.createServer({ root: consumer, logLevel: 'error' });
	await dev.listen().then(() => checkPage(dev.resolvedUrls?.local[0])).finally(() => dev.close());
};

const steps = {
	'установка и смена версии через npm': checkInstall,
	'состав пакета': checkFiles,
	'типы в TypeScript 6.0 и 5.9': checkTypes,
	'сборка без лишнего': checkBuild,
	'страница в сборке и в dev': checkPages
};

try {
	await prepare();

	for (const [name, check] of Object.entries(steps)) {
		process.stdout.write(`${name}: `);
		await check();
		process.stdout.write('ok\n');
	}
}
catch (error) {
	// tsc пишет ошибки в stdout, остальные программы в stderr, он уже внутри message
	const { message, stdout = '' } = error as Error & { stdout?: string };

	process.stdout.write(`ошибка\n${message}\n${stdout}\n`);
	process.exitCode = 1;
}
finally {
	rmSync(workDir, { recursive: true, force: true });
}
