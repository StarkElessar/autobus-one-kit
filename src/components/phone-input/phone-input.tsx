import flags from './flags.module.scss';
import styles from './phone-input.module.scss';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { Icon } from '#components/icon';
import type { InputProps } from '#components/input';
import { caretAltDownIcon } from '#icons';
import { InputBase, Popup, PopupCloseReason } from '#internal';
import { useLocale, useTranslate } from '#internal/kit-context';
import { useTextValue } from '#internal/use-controllable-value';
import type { PhoneCountry } from '#phone';
import { cleanPhone, hasExtraDigits } from '#phone/text';

import { CountryList } from './country-list';
import { createPhoneMask } from './phone-mask';
import { createPhoneRules, type PhoneRulesStore } from './phone-rules';

/** Пропсы как у `Input`, кроме `type`, `allow` и `maxLength`. Значение это номер с плюсом, одними цифрами: `+79123456789`. */
export interface PhoneInputProps extends Omit<InputProps, 'type' | 'allow' | 'maxLength'> {
	/**
	 * Страна пустого поля и номеров без кода.
	 * @default 'ru'
	 */
	defaultCountry?: PhoneCountry | undefined;
}

interface PhoneInputBaseProps extends PhoneInputProps {
	rulesStore: PhoneRulesStore;
}

/** Набранное в том виде, в каком его набрали. */
interface Draft {
	text: string;
	number: string;
	/** Значение поля, к которому относится черновик. У страницы тот же номер бывает в другой записи. */
	value: string;
	/** Прочитан ли текст по правилам номеров. */
	isRead: boolean;
}

/** Правила ещё не загрузились: остаются только символы, из которых бывает номер. */
const keepPhoneSymbols = (text: string) => text.replace(/[^\d\s()+-]|(?!^)\+/g, '');

export function PhoneInputBase({
	rulesStore,
	value,
	defaultValue,
	onValueChange,
	defaultCountry = 'ru',
	disabled,
	readOnly,
	placeholder,
	onFocus,
	onBlur,
	...rest
}: PhoneInputBaseProps) {
	const translate = useTranslate();
	const locale = useLocale();
	const rules = useSyncExternalStore(rulesStore.subscribe, rulesStore.get);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const [phone, setPhone] = useTextValue({ value, defaultValue, onValueChange });
	const [lastDraft, setDraft] = useState<Draft | null>(null);
	const [lastCountry, setLastCountry] = useState<PhoneCountry | null>(null);
	const [isOpen, setIsOpen] = useState(false);
	const [lastOriginal, setLastOriginal] = useState<string | null>(null);

	/** Номер, который наберут сейчас, относится к этой стране. */
	const selected = lastCountry ?? defaultCountry;
	// страница поставила другое значение: оно важнее набранного
	const draft = lastDraft?.value === phone ? lastDraft : null;

	const read = (text: string, from: PhoneCountry) => rules?.readPhone(text, from)
		?? { number: /\d/.test(text) ? cleanPhone(text) : '', country: from, possible: false };

	const known = read(phone, selected);
	const country = draft ? selected : known.country;
	// что не разобрали, показываем как было: в старых номерах бывает добавочный
	const shown = rules && (known.possible || known.number === phone) ? rules.formatTyping(known.number, country) : phone;
	const text = draft ? draft.text : shown;

	/** Номер с добавочным от страницы. Набрать его нельзя, но отмена возвращает его целиком. */
	const original = hasExtraDigits(phone) ? phone : lastOriginal;

	const edit = (next: string, from: PhoneCountry) => {
		setLastOriginal(original);

		if (next === original) {
			setDraft(null);
			setPhone(original);
			return;
		}

		const { number, country: nextCountry } = read(next, from);
		const isSame = number === (draft ?? known).number;

		setDraft({ text: next, number, value: isSame ? phone : number, isRead: rules !== null });
		setLastCountry(nextCountry);

		if (!isSame) {
			setPhone(number);
		}
	};

	/** Номер верной длины дальше виден полностью. */
	const settle = (typed: string) => {
		if (read(typed, country).possible) {
			setDraft(null);
		}
	};

	const getInput = () => buttonRef.current?.parentElement?.querySelector<HTMLInputElement>(':scope > input');

	useEffect(() => {
		rulesStore.load();
	}, [rulesStore]);

	// правила загрузились уже после набора
	useEffect(() => {
		if (rules && draft && !draft.isRead) {
			// eslint-disable-next-line react-hooks/set-state-in-effect -- это ответ на загрузку файла: номер уходит странице один раз
			edit(draft.text, country);

			if (document.activeElement !== getInput()) {
				settle(draft.text);
			}
		}
	});

	const [{ mask, setFormat }] = useState(() => createPhoneMask(keepPhoneSymbols));

	useLayoutEffect(() => {
		const format = rules ? (typed: string) => rules.formatTyping(typed, country) : keepPhoneSymbols;

		setFormat((typed) => typed === original ? typed : format(typed));
	}, [setFormat, rules, country, original]);

	const countryName = useMemo(
		() => new Intl.DisplayNames([locale], { type: 'region' }).of(country.toUpperCase()) ?? country,
		[locale, country]
	);
	const countries = useMemo(() => isOpen ? rules?.phoneCountries(locale) : undefined, [isOpen, rules, locale]);
	const buttonLabel = `${translate('selectCountry')}: ${countryName}`;
	const isLocked = disabled || readOnly;

	// Иначе список открылся бы сам, когда поле снова станет доступно.
	// Следим за атрибутом: fieldset блокирует поле и без его перерисовки
	useEffect(() => {
		if (!isOpen) {
			return;
		}

		const observer = new MutationObserver(() => {
			if (buttonRef.current?.matches(':disabled')) {
				setIsOpen(false);
			}
		});

		observer.observe(document, { subtree: true, attributeFilter: ['disabled'] });

		return () => {
			observer.disconnect();
		};
	}, [isOpen]);

	const example = country === 'ru' ? '+7 912 345-67-89' : rules?.callingCode(country) ?? '';

	return (
		<InputBase
			autoComplete='tel'
			{...rest}
			type='tel'
			disabled={disabled}
			readOnly={readOnly}
			placeholder={placeholder ?? example}
			mask={mask}
			holdComposition
			text={text}
			onTextChange={(next) => {
				edit(next, country);
			}}
			onFocus={(event) => {
				rulesStore.load();
				onFocus?.(event);
			}}
			onBlur={(event) => {
				settle(event.currentTarget.value);
				onBlur?.(event);
			}}
			before={(
				<>
					<button
						ref={buttonRef}
						type='button'
						className={styles.country}
						disabled={isLocked}
						title={buttonLabel}
						aria-label={buttonLabel}
						aria-haspopup='listbox'
						aria-expanded={isOpen}
						data-affix
						onFocus={rulesStore.load}
						onClick={() => {
							setIsOpen(!isOpen && rules !== null);
						}}
						onKeyDown={(event) => {
							if (event.key === 'ArrowDown') {
								event.preventDefault();
								setIsOpen(rules !== null);
							}
						}}
					>
						<span className={flags.flag} data-country={country}/>
						<Icon icon={caretAltDownIcon}/>
					</button>
					{rules && countries && (
						<Popup
							anchor={buttonRef}
							fitFrame
							className={styles.popup}
							onClose={(reason) => {
								setIsOpen(false);

								// окно, открытое поверх, вернёт фокус туда же
								if (reason === PopupCloseReason.Escape || reason === PopupCloseReason.Covered) {
									buttonRef.current?.focus();
								}
							}}
						>
							<CountryList
								countries={countries}
								selected={country}
								onSelect={(next) => {
									setIsOpen(false);
									getInput()?.focus();
									edit(rules.formatTyping(rules.changeCountry(text, country, next), next), next);
								}}
							/>
						</Popup>
					)}
				</>
			)}
		/>
	);
}

const phoneRules = createPhoneRules(() => import('#phone'));

/** Телефон с выбором страны. Проверяет и показывает номера вне поля модуль `/phone`. */
export function PhoneInput(props: PhoneInputProps) {
	return <PhoneInputBase {...props} rulesStore={phoneRules}/>;
}
