/**
 * Проверка типов `as`. Vitest этот файл не запускает, его проверяет `pnpm typecheck`:
 * если ошибка под `@ts-expect-error` исчезнет, он упадёт.
 */
import { Component, type ComponentProps, createRef } from 'react';

import { Button } from './index';

declare const Link: (props: ComponentProps<'a'> & { to: string }) => null;
declare const NavLink: (props: { to: string; className?: string | ((state: { isActive: boolean }) => string) }) => null;

class ClassLink extends Component<{ to: string }> {}

const buttonRef = createRef<HTMLButtonElement>();
const anchorRef = createRef<HTMLAnchorElement>();
const classRef = createRef<ClassLink>();

export const valid = [
	<Button key={1} onClick={(event) => event.currentTarget.form}>Кнопка</Button>,
	<Button key={2} as='a' href='/orders' onClick={(event) => event.currentTarget.href}>Ссылка</Button>,
	<Button key={3} as={Link} to='/orders'>Ссылка роутера</Button>,
	<Button key={4} ref={buttonRef}>Кнопка</Button>,
	<Button key={5} as='a' ref={anchorRef} href='/orders'>Ссылка</Button>,
	<Button key={6} as={ClassLink} ref={classRef} to='/orders'>Классовый компонент</Button>,
	<Button key={7} as={NavLink} to='/orders' className='mine'>Ссылка меню</Button>
];

export const invalid = [
	// @ts-expect-error у кнопки нет href, для ссылки нужен as='a'
	<Button key={1} href='/orders'>Кнопка</Button>,
	// @ts-expect-error недоступной ссылки в HTML нет
	<Button key={2} as='a' href='/orders' disabled>Ссылка</Button>,
	// @ts-expect-error обязательный проп компонента
	<Button key={3} as={Link}>Ссылка роутера</Button>,
	// @ts-expect-error содержимое собирает сам компонент
	<Button key={4} dangerouslySetInnerHTML={{ __html: '' }}/>,
	// @ts-expect-error ref кнопки не подходит ссылке
	<Button key={5} as='a' ref={buttonRef} href='/orders'>Ссылка</Button>,
	// @ts-expect-error className только строка: функцию потерял бы classnames
	<Button key={6} as={NavLink} to='/orders' className={() => 'active'}>Ссылка меню</Button>
];
