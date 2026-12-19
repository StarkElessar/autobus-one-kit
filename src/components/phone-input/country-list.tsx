import flags from './flags.module.scss';
import styles from './phone-input.module.scss';

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';

import { Input } from '#components/input';
import { useTranslate } from '#internal/kit-context';
import type { PhoneCountry, PhoneCountryInfo } from '#phone';

/** Без диакритики: «йемен» находится и по «иемен», «Åland» по «aland». */
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Сначала точный код, потом названия с этого начала, потом остальные. */
const findCountries = (countries: PhoneCountryInfo[], query: string) => {
	const text = simplify(query);
	const digits = text.replace(/^\+/, '');

	const rank = ({ code, name, englishName, callingCode }: PhoneCountryInfo) => {
		const names = [simplify(name), simplify(englishName)];

		if (code === text || callingCode === digits) {
			return 0;
		}

		if (names.some((item) => item.startsWith(text)) || (digits && callingCode.startsWith(digits))) {
			return 1;
		}

		return names.some((item) => item.includes(text)) ? 2 : 3;
	};

	return countries
		.map((country) => ({ country, order: rank(country) }))
		.filter(({ order }) => order < 3)
		.sort((a, b) => a.order - b.order)
		.map(({ country }) => country);
};

interface CountryListProps {
	countries: PhoneCountryInfo[];
	selected: PhoneCountry;
	onSelect: (country: PhoneCountry) => void;
}

/** Поиск и список стран. Фокус всё время в поиске, стрелки двигают отметку. */
export function CountryList({ countries, selected, onSelect }: CountryListProps) {
	const translate = useTranslate();
	const listId = useId();
	const searchRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLUListElement>(null);
	const activeRef = useRef<HTMLLIElement>(null);
	const [query, setQuery] = useState('');
	const [activeCode, setActiveCode] = useState<PhoneCountry | undefined>(selected);

	const found = useMemo(() => query.trim() ? findCountries(countries, query) : countries, [countries, query]);
	const activeIndex = Math.max(0, found.findIndex(({ code }) => code === activeCode));
	const active = found[activeIndex];
	const getOptionId = (code: PhoneCountry) => `${listId}-${code}`;

	// к этому времени панель уже показана: до этого у списка нет размеров, а поиск не принимает фокус
	useEffect(() => {
		const list = listRef.current;
		const item = activeRef.current;

		searchRef.current?.focus({ preventScroll: true });

		if (list && item) {
			list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
		}
	}, []);

	// не scrollIntoView: он прокрутил бы и страницу
	useEffect(() => {
		const list = listRef.current;
		const item = activeRef.current;

		if (list && item) {
			const lowest = item.offsetTop;
			const highest = item.offsetTop + item.offsetHeight - list.clientHeight;

			list.scrollTop = Math.min(lowest, Math.max(highest, list.scrollTop));
		}
	}, [active, query]);

	const handleKey = (event: KeyboardEvent) => {
		// в IME этими клавишами выбирают и заканчивают слово
		if (event.nativeEvent.isComposing) {
			return;
		}

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			setActiveCode(found[activeIndex + (event.key === 'ArrowDown' ? 1 : -1)]?.code ?? active?.code);
		}

		if (event.key === 'Enter') {
			// поиск стоит внутри формы страницы
			event.preventDefault();

			if (active) {
				onSelect(active.code);
			}
		}
	};

	return (
		<>
			<div className={styles.search}>
				<Input
					ref={searchRef}
					role='combobox'
					aria-label={translate('findCountry')}
					aria-expanded
					aria-controls={listId}
					aria-autocomplete='list'
					aria-activedescendant={active && getOptionId(active.code)}
					autoComplete='off'
					placeholder={translate('findCountry')}
					value={query}
					onValueChange={(next) => {
						setQuery(next);
						setActiveCode(next.trim() ? undefined : selected);
					}}
					onKeyDown={handleKey}
				/>
			</div>
			<ul ref={listRef} id={listId} role='listbox' aria-label={translate('selectCountry')} className={styles.list}>
				{found.map(({ code, name, callingCode }) => (
					<li
						key={code}
						ref={code === active?.code ? activeRef : null}
						id={getOptionId(code)}
						role='option'
						aria-selected={code === selected}
						data-active={code === active?.code || undefined}
						className={styles.option}
						// иначе нажатие забирает фокус у поиска
						onMouseDown={(event) => {
							event.preventDefault();
						}}
						onClick={() => {
							onSelect(code);
						}}
					>
						<span className={flags.flag} data-country={code}/>
						<span className={styles.name}>{name}</span>
						<span>{`+${callingCode}`}</span>
					</li>
				))}
			</ul>
			{found.length === 0 && <div className={styles.empty}>{translate('noData')}</div>}
		</>
	);
}
