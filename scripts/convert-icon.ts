import type { SVGIcon } from '@progress/kendo-svg-icons';

import type { IconDefinition } from '../src/icons/icon-definition.ts';

/** Переводит иконку Kendo в формат кита. Пропускает только один контур без лишних атрибутов: его и рисует `Icon`. */
export const convertIcon = ({ name, content, viewBox }: SVGIcon): IconDefinition => {
	const path = /^<path d="([\w\s.,+-]+)" ?\/>$/.exec(content)?.[1];

	if (!path || !/^[\d ]+$/.test(viewBox)) {
		throw new Error(`Иконка ${name} не подходит киту, нужен один контур: ${viewBox} ${content}`);
	}

	return { viewBox, path };
};
