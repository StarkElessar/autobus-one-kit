import { type RefObject, useContext, useLayoutEffect, useRef, useState } from 'react';

import { BlankContext } from './blank-context';
import { useControlError } from './field-context';

interface TextDraftOptions<T> {
	controlRef: RefObject<HTMLInputElement | null>;
	value: T | null;
	/** `isInvalid`: значения нет, потому что текст неверный. */
	setValue: (value: T | null, isInvalid: boolean) => void;
	isEqual: (first: T | null, second: T | null) => boolean;
	/** `null`: текст неверный. Пустой сюда не попадает. */
	parse: (text: string) => T | null;
	format: (value: T) => string;
	/** Что не так с текстом, который не прочитался. */
	errorText: string;
}

interface Draft {
	text: string;
	/** С поля ушли, а прочитать текст не удалось. */
	isInvalid: boolean;
}

export interface TextDraft {
	text: string;
	isInvalid: boolean;
	edit: (text: string) => void;
	commit: () => void;
}

/** Текст, который набирают в поле с датой или временем. Значением он становится по Enter или при уходе. */
export function useTextDraft<T>({
	controlRef,
	value,
	setValue,
	isEqual,
	parse,
	format,
	errorText
}: TextDraftOptions<T>) {
	const onBlank = useContext(BlankContext);
	const [ownDraft, setDraft] = useState<Draft | null>(null);
	const [knownValue, setKnownValue] = useState(value);
	/** Черновик, который ещё не приняли. В состоянии он виден только после перерисовки, а Enter и уход бывают до неё. */
	const pendingRef = useRef<string | null>(null);

	// страница поставила другое значение: оно важнее набранного
	const isReplaced = value !== knownValue && !isEqual(value, knownValue);
	/** Уже без старого текста: от набранного зависят список и календарь, а рисуются они в этот же проход. */
	const draft = isReplaced ? null : ownDraft;

	if (isReplaced) {
		setKnownValue(value);
		setDraft(null);
	}

	const text = draft ? draft.text : value === null ? '' : format(value);
	const isInvalid = draft?.isInvalid ?? false;
	const error = isInvalid ? errorText : '';

	/** Значение выбрали в панели или набрали верно. */
	const take = (next: T | null, isWrong = false) => {
		pendingRef.current = null;
		setDraft(null);
		setKnownValue(next);
		setValue(next, isWrong);
	};

	useControlError(error);

	useLayoutEffect(
		() => {
			pendingRef.current = null;
		},
		[knownValue]
	);

	// форму с неверным текстом браузер не отправит
	useLayoutEffect(
		() => {
			controlRef.current?.setCustomValidity(error);
		},
		[controlRef, error]
	);

	return {
		text,
		isInvalid,
		/** Что получится, если принять текст сейчас. */
		typed: draft ? parse(draft.text) : value,
		edit: (next: string) => {
			pendingRef.current = next;
			setDraft({ text: next, isInvalid: false });
		},
		take: (next: T | null) => {
			take(next);
		},
		commit: () => {
			const typed = pendingRef.current;

			if (typed === null) {
				return;
			}

			const isEmpty = typed.trim() === '';
			const next = isEmpty ? null : parse(typed);
			const isWrong = next === null && !isEmpty;

			take(next, isWrong);

			if (isWrong) {
				setDraft({ text: typed, isInvalid: true });
			}
			else if (next === null && value === null) {
				onBlank?.();
			}
		}
	};
}
