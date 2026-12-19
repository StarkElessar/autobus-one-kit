/**
 * Проверка типов значения. Vitest этот файл не запускает, его проверяет `pnpm typecheck`:
 * если ошибка под `@ts-expect-error` исчезнет, он упадёт.
 */
import { useState } from 'react';

import { RadioGroup } from './index';

type Mode = 'interval' | 'workdays';

declare const mode: Mode;
declare const setMode: (mode: Mode) => void;
declare const setText: (text: 'other') => void;
declare const setCount: (count: number) => void;

export const valid = [
	<RadioGroup.Root key={1} value={mode} onValueChange={setMode}/>,
	<RadioGroup.Root key={2} value={2} onValueChange={setCount}/>,
	<RadioGroup.Root<Mode> key={3} value={null} onValueChange={setMode}/>
];

export function WithState() {
	const [value, setValue] = useState<Mode | null>(null);

	return <RadioGroup.Root value={value} onValueChange={setValue}/>;
}

export const invalid = [
	// @ts-expect-error обработчик ждёт другие значения
	<RadioGroup.Root key={1} value={mode} onValueChange={setText}/>,
	// @ts-expect-error значение это строка или число
	<RadioGroup.Root key={2} value={true}/>,
	// @ts-expect-error у варианта обязательно есть значение
	<RadioGroup.Item key={3}>Каждый</RadioGroup.Item>,
	// @ts-expect-error имя группы задаёт кит
	<RadioGroup.Item key={4} value='interval' name='mode'>Каждый</RadioGroup.Item>
];
