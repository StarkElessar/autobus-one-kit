/**
 * Проверка типов значения. Vitest этот файл не запускает, его проверяет `pnpm typecheck`:
 * если ошибка под `@ts-expect-error` исчезнет, он упадёт.
 */
import { createRef, useState } from 'react';

import { ButtonGroup } from './index';

type View = 'full' | 'short';

declare const view: View;
declare const setView: (view: View) => void;
declare const setViews: (views: View[]) => void;

const buttonRef = createRef<HTMLButtonElement>();

export const valid = [
	<ButtonGroup.Root key={1} value={view} onValueChange={setView}/>,
	<ButtonGroup.Root key={2} multiple value={[view]} onValueChange={setViews}/>,
	<ButtonGroup.Root<View> key={3} value={null} onValueChange={setView}/>,
	<ButtonGroup.Item key={4} ref={buttonRef} value={1} onClick={(event) => event.currentTarget.form}>Пн</ButtonGroup.Item>
];

export function WithState() {
	const [one, setOne] = useState<View | null>(null);
	const [many, setMany] = useState<View[]>([]);

	return (
		<>
			<ButtonGroup.Root value={one} onValueChange={setOne}/>
			<ButtonGroup.Root multiple value={many} onValueChange={setMany}/>
		</>
	);
}

export const invalid = [
	// @ts-expect-error без multiple значение одно
	<ButtonGroup.Root key={1} value={[view]} onValueChange={setView}/>,
	// @ts-expect-error с multiple обработчик получает список
	<ButtonGroup.Root key={2} multiple value={[view]} onValueChange={setView}/>,
	// @ts-expect-error у кнопки обязательно есть значение
	<ButtonGroup.Item key={3}>Пн</ButtonGroup.Item>,
	// @ts-expect-error это всегда кнопка
	<ButtonGroup.Item key={4} value={1} as='a'>Пн</ButtonGroup.Item>,
	// @ts-expect-error вид кнопки задаёт группа
	<ButtonGroup.Item key={5} value={1} variant='primary'>Пн</ButtonGroup.Item>
];
