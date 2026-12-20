import { type KeyboardEvent, useRef } from 'react';

import type { IconDefinition } from '#icons';

import { DateInput, type DateInputNativeProps } from './date-input';
import { useFieldControl } from './field-context';
import { useTranslate } from './kit-context';
import type { ListEntry } from './list';
import { ListPopup } from './list-popup';
import { OpenButton } from './open-button';
import { useDropDown } from './use-drop-down';
import { useTextDraft } from './use-text-draft';
import { useTimeList } from './use-time-list';

interface MinutesInputProps<T extends Date | number> extends DateInputNativeProps {
	/** Дата, у которой меняют время, или длительность в минутах. */
	value: T | null;
	setValue: (value: T | null, isInvalid: boolean) => void;
	isEqual: (first: T | null, second: T | null) => boolean;
	toMinutes: (value: T) => number;
	/** `null`: такого времени в этот день нет. */
	fromMinutes: (minutes: number) => T | null;
	/** Пункты списка, ключ это минуты. */
	entries: ListEntry[];
	parse: (text: string) => T | null;
	format: (value: T) => string;
	icon: IconDefinition;
	onOpenChange?: ((open: boolean) => void) | undefined;
}

/** Поле, в котором набирают часы и минуты или выбирают их из списка. */
export function MinutesInput<T extends Date | number>({
	value,
	setValue,
	isEqual,
	toMinutes,
	fromMinutes,
	entries,
	parse,
	format,
	icon,
	onOpenChange,
	disabled = false,
	readOnly = false,
	...rest
}: MinutesInputProps<T>) {
	const translate = useTranslate();
	const controlRef = useRef<HTMLInputElement>(null);
	const frameRef = useRef<HTMLSpanElement>(null);
	const { labelledBy } = useFieldControl(rest);

	const { typed, take, edit, ...draft } = useTextDraft({
		controlRef,
		value,
		setValue,
		isEqual,
		parse,
		format,
		errorText: translate('invalidTime')
	});

	const { isOpen, open, close } = useDropDown({ controlRef, readOnly, onOpenChange });
	const { list, leave, choose, follow, handleKey } = useTimeList({
		entries,
		stamp: value === null ? null : Number(value),
		minutes: value === null ? null : toMinutes(value),
		isOpen,
		close,
		onChoose: (minutes) => {
			take(fromMinutes(minutes));
		}
	});

	const followValue = (shown: T | null) => {
		follow(shown === null ? null : toMinutes(shown));
	};

	const show = () => {
		if (open()) {
			followValue(typed);
		}
	};

	const handlePanelKey = (event: KeyboardEvent) => {
		const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';

		if (isOpen || !isArrow || event.ctrlKey || event.metaKey || event.shiftKey) {
			return handleKey(event);
		}

		event.preventDefault();
		show();

		return true;
	};

	return (
		<DateInput
			{...rest}
			role='combobox'
			aria-haspopup='listbox'
			aria-expanded={isOpen}
			aria-controls={isOpen ? list.domId : undefined}
			aria-activedescendant={isOpen ? list.activeDomId : undefined}
			disabled={disabled}
			readOnly={readOnly}
			controlRef={controlRef}
			frameRef={frameRef}
			draft={{
				...draft,
				edit: (text) => {
					edit(text);
					followValue(parse(text));
				}
			}}
			isOpen={isOpen}
			onOpen={show}
			onClose={close}
			onPanelKey={handlePanelKey}
			after={(
				<>
					<OpenButton
						icon={icon}
						label={translate('showList')}
						isOpen={isOpen}
						disabled={disabled || readOnly}
						popupId={list.domId}
						onClick={() => {
							controlRef.current?.focus({ preventScroll: true });
							(isOpen ? close : show)();
						}}
					/>
					{isOpen && (
						<ListPopup
							anchor={frameRef}
							list={list}
							selected={new Set(typed === null ? [] : [toMinutes(typed)])}
							empty={translate('noData')}
							aria-label={rest['aria-label']}
							aria-labelledby={labelledBy}
							onSelect={choose}
							onLeave={leave}
							onCancel={close}
						/>
					)}
				</>
			)}
		/>
	);
}
