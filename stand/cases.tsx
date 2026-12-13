import { Button, ButtonVariant } from '#components/button';
import { saveIcon } from '#icons';

import { type StandCase, StandState } from './stand-case';

const iconHtml = [
	'<span class="k-icon k-svg-icon k-button-icon">',
	`<svg viewBox="${saveIcon.viewBox}"><path d="${saveIcon.path}"/></svg>`,
	'</span>'
].join('');

const textHtml = '<span class="k-button-text">Сохранить</span>';

const height = { kit: '30px', reason: 'Вместо 29px, решение владельца для всех контролов' };

const squareButton = {
	height,
	width: { kit: '30px', reason: 'Ширина равна высоте' },
	paddingInline: { kit: '0px', reason: 'Размер задан шириной, а не отступами' },
	gap: { kit: '6px', reason: 'Внутри один элемент, промежуток не виден' }
};

export const cases: readonly StandCase[] = [
	{
		name: 'base',
		referenceHtml: `<button class="k-button">${textHtml}</button>`,
		render: () => <Button>Сохранить</Button>,
		states: Object.values(StandState),
		accepted: { height }
	},
	{
		name: 'primary',
		referenceHtml: `<button class="k-button k-button-primary">${textHtml}</button>`,
		render: () => <Button variant={ButtonVariant.Primary}>Сохранить</Button>,
		states: Object.values(StandState),
		accepted: { height }
	},
	{
		name: 'disabled',
		referenceHtml: `<button class="k-button k-disabled" disabled>${textHtml}</button>`,
		render: () => <Button disabled>Сохранить</Button>,
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'with-icon',
		referenceHtml: `<button class="k-button">${iconHtml}${textHtml}</button>`,
		render: () => <Button icon={saveIcon}>Сохранить</Button>,
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'icon-only',
		referenceHtml: `<button class="k-button k-icon-button" aria-label="Сохранить">${iconHtml}</button>`,
		render: () => <Button icon={saveIcon} aria-label='Сохранить'/>,
		states: [StandState.Normal],
		accepted: squareButton
	}
];
