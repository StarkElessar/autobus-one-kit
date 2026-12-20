import '#styles/tokens.css';

import { type ReactNode, startTransition, StrictMode, useEffect, useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { DropDownButton } from '#components/drop-down-button';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { Menu } from '#components/menu';
import { PhoneInput } from '#components/phone-input';
import { Window } from '#components/window';
import { applyTheme } from '#storybook/themes';

import { Tabs } from './index';

const tab = (name: string) => page.getByRole('tab', { name, exact: true });
const selected = () => page.getByRole('tab').elements()
	.filter(({ ariaSelected }) => ariaSelected === 'true')
	.map(({ textContent }) => textContent);
/** Вкладки, на которые заходит Tab. */
const stops = () => page.getByRole('tab').elements()
	.filter((element) => (element as HTMLElement).tabIndex === 0)
	.map(({ textContent }) => textContent);
const focused = () => document.activeElement?.textContent;

const list = (
	<Tabs.List aria-label='События'>
		<Tabs.Tab value='calls'>Звонки</Tabs.Tab>
		<Tabs.Tab value='site' disabled>Сайт</Tabs.Tab>
		<Tabs.Tab value='letters'>Письма</Tabs.Tab>
		<Tabs.Tab value='sms'>Смс</Tabs.Tab>
	</Tabs.List>
);

const panels = (
	<>
		<Tabs.Panel value='calls'>Список звонков</Tabs.Panel>
		<Tabs.Panel value='letters'><Input aria-label='Тема'/></Tabs.Panel>
		<Tabs.Panel value='sms'>Список смс</Tabs.Panel>
	</>
);

/** Выбором управляет страница, кнопка переключает на письма и обратно. */
function Switcher({ children }: { children: ReactNode }) {
	const [value, setValue] = useState<'calls' | 'letters'>('calls');

	useEffect(() => {
		const handleSwitch = () => {
			setValue((previous) => previous === 'calls' ? 'letters' : 'calls');
		};

		document.addEventListener('switch-tab', handleSwitch);

		return () => {
			document.removeEventListener('switch-tab', handleSwitch);
		};
	}, []);

	return (
		<Tabs.Root value={value} onValueChange={setValue}>
			{list}
			{children}
		</Tabs.Root>
	);
}

const switchTab = () => document.dispatchEvent(new Event('switch-tab'));

beforeEach(async () => {
	applyTheme('classic');
	await page.viewport(1000, 700);
	// курсор остаётся там, где его бросил прошлый тест
	await userEvent.unhover(document.body);
});

test('TB-1: клик выбирает вкладку, повторный событие не присылает', async () => {
	const onValueChange = vi.fn();

	await render(<Tabs.Root defaultValue='calls' onValueChange={onValueChange}>{list}{panels}</Tabs.Root>);
	expect(selected()).toEqual(['Звонки']);
	expect(onValueChange).not.toHaveBeenCalled();

	await tab('Смс').click();
	await tab('Смс').click();

	expect(onValueChange.mock.calls).toEqual([['sms']]);
	expect(selected()).toEqual(['Смс']);
	await expect.element(page.getByRole('tabpanel', { name: 'Смс' })).toHaveTextContent('Список смс');
	expect(tab('Смс').element().getAttribute('aria-controls')).toBe(page.getByRole('tabpanel').element().id);
});

test('TB-1: пробел в значении не рвёт связь вкладки с панелью', async () => {
	await render(
		<Tabs.Root defaultValue='новая заявка'>
			<Tabs.List><Tabs.Tab value='новая заявка'>Заявка</Tabs.Tab></Tabs.List>
			<Tabs.Panel value='новая заявка'>Текст</Tabs.Panel>
		</Tabs.Root>
	);

	await expect.element(page.getByRole('tabpanel', { name: 'Заявка' })).toBeVisible();
});

test('TB-1: страница может не согласиться', async () => {
	const onValueChange = vi.fn();

	await render(<Tabs.Root value='calls' onValueChange={onValueChange}>{list}{panels}</Tabs.Root>);
	await tab('Смс').click();

	expect(onValueChange).toHaveBeenCalledOnce();
	expect(selected()).toEqual(['Звонки']);
	await expect.element(page.getByRole('tabpanel')).toHaveTextContent('Список звонков');
});

test('TB-1: onClick страницы может отменить выбор', async () => {
	await render(
		<Tabs.Root defaultValue={1}>
			<Tabs.List>
				<Tabs.Tab value={1}>Первая</Tabs.Tab>
				<Tabs.Tab
					value={2}
					onClick={(event) => {
						event.preventDefault();
					}}
				>
					Вторая
				</Tabs.Tab>
			</Tabs.List>
		</Tabs.Root>
	);
	await tab('Вторая').click();

	expect(selected()).toEqual(['Первая']);
});

test('TB-2: стрелки ходят по кругу и сразу выбирают, недоступная пропускается', async () => {
	await render(<Tabs.Root defaultValue='calls'>{list}{panels}</Tabs.Root>);
	await tab('Звонки').click();

	const path = [];

	for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
		await userEvent.keyboard(`{${key}}`);
		path.push([focused(), ...selected()]);
	}

	expect(path).toEqual(['Письма', 'Смс', 'Звонки', 'Смс', 'Звонки', 'Смс'].map((name) => [name, name]));
});

test('TB-2: с Alt, Ctrl и Cmd стрелки остаются браузеру', async () => {
	await render(<Tabs.Root defaultValue='calls'>{list}{panels}</Tabs.Root>);
	await tab('Звонки').click();

	const event = new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true });

	tab('Звонки').element().dispatchEvent(event);

	expect(event.defaultPrevented).toBe(false);
	expect(selected()).toEqual(['Звонки']);
});

test('TB-2: поле с autoFocus не забирает фокус у стрелок', async () => {
	await render(
		<Tabs.Root defaultValue='calls'>
			{list}
			<Tabs.Panel value='letters'><Input aria-label='Тема' autoFocus/></Tabs.Panel>
		</Tabs.Root>
	);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	expect(focused()).toBe('Письма');

	await userEvent.keyboard('{ArrowRight}');
	expect(selected()).toEqual(['Смс']);
});

test('TB-2: стрелки в поле внутри полосы вкладки не переключают', async () => {
	await render(
		<Tabs.Root defaultValue='calls'>
			<Tabs.List>
				<Tabs.Tab value='calls'>Звонки</Tabs.Tab>
				<Tabs.Tab value='sms'>Смс</Tabs.Tab>
				<Input aria-label='Поиск'/>
			</Tabs.List>
		</Tabs.Root>
	);
	await userEvent.click(page.getByRole('textbox'));
	await userEvent.keyboard('{ArrowLeft}');

	expect(selected()).toEqual(['Звонки']);
	await expect.element(page.getByRole('textbox')).toHaveFocus();
});

test('TB-3: Tab заходит на выбранную, потом в поле панели', async () => {
	await render(<Tabs.Root defaultValue='letters'>{list}{panels}</Tabs.Root>);

	await userEvent.tab();
	expect(focused()).toBe('Письма');
	await userEvent.tab();
	await expect.element(page.getByRole('textbox')).toHaveFocus();
});

test('TB-3: панель без полей принимает фокус сама, пока поле не появилось', async () => {
	const example = (content: ReactNode) => (
		<Tabs.Root defaultValue='calls'>{list}<Tabs.Panel value='calls'>{content}</Tabs.Panel></Tabs.Root>
	);
	const screen = await render(example('Список звонков'));
	const panel = page.getByRole('tabpanel');

	await userEvent.tab();
	await userEvent.tab();
	await expect.element(panel).toHaveFocus();

	await screen.rerender(example(<Input aria-label='Тема'/>));
	await expect.element(panel).not.toHaveAttribute('tabindex');

	await screen.rerender(example(<Input aria-label='Тема' disabled/>));
	await expect.element(panel).toHaveAttribute('tabindex', '0');
});

test.each([['выбранной нет', null], ['выбрана несуществующая', 'old'], ['выбрана недоступная', 'site']])(
	'TB-4: %s, Tab заходит на первую доступную',
	async (_, value) => {
		const onValueChange = vi.fn();

		await render(<Tabs.Root value={value} onValueChange={onValueChange}>{list}{panels}</Tabs.Root>);
		await userEvent.tab();

		expect(focused()).toBe('Звонки');
		expect(onValueChange).not.toHaveBeenCalled();
	}
);

test('TB-4: выбранная исчезла, потом вернулась', async () => {
	const example = (hasLetters: boolean) => (
		<Tabs.Root value='letters'>
			<Tabs.List>
				<Tabs.Tab value='calls'>Звонки</Tabs.Tab>
				{hasLetters && <Tabs.Tab value='letters'>Письма</Tabs.Tab>}
			</Tabs.List>
		</Tabs.Root>
	);
	const screen = await render(example(true));

	await vi.waitFor(() => {
		expect(stops()).toEqual(['Письма']);
	});
	await screen.rerender(example(false));
	await vi.waitFor(() => {
		expect(stops()).toEqual(['Звонки']);
	});
	await screen.rerender(example(true));
	await vi.waitFor(() => {
		expect(stops()).toEqual(['Письма']);
	});
});

test('TB-4: вход один и идёт за выбором, даже если выбранная стала недоступной', async () => {
	const example = (isDisabled: boolean) => (
		<Tabs.Root defaultValue='calls'>
			<Tabs.List>
				<Tabs.Tab value='calls'>Звонки</Tabs.Tab>
				<Tabs.Tab value='sms' disabled={isDisabled}>Смс</Tabs.Tab>
			</Tabs.List>
		</Tabs.Root>
	);
	const screen = await render(example(false));

	await tab('Смс').click();
	await vi.waitFor(() => {
		expect(stops()).toEqual(['Смс']);
	});
	await screen.rerender(example(true));
	await vi.waitFor(() => {
		expect(stops()).toEqual(['Звонки']);
	});
	expect(selected()).toEqual(['Смс']);
});

/** Сообщает, когда создан и когда сняты его эффекты. */
function Probe({ log }: { log: (event: string) => void }) {
	useEffect(() => {
		log('подключён');

		return () => {
			log('снят');
		};
	}, [log]);

	return <Input aria-label='Черновик'/>;
}

test.each([[false, ''], [true, 'Привет']])('TB-5: keepMounted %s, после возврата в поле «%s»', async (keepMounted, text) => {
	const log = vi.fn();

	await render(
		<Tabs.Root defaultValue='calls'>
			{list}
			<Tabs.Panel value='letters' keepMounted={keepMounted}><Probe log={log}/></Tabs.Panel>
		</Tabs.Root>
	);
	expect(log).not.toHaveBeenCalled();
	expect(document.querySelector('input')).toBeNull();

	await tab('Письма').click();
	await page.getByRole('textbox').fill('Привет');
	await tab('Смс').click();

	expect(log.mock.calls).toEqual([['подключён'], ['снят']]);
	expect(document.querySelector('input') !== null).toBe(keepMounted);
	expect(page.getByRole('textbox').elements()).toEqual([]);

	await tab('Письма').click();
	await expect.element(page.getByRole('textbox')).toHaveValue(text);
});

test('TB-6: список стран закрывается вместе с вкладкой, Esc достаётся окну', async () => {
	const onClose = vi.fn();

	await render(
		<StrictMode>
			<Window.Root title='Заявка' modal onClose={onClose}>
				<Window.Content>
					<Switcher>
						<Tabs.Panel value='calls' keepMounted><PhoneInput aria-label='Телефон' defaultValue='+79123456789'/></Tabs.Panel>
					</Switcher>
				</Window.Content>
			</Window.Root>
		</StrictMode>
	);
	// пока правила номеров не загрузились, список стран не открывается
	await expect.element(page.getByRole('textbox', { name: 'Телефон' })).toHaveValue('+7 912 345-67-89');
	await userEvent.click(page.getByRole('button', { name: /Россия/ }));
	await expect.element(page.getByRole('listbox')).toBeVisible();

	switchTab();
	await expect.element(tab('Письма')).toHaveFocus();
	await userEvent.keyboard('{Escape}');
	expect(onClose).toHaveBeenCalledOnce();

	switchTab();
	await expect.element(page.getByRole('textbox', { name: 'Телефон' })).toBeVisible();
	expect(page.getByRole('listbox').elements()).toEqual([]);
	expect(focused()).toBe('Письма');
});

test('TB-6: меню после возврата закрыто и фокус у вкладки не забирает', async () => {
	await render(
		<Switcher>
			<Tabs.Panel value='calls' keepMounted>
				<DropDownButton items={<Menu.Item>Удалить</Menu.Item>}>Действия</DropDownButton>
			</Tabs.Panel>
		</Switcher>
	);
	await userEvent.click(page.getByRole('button', { name: 'Действия' }));
	await expect.element(page.getByRole('menu')).toBeVisible();

	switchTab();
	await expect.element(tab('Письма')).toHaveFocus();
	switchTab();
	await expect.element(page.getByRole('button', { name: 'Действия' })).toHaveAttribute('aria-expanded', 'false');
	expect(page.getByRole('menu').elements()).toEqual([]);
	expect(focused()).toBe('Письма');
});

test.each([false, true])('TB-7: фокус из закрытой страницей панели уходит на новую вкладку, keepMounted %s', async (keepMounted) => {
	await render(
		<Switcher>
			<Tabs.Panel value='calls' keepMounted={keepMounted}><Input aria-label='Имя'/></Tabs.Panel>
			<Tabs.Panel value='letters'>Письма клиента</Tabs.Panel>
		</Switcher>
	);
	await userEvent.click(page.getByRole('textbox'));
	switchTab();

	await expect.element(tab('Письма')).toHaveFocus();
});

test.each([['до', false], ['после', true]])('TB-7: autoFocus в новой панели важнее, панель %s прежней', async (_, isAfter) => {
	const next = <Tabs.Panel value='letters'><Input aria-label='Тема' autoFocus/></Tabs.Panel>;

	await render(
		<StrictMode>
			<Switcher>
				{!isAfter && next}
				<Tabs.Panel value='calls'><Input aria-label='Имя' autoFocus/></Tabs.Panel>
				{isAfter && next}
			</Switcher>
		</StrictMode>
	);
	await expect.element(page.getByRole('textbox', { name: 'Имя' })).toHaveFocus();
	switchTab();

	await expect.element(page.getByRole('textbox', { name: 'Тема' })).toHaveFocus();
});

test('TB-7: фокуса не было нигде, вкладка его не берёт', async () => {
	await render(<Switcher>{panels}</Switcher>);
	switchTab();
	await expect.element(tab('Письма')).toHaveAttribute('aria-selected', 'true');

	expect(document.activeElement).toBe(document.body);
});

test('TB-7: если фокус был не в панели, он остаётся на месте', async () => {
	await render(
		<>
			<Input aria-label='Поиск'/>
			<Switcher>{panels}</Switcher>
		</>
	);
	await userEvent.click(page.getByRole('textbox', { name: 'Поиск' }));
	switchTab();
	await expect.element(tab('Письма')).toHaveAttribute('aria-selected', 'true');

	await expect.element(page.getByRole('textbox', { name: 'Поиск' })).toHaveFocus();
});

const years = (value: number) => (
	<div data-testid='frame' style={{ inlineSize: 400, paddingBlock: 2000 }}>
		<Tabs.Root defaultValue={value}>
			<Tabs.List data-testid='years'>
				{Array.from({ length: 20 }, (_, index) => (
					<Tabs.Tab key={index} value={index}>{`Год ${String(2000 + index)}`}</Tabs.Tab>
				))}
			</Tabs.List>
		</Tabs.Root>
	</div>
);

const isInView = (name: string) => {
	const { left, right } = tab(name).element().getBoundingClientRect();
	const strip = page.getByTestId('years').element().getBoundingClientRect();

	return left >= strip.left && right <= strip.right;
};

const arrows = () => [...page.getByTestId('years').element().querySelectorAll<HTMLButtonElement>('button:not([role])')];

test('TB-8: выбранная вкладка сразу в видимой части, страница стоит на месте', async () => {
	await render(years(15));

	await vi.waitFor(() => {
		expect(arrows()).toHaveLength(2);
	});
	expect(isInView('Год 2015')).toBe(true);
	expect(isInView('Год 2000')).toBe(false);
	expect(window.scrollY).toBe(0);
});

test('TB-8: стрелки листают полосу и гаснут у края, фокус не забирают', async () => {
	await render(years(0));
	await vi.waitFor(() => {
		expect(arrows().map(({ ariaDisabled }) => ariaDisabled)).toEqual(['true', null]);
	});

	const [back, forward] = arrows();

	if (!back || !forward) {
		throw new Error('Стрелок нет');
	}

	await userEvent.click(forward);
	await vi.waitFor(() => {
		expect(isInView('Год 2000')).toBe(false);
	});
	await vi.waitFor(() => {
		expect(back.ariaDisabled).toBeNull();
	});
	expect(document.activeElement).toBe(document.body);

	await vi.waitFor(() => {
		forward.click();
		expect(forward.ariaDisabled).toBe('true');
	});
	expect(isInView('Год 2019')).toBe(true);
});

test('TB-8: с клавиатуры полоса идёт за вкладкой', async () => {
	await render(years(0));
	tab('Год 2000').element().scrollIntoView({ block: 'center' });
	await userEvent.click(tab('Год 2000'));

	const top = window.scrollY;

	await userEvent.keyboard('{End}');
	expect(isInView('Год 2019')).toBe(true);
	await userEvent.keyboard('{ArrowRight}');
	expect(isInView('Год 2000')).toBe(true);
	expect(window.scrollY).toBe(top);
});

test('TB-8: полоса стала уже, выбранная вкладка всё равно видна', async () => {
	await render(years(3));
	await vi.waitFor(() => {
		expect(arrows()).toHaveLength(2);
	});
	(page.getByTestId('frame').element() as HTMLElement).style.inlineSize = '200px';

	await vi.waitFor(() => {
		expect(isInView('Год 2003')).toBe(true);
	});
});

test('TB-8: подпись выросла, появились стрелки', async () => {
	await render(
		<div style={{ inlineSize: 300 }}>
			<Tabs.Root defaultValue='calls'>
				<Tabs.List data-testid='years'><Tabs.Tab value='calls'>Звонки</Tabs.Tab></Tabs.List>
			</Tabs.Root>
		</div>
	);
	// первый замер сделан, дальше полоса узнаёт о росте сама
	await new Promise((resolve) => {
		setTimeout(resolve, 50);
	});
	expect(arrows()).toHaveLength(0);
	tab('Звонки').element().append(' и ещё очень-очень длинная подпись'.repeat(3));

	await vi.waitFor(() => {
		expect(arrows()).toHaveLength(2);
	});
});

test('TB-8: полоса шириной ровно со вкладки обходится без стрелок', async () => {
	await render(
		<div data-testid='frame' style={{ inlineSize: 'max-content' }}>
			<Tabs.Root defaultValue='calls'>{list}</Tabs.Root>
		</div>
	);

	const frame = page.getByTestId('frame').element() as HTMLElement;
	const width = Math.ceil(frame.getBoundingClientRect().width);
	const count = () => frame.querySelectorAll('button:not([role])').length;

	for (const [size, expected] of [[width, 0], [width - 2, 2], [width, 0]] as const) {
		frame.style.inlineSize = `${String(size)}px`;
		await vi.waitFor(() => {
			expect(count()).toBe(expected);
		});
	}
});

test('TB-9: недоступную не выбрать', async () => {
	const onValueChange = vi.fn();

	await render(<Tabs.Root defaultValue='calls' onValueChange={onValueChange}>{list}{panels}</Tabs.Root>);
	await tab('Сайт').click({ force: true });

	expect(onValueChange).not.toHaveBeenCalled();
	expect(getComputedStyle(tab('Сайт').element()).opacity).toBe('0.65');
});

test('части без Tabs.Root объясняют, чего не хватает', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);

	await expect(render(<Tabs.Tab value={1}>Вкладка</Tabs.Tab>)).rejects.toThrow('Tabs.Tab работает только внутри Tabs.Root');
});

/** Выбор меняется не сразу, так делает роутер. */
function Deferred() {
	const [value, setValue] = useState('calls');

	return (
		<Tabs.Root
			value={value}
			onValueChange={(next) => {
				startTransition(() => {
					setValue(next);
				});
			}}
		>
			{list}
			<Tabs.Panel value='calls'>Список звонков</Tabs.Panel>
			<Tabs.Panel value='letters'><Input aria-label='Тема' autoFocus/></Tabs.Panel>
		</Tabs.Root>
	);
}

test('TB-2: страница сменила вкладку не сразу: autoFocus не забирает фокус у стрелок, а у клика забирает', async () => {
	await render(<Deferred/>);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	await expect.element(page.getByRole('textbox')).toBeVisible();
	expect(focused()).toBe('Письма');

	await tab('Звонки').click();
	await tab('Письма').click();
	await expect.element(page.getByRole('textbox')).toHaveFocus();
});

/** Окно открыто из панели, его кнопка закрывает окно и сразу переключает вкладку. */
function WithWindow({ keepMounted }: { keepMounted: boolean }) {
	const [value, setValue] = useState('calls');
	const [isOpen, setIsOpen] = useState(false);

	return (
		<Tabs.Root value={value} onValueChange={setValue}>
			{list}
			<Tabs.Panel value='calls' keepMounted={keepMounted}>
				<button
					type='button'
					onClick={() => {
						setIsOpen(true);
					}}
				>
					Открыть
				</button>
				{isOpen && (
					<Window.Root title='Звонок' modal onClose={vi.fn()}>
						<Window.Content>
							<button
								type='button'
								onClick={() => {
									setIsOpen(false);
									setValue('sms');
								}}
							>
								Готово
							</button>
						</Window.Content>
					</Window.Root>
				)}
			</Tabs.Panel>
			<Tabs.Panel value='sms'>Список смс</Tabs.Panel>
		</Tabs.Root>
	);
}

test.each([false, true])('TB-7: окно из панели закрылось вместе с ней: фокус на новой вкладке, keepMounted %s', async (keepMounted) => {
	await render(<StrictMode><WithWindow keepMounted={keepMounted}/></StrictMode>);
	await page.getByRole('button', { name: 'Открыть' }).click();
	await page.getByRole('button', { name: 'Готово' }).click();

	await expect.element(tab('Смс')).toHaveFocus();
});

/** Страница отвечает на выбор, когда скажет тест. */
function Pending({ children }: { children: ReactNode }) {
	const [value, setValue] = useState('calls');
	const [wanted, setWanted] = useState('calls');

	return (
		<>
			<Input aria-label='Поиск'/>
			<button
				type='button'
				onMouseDown={(event) => {
					event.preventDefault();
				}}
				onClick={() => {
					setValue(wanted);
				}}
			>
				Ответ
			</button>
			<Tabs.Root value={value} onValueChange={setWanted}>
				{list}
				<Tabs.Panel value='letters'>{children}</Tabs.Panel>
			</Tabs.Root>
		</>
	);
}

const answer = () => page.getByRole('button', { name: 'Ответ' }).click();

test('TB-2: autoFocus лежит во вложенных вкладках: фокус всё равно у стрелок', async () => {
	await render(
		<Pending>
			<Tabs.Root defaultValue='inner'>
				<Tabs.Panel value='inner'><Input aria-label='Тема' autoFocus/></Tabs.Panel>
			</Tabs.Root>
		</Pending>
	);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	await answer();

	await expect.element(page.getByRole('textbox', { name: 'Тема' })).toBeVisible();
	expect(focused()).toBe('Письма');
});

test('TB-2: пока страница думала, фокус перевели в другое поле: он там и остаётся', async () => {
	await render(<Pending>Список писем</Pending>);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	await page.getByRole('textbox', { name: 'Поиск' }).click();
	await answer();

	await expect.element(page.getByRole('tabpanel')).toBeVisible();
	await expect.element(page.getByRole('textbox', { name: 'Поиск' })).toHaveFocus();
});

test('TB-2: после стрелки ту же вкладку выбрали мышью: autoFocus срабатывает', async () => {
	await render(<Pending><Input aria-label='Тема' autoFocus/></Pending>);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	await tab('Письма').click();
	await answer();

	await expect.element(page.getByRole('textbox', { name: 'Тема' })).toHaveFocus();
});

test('TB-7: фокус ушёл из панели в никуда до смены вкладки: новая его не берёт', async () => {
	const onFocus = vi.fn();
	const onBlur = vi.fn();

	await render(
		<Switcher>
			<Tabs.Panel value='calls' onFocus={onFocus} onBlur={onBlur}><Input aria-label='Имя'/></Tabs.Panel>
			<Tabs.Panel value='letters'>Список писем</Tabs.Panel>
		</Switcher>
	);
	await page.getByRole('textbox').click();
	(document.activeElement as HTMLElement).blur();
	expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 1]);

	document.dispatchEvent(new Event('switch-tab'));
	await expect.element(page.getByText('Список писем')).toBeVisible();
	expect(document.activeElement).toBe(document.body);
});

test('TB-2: пока страница думала, печатали в другом поле: autoFocus срабатывает, на вкладку фокус не прыгает', async () => {
	await render(<Pending><Input aria-label='Тема' autoFocus/></Pending>);
	await tab('Звонки').click();
	await userEvent.keyboard('{ArrowRight}');
	await page.getByRole('textbox', { name: 'Поиск' }).click();
	await answer();

	await expect.element(page.getByRole('textbox', { name: 'Тема' })).toHaveFocus();
});

test('TB-3: единственное поле панели спрятали: фокус принимает она сама', async () => {
	await render(
		<Tabs.Root defaultValue='calls'>
			{list}
			<Tabs.Panel value='calls'>Текст <input/></Tabs.Panel>
		</Tabs.Root>
	);
	const panel = page.getByRole('tabpanel');

	await expect.element(panel).not.toHaveAttribute('tabindex');
	panel.element().querySelector('input')?.setAttribute('hidden', '');
	await expect.element(panel).toHaveAttribute('tabindex', '0');
});

test('FD-2: переключение вкладки ошибку поля не снимает', async () => {
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Не заполнено' onErrorClear={onErrorClear}>
			<Field.Control><Tabs.Root defaultValue='calls'>{list}</Tabs.Root></Field.Control>
		</Field.Root>
	);
	await tab('Письма').click();
	expect(onErrorClear).not.toHaveBeenCalled();
});

test('TB-8: подпись до выбранной выросла: выбранная остаётся на виду, а прокрученная полоса стоит', async () => {
	await render(
		<div style={{ inlineSize: 200 }}>
			<Tabs.Root defaultValue='d'>
				<Tabs.List data-testid='strip'>
					{['a', 'b', 'c', 'd', 'e'].map((id) => <Tabs.Tab key={id} value={id}>{`Документ ${id}`}</Tabs.Tab>)}
				</Tabs.List>
			</Tabs.Root>
		</div>
	);

	const scroller = tab('Документ d').element().closest<HTMLElement>('[tabindex="-1"]:not([role])');
	const isInside = () => {
		const { right } = tab('Документ d').element().getBoundingClientRect();

		return right <= (scroller?.getBoundingClientRect().right ?? 0) + 1;
	};

	await expect.poll(isInside).toBe(true);
	// Chromium держит место сам, Safari так не умеет
	scroller?.style.setProperty('overflow-anchor', 'none');
	// первый замер сделан, дальше полоса узнаёт о росте сама
	await new Promise((resolve) => {
		setTimeout(resolve, 100);
	});
	tab('Документ a').element().append(' с длинным названием');
	await new Promise((resolve) => {
		setTimeout(resolve, 100);
	});
	expect(isInside()).toBe(true);

	scroller?.scrollTo(0, 0);
	await new Promise((resolve) => {
		setTimeout(resolve, 100);
	});
	tab('Документ b').element().append(' тоже с длинным');
	await new Promise((resolve) => {
		setTimeout(resolve, 100);
	});
	expect(scroller?.scrollLeft).toBe(0);
});
