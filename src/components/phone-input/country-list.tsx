import flags from './flags.module.scss';
import styles from './phone-input.module.scss';

import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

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

/** Высота строки до измерения. Настоящую список узнаёт сам: она зависит от темы и от длины названия. */
const estimatedHeight = 24;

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
	const listRef = useRef<HTMLDivElement>(null);
	const [query, setQuery] = useState('');
	const [activeCode, setActiveCode] = useState<PhoneCountry | undefined>(selected);

	const found = useMemo(() => query.trim() ? findCountries(countries, query) : countries, [countries, query]);
	const activeIndex = Math.max(0, found.findIndex(({ code }) => code === activeCode));
	const active = found[activeIndex];
	const getOptionId = (code: PhoneCountry) => `${listId}-${code}`;

	// eslint-disable-next-line react-hooks/incompatible-library -- правило для React Compiler, кит собирается без него
	const virtualizer = useVirtualizer({
		count: found.length,
		getScrollElement: () => listRef.current,
		estimateSize: () => estimatedHeight,
		getItemKey: (index) => found[index]?.code ?? index,
		// чтобы выбранная страна попала в первый же кадр
		initialOffset: activeIndex * estimatedHeight,
		overscan: 5,
		// отмеченную рисуем всегда: на неё ссылается aria-activedescendant
		rangeExtractor: (range) => [...new Set([...defaultRangeExtractor(range), activeIndex])].sort((a, b) => a - b)
	});

	useEffect(() => {
		searchRef.current?.focus({ preventScroll: true });
	}, []);

	useLayoutEffect(() => {
		virtualizer.scrollToIndex(activeIndex, { align: 'center' });
		// eslint-disable-next-line react-hooks/exhaustive-deps -- при открытии, поиске и смене языка: за стрелками прокрутка идёт сама
	}, [query, countries]);

	const moveTo = (index: number) => {
		const next = found[index];

		if (next) {
			setActiveCode(next.code);
			virtualizer.scrollToIndex(index);
		}
	};

	const handleKey = (event: KeyboardEvent) => {
		// в IME этими клавишами выбирают и заканчивают слово
		if (event.nativeEvent.isComposing) {
			return;
		}

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			moveTo(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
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
			<div ref={listRef} id={listId} role='listbox' aria-label={translate('selectCountry')} className={styles.list}>
				<div role='presentation' className={styles.content} style={{ blockSize: virtualizer.getTotalSize() }}>
					{virtualizer.getVirtualItems().map(({ index, start }) => {
						const country = found[index];

						return country && (
							<div
								key={country.code}
								ref={virtualizer.measureElement}
								data-index={index}
								id={getOptionId(country.code)}
								role='option'
								aria-selected={country.code === selected}
								aria-setsize={found.length}
								aria-posinset={index + 1}
								data-active={index === activeIndex || undefined}
								className={styles.option}
								style={{ transform: `translateY(${String(start)}px)` }}
								// иначе нажатие забирает фокус у поиска
								onMouseDown={(event) => {
									event.preventDefault();
								}}
								onClick={() => {
									onSelect(country.code);
								}}
							>
								<span className={flags.flag} data-country={country.code}/>
								<span className={styles.name}>{country.name}</span>
								<span>{`+${country.callingCode}`}</span>
							</div>
						);
					})}
				</div>
			</div>
			{found.length === 0 && <div className={styles.empty}>{translate('noData')}</div>}
		</>
	);
}
