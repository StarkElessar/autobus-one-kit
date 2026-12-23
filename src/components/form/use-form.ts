import { useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { focusFirst } from '#internal/focus-first';
import { isEmptyHtml } from '#internal/is-empty-html';
import { useTranslate } from '#internal/kit-context';

import { FormError } from './form-error';
import { type FormParts, formParts } from './form-parts';

export type FormErrors<T> = { [K in keyof T]?: string | undefined };

export interface FormOptions<T> {
	/** Начальные значения. Читаются один раз, когда форма появилась. */
	initial: T;
	/** Имена обязательных полей при этих значениях: у них звёздочка, пустое не сохранится. */
	required?: ((values: T) => readonly (keyof T & string)[]) | undefined;
	/** Ошибки по именам полей. Видны после попытки сохранить. */
	validate?: ((values: T) => FormErrors<T>) | undefined;
	/** Ошибка значит «не сохранилось»: введённое остаётся. Отказ сервера по полям бросайте как `FormError`. */
	onSave: (values: T) => Promise<void> | void;
}

export interface FormApi<T> {
	values: T;
	/** Хотя бы одно поле отличается от начального или в контроле неверный текст. */
	isChanged: boolean;
	isSaving: boolean;
	/** Функция получает самые свежие значения. Пока идёт сохранение, ничего не меняет. */
	change: (patch: Partial<T> | ((values: T) => Partial<T>)) => void;
	/** `true`: сохранилось. Ошибки, повторный вызов во время сохранения и отказ дают `false`. */
	save: () => Promise<boolean>;
	/**
	 * Есть ли изменения, вместе с недописанным числом или датой в поле, где стоит фокус: поле их принимает.
	 * Для вопроса перед закрытием. Во время перерисовки не вызывать.
	 */
	checkChanged: () => boolean;
	readonly [formParts]: FormParts;
}

interface State<T> {
	values: T;
	initial: T;
	/** Поля, ошибки которых видны после сохранения. Исправленное отсюда уходит. */
	shown: ReadonlySet<string>;
	/** Ошибки полей из `FormError`. */
	server: Readonly<Record<string, string>>;
	/** Ошибка сохранения без поля. */
	general: string;
	isSaving: boolean;
}

const isEmpty = (value: unknown) => value === null
	|| value === undefined
	|| typeof value === 'string' && (value.trim() === '' || isEmptyHtml(value))
	|| Array.isArray(value) && value.length === 0;

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object'
	&& value !== null
	&& Object.getPrototypeOf(value) === Object.prototype;

/** Даты по времени, списки и простые объекты по элементам: контролы отдают новый объект с тем же значением. */
const isSameValue = (first: unknown, second: unknown): boolean => {
	if (Object.is(first, second)) {
		return true;
	}

	if (first instanceof Date && second instanceof Date) {
		return first.getTime() === second.getTime();
	}

	if (Array.isArray(first) && Array.isArray(second)) {
		return first.length === second.length && first.every((item, index) => isSameValue(item, second[index]));
	}

	if (isPlainObject(first) && isPlainObject(second)) {
		const keys = Object.keys(first);

		return keys.length === Object.keys(second).length && keys.every((key) => isSameValue(first[key], second[key]));
	}

	return false;
};

const namesOf = (...objects: object[]) => [...new Set(objects.flatMap((item) => Object.keys(item)))];

/** Значения, проверки и сохранение формы. О гриде и окне не знает. */
export function useForm<T extends object>({
	initial,
	required,
	validate,
	onSave
}: FormOptions<T>): FormApi<T> {
	const translate = useTranslate();
	const id = useId();
	const [state, setState] = useState<State<T>>(() => ({
		values: initial,
		initial,
		shown: new Set(),
		server: {},
		general: '',
		isSaving: false
	}));
	const [controlErrors, setControlErrors] = useState<Readonly<Record<string, string>>>({});
	/** Сколько строк каждого поля на экране. */
	const [registered, setRegistered] = useState<ReadonlyMap<string, number>>(new Map());
	const [focusRequest, setFocusRequest] = useState(0);
	/** Значения и ошибки контролов меняются раньше перерисовки: Enter принимает число и сразу отправляет форму. */
	const valuesRef = useRef(initial);
	const initialRef = useRef(initial);
	const controlErrorsRef = useRef(controlErrors);
	const isSavingRef = useRef(false);

	const findErrors = (values: T) => {
		const result: Record<string, string> = {};
		const own: FormErrors<T> = validate?.(values) ?? {};

		for (const name of required?.(values) ?? []) {
			if (isEmpty(values[name])) {
				result[name] = translate('requiredField');
			}
		}

		for (const [name, text] of Object.entries<string | undefined>(own)) {
			if (text && !(name in result)) {
				result[name] = text;
			}
		}

		return result;
	};

	const errors = findErrors(state.values);
	const requiredNames = new Set<string>(required?.(state.values) ?? []);
	const errorOf = (name: string) => (state.shown.has(name) ? errors[name] : undefined) || state.server[name] || '';

	/** Функции не меняются от перерисовки к перерисовке: от них зависят эффекты строк формы. */
	const [stable] = useState(() => ({
		register: (name: string) => {
			const add = (step: number) => {
				setRegistered((last) => new Map(last).set(name, (last.get(name) ?? 0) + step));
			};

			add(1);

			return () => {
				add(-1);
			};
		},
		reportControlError: (name: string, error: string) => {
			if ((controlErrorsRef.current[name] ?? '') !== error) {
				controlErrorsRef.current = { ...controlErrorsRef.current, [name]: error };
				setControlErrors(controlErrorsRef.current);
			}
		}
	}));

	const isChanged = (from: T, to: T, errorsOfControls: Readonly<Record<string, string>>) => namesOf(from, to)
		.some((name) => !isSameValue(from[name as keyof T], to[name as keyof T]))
		|| Object.values(errorsOfControls).some(Boolean);
	const isOnScreen = (name: string) => (registered.get(name) ?? 0) > 0;
	const hiddenErrors = namesOf(errors, state.server).filter((name) => !isOnScreen(name)).map(errorOf);

	useLayoutEffect(
		() => {
			if (focusRequest > 0) {
				const row = document.querySelector(`[data-form="${CSS.escape(id)}"][data-invalid]`);
				// в строке с двумя контролами, например в периоде, неверный текст бывает только в одном
				const wrong = row?.querySelector<HTMLElement>('input:invalid, textarea:invalid');

				if (wrong) {
					wrong.focus();
				}
				else {
					focusFirst(row);
				}
			}
		},
		[focusRequest, id]
	);

	return {
		values: state.values,
		isChanged: isChanged(state.initial, state.values, controlErrors),
		isSaving: state.isSaving,
		change: (patch) => {
			if (isSavingRef.current) {
				return;
			}

			const last = valuesRef.current;
			const part = typeof patch === 'function' ? patch(last) : patch;
			const next = { ...last, ...part };
			const nextErrors = findErrors(next);
			const touched = Object.keys(part).filter((name) => !isSameValue(last[name as keyof T], next[name as keyof T]));

			valuesRef.current = next;
			setState((current) => ({
				...current,
				values: next,
				shown: new Set([...current.shown].filter((name) => nextErrors[name])),
				server: Object.fromEntries(Object.entries(current.server).filter(([name]) => !touched.includes(name)))
			}));
		},
		save: async () => {
			if (isSavingRef.current) {
				return false;
			}

			const values = valuesRef.current;
			const found = Object.keys(findErrors(values));

			setState((current) => ({ ...current, shown: new Set(found), server: {}, general: '' }));

			if (found.length > 0 || Object.values(controlErrorsRef.current).some(Boolean)) {
				setFocusRequest((count) => count + 1);

				return false;
			}

			isSavingRef.current = true;
			setState((current) => ({ ...current, isSaving: true }));

			try {
				await onSave(values);
			}
			catch (error) {
				const fields = error instanceof FormError ? error.fields : {};
				const message = error instanceof Error ? error.message : '';

				isSavingRef.current = false;
				setState((current) => ({
					...current,
					isSaving: false,
					server: fields,
					general: message || (Object.keys(fields).length > 0 ? '' : translate('saveFailed'))
				}));
				setFocusRequest((count) => count + 1);

				return false;
			}

			isSavingRef.current = false;
			initialRef.current = values;
			setState((current) => ({ ...current, isSaving: false, initial: values }));

			return true;
		},
		checkChanged: () => {
			const active = document.activeElement;

			// поле принимает набранное, когда с него уходят. Фокус сразу возвращается
			if (active instanceof HTMLElement && active.closest(`[data-form="${CSS.escape(id)}"]`)) {
				flushSync(() => {
					active.blur();
				});
				active.focus();
			}

			return isChanged(initialRef.current, valuesRef.current, controlErrorsRef.current);
		},
		[formParts]: {
			id,
			errorOf,
			isRequired: (name) => requiredNames.has(name),
			hasControlError: (name) => Boolean(controlErrors[name]),
			messages: [state.general, ...hiddenErrors].filter(Boolean),
			...stable
		}
	};
}
