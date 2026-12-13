export interface StyleDifference {
	property: string;
	reference: string;
	kit: string;
}

/** Осознанные отличия: свойство, его значение в ките и причина. */
export type AcceptedDifferences = Readonly<Record<string, { kit: string; reason: string }>>;

type Styles = Readonly<Record<string, string>>;

const missing = 'нет';
const rgba = /\d+,\d+,\d+,\d+/g;

const channels = (value: string) => (value.match(rgba) ?? []).flatMap((color) => color.split(',').map(Number));

/** Прозрачный слой тени и отсутствие тени выглядят одинаково. */
const withoutTransparentShadows = (value: string) =>
	value.split(', ').filter((layer) => !/^\d+,\d+,\d+,0 /.test(layer)).join(', ') || 'none';

/** Цвета приходят как `r,g,b,a`. Браузер округляет их по-разному, поэтому канал может отличаться на 1. */
const isSame = (reference: string, kit: string) => {
	const kitChannels = channels(kit);

	return reference.replace(rgba, 'цвет') === kit.replace(rgba, 'цвет')
		&& channels(reference).every((channel, index) => Math.abs(channel - (kitChannels[index] ?? NaN)) <= 1);
};

const isDifferent = ({ property, reference, kit }: StyleDifference) => property === 'boxShadow'
	? !isSame(withoutTransparentShadows(reference), withoutTransparentShadows(kit))
	: !isSame(reference, kit);

/** Чем кит отличается от эталона, кроме осознанных отличий. */
export const diffStyles = (reference: Styles, kit: Styles, accepted: AcceptedDifferences = {}): StyleDifference[] =>
	[...new Set([...Object.keys(reference), ...Object.keys(kit)])]
		.map((property) => ({ property, reference: reference[property] ?? missing, kit: kit[property] ?? missing }))
		.filter((difference) => accepted[difference.property]?.kit !== difference.kit && isDifferent(difference));
