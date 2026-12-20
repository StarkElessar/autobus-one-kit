import flags from './flags.module.scss';
import styles from './phone-input.module.scss';

import { useEffect, useMemo, useRef, useState } from 'react';

import { Input } from '#components/input';
import { ListBox } from '#internal';
import { useTranslate } from '#internal/kit-context';
import { simplifyText } from '#internal/list';
import { useList } from '#internal/use-list';
import type { PhoneCountry, PhoneCountryInfo } from '#phone';

/** Сначала точный код, потом названия с этого начала, потом остальные. */
const findCountries = (countries: PhoneCountryInfo[], query: string) => {
	const text = simplifyText(query);
	const digits = text.replace(/^\+/, '');

	const rank = ({ code, name, englishName, callingCode }: PhoneCountryInfo) => {
		const names = [simplifyText(name), simplifyText(englishName)];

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
	const searchRef = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState('');

	const entries = useMemo(
		() => {
			const found = query.trim() ? findCountries(countries, query) : countries;

			return found.map((country) => ({ id: country.code, text: country.name, item: country }));
		},
		[countries, query]
	);

	const list = useList({ entries, startFromFirst: true, initialId: selected });
	const selectedIds = useMemo(() => new Set([selected]), [selected]);

	useEffect(
		() => {
			searchRef.current?.focus({ preventScroll: true });
		},
		[]
	);

	return (
		<>
			<div className={styles.search}>
				<Input
					ref={searchRef}
					role='combobox'
					aria-label={translate('findCountry')}
					aria-expanded
					aria-controls={list.domId}
					aria-autocomplete='list'
					aria-activedescendant={list.activeDomId}
					autoComplete='off'
					placeholder={translate('findCountry')}
					value={query}
					onValueChange={(next) => {
						setQuery(next);
						list.reset(next.trim() ? null : selected);
					}}
					onKeyDown={(event) => {
						if (!list.handleKey(event) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
							// поиск стоит внутри формы страницы
							event.preventDefault();

							if (list.active?.item) {
								onSelect(list.active.item.code);
							}
						}
					}}
				/>
			</div>
			<ListBox
				list={list}
				selected={selectedIds}
				aria-label={translate('selectCountry')}
				empty={translate('noData')}
				renderEntry={({ item, text }) => item && (
					<>
						<span className={flags.flag} data-country={item.code}/>
						<span className={styles.name}>{text}</span>
						<span>{`+${item.callingCode}`}</span>
					</>
				)}
				onSelect={({ item }) => {
					if (item) {
						onSelect(item.code);
					}
				}}
			/>
		</>
	);
}
