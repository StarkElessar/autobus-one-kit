import { Button, ButtonVariant } from '#components/button';
import { ButtonGroup } from '#components/button-group';
import { Checkbox } from '#components/checkbox';
import { Input } from '#components/input';
import { Menu } from '#components/menu';
import { NumericInput } from '#components/numeric-input';
import { RadioGroup } from '#components/radio-group';
import { TextArea } from '#components/text-area';
import { saveIcon } from '#icons';
import { MenuContext } from '#internal/menu-context';

import { type StandCase, StandState } from './stand-case';

const iconHtml = [
	'<span class="k-icon k-svg-icon k-button-icon">',
	`<svg viewBox="${saveIcon.viewBox}"><path d="${saveIcon.path}"/></svg>`,
	'</span>'
].join('');

const textHtml = '<span class="k-button-text">Сохранить</span>';

const height = { kit: '30px', reason: 'Вместо 29px, решение владельца для всех контролов' };

const button = { reference: 'button', kit: 'button' };
/** Рамка поля. */
const field = { reference: '.k-input', kit: 'span' };
/** Текст внутри рамки. */
const fieldText = { reference: 'input', kit: 'input' };
const fieldStates = [StandState.Normal, StandState.Focus];

const inputHtml = (className = '', attributes = '') => [
	`<span class="k-input k-textbox ${className}" style="width: 200px">`,
	`<input class="k-input-inner" value="Иван" ${attributes}>`,
	'</span>'
].join('');

const numericHtml = [
	'<span class="k-input k-numerictextbox" style="width: 200px">',
	'<input class="k-input-inner" value="1\u00a0234">',
	'</span>'
].join('');

const textAreaHtml = (className = '', attributes = '') => [
	`<span class="k-input k-textarea ${className}" style="width: 200px">`,
	`<textarea class="k-input-inner k-resize-y" rows="3" ${attributes}>Иван</textarea>`,
	'</span>'
].join('');

/** Текст внутри многострочного поля. */
const areaText = { reference: 'textarea', kit: 'textarea' };

const squareButton = {
	height,
	width: { kit: '30px', reason: 'Ширина равна высоте' },
	paddingInline: { kit: '0px', reason: 'Размер задан шириной, а не отступами' },
	gap: { kit: '6px', reason: 'Внутри один элемент, промежуток не виден' }
};

const groupHtml = [
	'<div class="k-button-group">',
	`<button class="k-button">${textHtml}</button>`,
	`<button class="k-button k-selected">${textHtml}</button>`,
	'<button class="k-button">Отмена</button>',
	'</div>'
].join('');

const groupButton = (position: number) => {
	const selector = `button:nth-of-type(${String(position)})`;

	return { reference: selector, kit: selector };
};

const renderGroup = () => (
	<ButtonGroup.Root defaultValue={2}>
		<ButtonGroup.Item value={1}>Сохранить</ButtonGroup.Item>
		<ButtonGroup.Item value={2}>Сохранить</ButtonGroup.Item>
		<ButtonGroup.Item value={3}>Отмена</ButtonGroup.Item>
	</ButtonGroup.Root>
);

const checkHtml = (type: string, className = '', attributes = '') =>
	`<input type="${type}" class="k-${type} ${className}" aria-label="Фото" ${attributes}>`;

/** Квадрат флажка и круг радио. */
const mark = { reference: 'input', kit: 'input' };

const noText = 'Текста внутри нет, по шрифту подписи квадрат встаёт у первой строки';
const checkFont = {
	fontFamily: { kit: '"MS Sans Serif", arial, serif', reason: noText },
	fontSize: { kit: '12px', reason: noText },
	lineHeight: { kit: '18px', reason: noText }
};

const menuHtml = (className = '') => [
	'<ul class="k-menu-group k-context-menu k-menu k-menu-vertical" style="width: 202px">',
	`<li class="k-item k-menu-item ${className}"><span class="k-link k-menu-link" tabindex="-1">Открыть</span></li>`,
	'</ul>'
].join('');

const noop = () => undefined;

/** Пункт без меню: оно открылось бы поверх остальных случаев. */
const renderMenuItem = (disabled = false) => (
	<MenuContext value={{ close: noop, sub: null, openSub: noop, closeSub: noop, hover: noop }}>
		<div role='menu' tabIndex={-1} className='menu'>
			<Menu.Item disabled={disabled}>Открыть</Menu.Item>
		</div>
	</MenuContext>
);

const menuItem = { reference: '.k-link', kit: '[role="menuitem"]' };

export const cases: readonly StandCase[] = [
	{
		name: 'menu-item',
		referenceHtml: menuHtml(),
		render: () => renderMenuItem(),
		target: menuItem,
		states: [StandState.Normal, StandState.Hover],
		accepted: {}
	},
	{
		name: 'menu-item-disabled',
		referenceHtml: menuHtml('k-disabled'),
		render: () => renderMenuItem(true),
		target: menuItem,
		states: [StandState.Normal],
		accepted: { opacity: { kit: '0.65', reason: 'В эталоне бледный весь <li>, сама ссылка внутри него нет' } }
	},
	{
		name: 'base',
		referenceHtml: `<button class="k-button">${textHtml}</button>`,
		render: () => <Button>Сохранить</Button>,
		target: button,
		states: Object.values(StandState),
		accepted: { height }
	},
	{
		name: 'primary',
		referenceHtml: `<button class="k-button k-button-primary">${textHtml}</button>`,
		render: () => <Button variant={ButtonVariant.Primary}>Сохранить</Button>,
		target: button,
		states: Object.values(StandState),
		accepted: { height }
	},
	{
		name: 'disabled',
		referenceHtml: `<button class="k-button k-disabled" disabled>${textHtml}</button>`,
		render: () => <Button disabled>Сохранить</Button>,
		target: button,
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'with-icon',
		referenceHtml: `<button class="k-button">${iconHtml}${textHtml}</button>`,
		render: () => <Button icon={saveIcon}>Сохранить</Button>,
		target: button,
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'icon-only',
		referenceHtml: `<button class="k-button k-icon-button" aria-label="Сохранить">${iconHtml}</button>`,
		render: () => <Button icon={saveIcon} aria-label='Сохранить'/>,
		target: button,
		states: [StandState.Normal],
		accepted: squareButton
	},
	{
		name: 'input',
		referenceHtml: inputHtml(),
		render: () => <Input className='input' defaultValue='Иван'/>,
		target: field,
		states: fieldStates,
		accepted: { height }
	},
	{
		name: 'input-text',
		referenceHtml: inputHtml(),
		render: () => <Input className='input' defaultValue='Иван'/>,
		target: fieldText,
		states: fieldStates,
		accepted: { height: { kit: '28px', reason: 'Поле выше на 1px, рамка та же' } }
	},
	{
		name: 'input-invalid',
		referenceHtml: inputHtml('k-invalid'),
		render: () => <Input className='input' defaultValue='Иван' invalid/>,
		target: field,
		states: fieldStates,
		accepted: { height }
	},
	{
		name: 'input-disabled',
		referenceHtml: inputHtml('k-disabled', 'disabled'),
		render: () => <Input className='input' defaultValue='Иван' disabled/>,
		target: field,
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'numeric-input',
		referenceHtml: numericHtml,
		render: () => <NumericInput className='input' defaultValue={1234}/>,
		target: field,
		states: fieldStates,
		accepted: { height }
	},
	{
		name: 'numeric-input-text',
		referenceHtml: numericHtml,
		render: () => <NumericInput className='input' defaultValue={1234}/>,
		target: fieldText,
		states: fieldStates,
		accepted: { height: { kit: '28px', reason: 'Поле выше на 1px, рамка та же' } }
	},
	{
		name: 'text-area',
		referenceHtml: textAreaHtml(),
		render: () => <TextArea className='input' defaultValue='Иван'/>,
		target: field,
		states: fieldStates,
		accepted: {}
	},
	{
		name: 'text-area-text',
		referenceHtml: textAreaHtml(),
		render: () => <TextArea className='input' defaultValue='Иван'/>,
		target: areaText,
		states: fieldStates,
		accepted: {}
	},
	{
		name: 'text-area-invalid',
		referenceHtml: textAreaHtml('k-invalid'),
		render: () => <TextArea className='input' defaultValue='Иван' invalid/>,
		target: field,
		states: fieldStates,
		accepted: {}
	},
	{
		name: 'text-area-disabled',
		referenceHtml: textAreaHtml('k-disabled', 'disabled'),
		render: () => <TextArea className='input' defaultValue='Иван' disabled/>,
		target: field,
		states: [StandState.Normal],
		accepted: {}
	},
	{
		name: 'checkbox',
		referenceHtml: checkHtml('checkbox'),
		render: () => <Checkbox aria-label='Фото'/>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'checkbox-checked',
		referenceHtml: checkHtml('checkbox', '', 'checked'),
		render: () => <Checkbox aria-label='Фото' defaultChecked/>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'checkbox-invalid',
		referenceHtml: checkHtml('checkbox', 'k-invalid'),
		render: () => <Checkbox aria-label='Фото' invalid/>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'radio',
		referenceHtml: checkHtml('radio'),
		render: () => <RadioGroup.Root><RadioGroup.Item value='photo' aria-label='Фото'/></RadioGroup.Root>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'radio-checked',
		referenceHtml: checkHtml('radio', '', 'checked'),
		render: () => <RadioGroup.Root defaultValue='photo'><RadioGroup.Item value='photo' aria-label='Фото'/></RadioGroup.Root>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'radio-invalid',
		referenceHtml: checkHtml('radio', 'k-invalid'),
		render: () => <RadioGroup.Root invalid><RadioGroup.Item value='photo' aria-label='Фото'/></RadioGroup.Root>,
		target: mark,
		states: fieldStates,
		accepted: checkFont
	},
	{
		name: 'button-group-first',
		referenceHtml: groupHtml,
		render: renderGroup,
		target: groupButton(1),
		states: [StandState.Normal, StandState.Hover, StandState.Active],
		accepted: { height }
	},
	{
		name: 'button-group-selected',
		referenceHtml: groupHtml,
		render: renderGroup,
		target: groupButton(2),
		states: [StandState.Normal, StandState.Hover, StandState.Active],
		accepted: { height }
	},
	{
		name: 'button-group-last',
		referenceHtml: groupHtml,
		render: renderGroup,
		target: groupButton(3),
		states: [StandState.Normal, StandState.Hover, StandState.Active],
		accepted: { height }
	}
];
