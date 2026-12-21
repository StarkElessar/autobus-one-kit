import { Button, ButtonVariant } from '#components/button';
import { ButtonGroup } from '#components/button-group';
import { Calendar } from '#components/calendar';
import { Checkbox } from '#components/checkbox';
import { ColorPicker } from '#components/color-picker';
import { ComboBox } from '#components/combo-box';
import { DatePicker } from '#components/date-picker';
import { DropDownList } from '#components/drop-down-list';
import { ExpansionPanel } from '#components/expansion-panel';
import { Input } from '#components/input';
import { MainMenu } from '#components/main-menu';
import { Menu } from '#components/menu';
import { NumericInput } from '#components/numeric-input';
import { RadioGroup } from '#components/radio-group';
import { RangeSlider } from '#components/range-slider';
import { Tabs } from '#components/tabs';
import { TextArea } from '#components/text-area';
import { calendarIcon, caretAltDownIcon, type IconDefinition, saveIcon } from '#icons';
import { createDate } from '#internal/date/date';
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
/** Кнопка в конце поля. */
const arrowAccepted = {
	height: { kit: '28px', reason: 'Поле выше на 1px, рамка та же' },
	gap: { kit: 'normal', reason: 'Внутри один элемент, промежуток не виден' },
	borderRadius: { kit: '0px 3px 3px 0px', reason: 'В эталоне углы срезает сама рамка' }
};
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

const openButtonHtml = (icon: IconDefinition) => [
	'<button class="k-input-button k-button k-icon-button" tabindex="-1">',
	'<span class="k-icon k-svg-icon k-button-icon">',
	`<svg viewBox="${icon.viewBox}"><path d="${icon.path}"/></svg>`,
	'</span></button>'
].join('');

const arrowHtml = openButtonHtml(caretAltDownIcon);

const comboBoxHtml = [
	'<span class="k-input k-combobox" style="width: 200px">',
	`<input class="k-input-inner" value="Иван">${arrowHtml}`,
	'</span>'
].join('');

const datePickerHtml = [
	'<span class="k-input k-datepicker" style="width: 200px">',
	`<input class="k-input-inner" value="18.12.2026">${openButtonHtml(calendarIcon)}`,
	'</span>'
].join('');

const trackInset = 'Дорожка отступает на полручки от краёв, чтобы ручки на краях не вылезали за ползунок, RS-11';

const colorPickerHtml = (previewClass = '', maskStyle = ' style="background-color: #1e88e5"') => [
	'<span class="k-colorpicker k-picker k-icon-picker k-picker-md k-picker-solid k-rounded-md">',
	'<span class="k-input-inner">',
	`<span class="k-value-icon k-color-preview${previewClass}"><span class="k-color-preview-mask"${maskStyle}></span></span>`,
	'</span>',
	arrowHtml,
	'</span>'
].join('');

const renderColorPicker = (value: string | null = '#1e88e5') => <ColorPicker defaultValue={value}/>;

/** Неделя с 14 декабря, выбрано 18-е. */
const calendarHtml = [
	'<div class="k-calendar"><div class="k-calendar-view k-calendar-monthview">',
	'<table class="k-calendar-table"><tbody class="k-calendar-tbody"><tr class="k-calendar-tr">',
	...[14, 15, 16, 17, 18, 19, 20].map((day) => [
		`<td class="k-calendar-td${day === 18 ? ' k-selected' : ''}" role="gridcell">`,
		`<span class="k-link" tabindex="-1">${String(day)}</span></td>`
	].join('')),
	'</tr></tbody></table></div></div>'
].join('');

const noBorder = 'Рамка нулевой толщины, видна только у MultiCalendar';
const dayAccepted = (borderColor: string) => ({
	width: { kit: '30px', reason: 'В проекте 28,7px, ячейка кита собрана из высоты контрола' },
	height: { kit: '30px', reason: 'В проекте 32px, высота как у всех контролов' },
	paddingInline: { kit: '0px', reason: 'Число стоит посередине, отступ не виден' },
	borderStyle: { kit: 'solid', reason: noBorder },
	borderColor: { kit: borderColor, reason: noBorder }
});

const renderCalendar = () => <Calendar defaultValue={createDate(2026, 11, 18)}/>;

const people = [{ id: 1, text: 'Иван' }];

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
	<MenuContext value={{ close: noop, sub: null, openSub: noop, closeSub: noop, leaveSub: noop, hover: noop }}>
		<div role='menu' tabIndex={-1} className='menu'>
			<Menu.Item disabled={disabled}>Открыть</Menu.Item>
		</div>
	</MenuContext>
);

const tabsHtml = [
	'<div class="k-tabstrip k-tabstrip-top" style="width: 400px">',
	'<div class="k-tabstrip-items-wrapper k-hstack"><ul class="k-tabstrip-items k-tabstrip-items-start k-reset">',
	'<li class="k-tabstrip-item k-item k-active" tabindex="-1"><span class="k-link">Звонки</span></li>',
	'<li class="k-tabstrip-item k-item" tabindex="-1"><span class="k-link">Встречи</span></li>',
	'<li class="k-tabstrip-item k-item k-disabled" tabindex="-1"><span class="k-link">Сайт</span></li>',
	'</ul></div><div class="k-tabstrip-content k-content k-active" tabindex="-1" style="display: block">Текст</div></div>'
].join('');

const renderTabs = () => (
	<Tabs.Root defaultValue={1} style={{ inlineSize: 400 }}>
		<Tabs.List>
			<Tabs.Tab value={1}>Звонки</Tabs.Tab>
			<Tabs.Tab value={2}>Встречи</Tabs.Tab>
			<Tabs.Tab value={3} disabled>Сайт</Tabs.Tab>
		</Tabs.List>
		<Tabs.Panel value={1}>Текст</Tabs.Panel>
	</Tabs.Root>
);

const tabAccepted = {
	paddingInline: { kit: '10.5px', reason: 'У Kendo отступ поделён между вкладкой и ссылкой в ней: 4.5px и 6px' },
	borderRadius: { kit: '4px 4px 0px 0px', reason: 'Один радиус на весь кит' }
};

const barHtml = [
	'<ul class="k-menu k-header k-menu-horizontal" style="width: 400px">',
	'<li class="k-item k-menu-item k-selected" tabindex="-1"><span class="k-link k-menu-link">Главная</span></li>',
	'<li class="k-item k-menu-item" tabindex="-1"><span class="k-link k-menu-link">Клиенты</span></li>',
	'</ul>'
].join('');

const inLink = 'У Kendo отступ и линия справа стоят на ссылке внутри пункта';
const barAccepted = (color: string) => ({
	paddingInline: { kit: '10px', reason: inLink },
	gap: { kit: '6px', reason: 'Внутри один элемент, промежуток не виден' },
	borderStyle: { kit: 'none solid none none', reason: inLink },
	borderWidth: { kit: '0px 1px 0px 0px', reason: inLink },
	borderColor: { kit: `${color} 163,208,228,255 ${color} ${color}`, reason: inLink }
});

const renderBar = () => (
	<div style={{ inlineSize: 400 }}>
		<MainMenu>
			<Menu.Item current>Главная</Menu.Item>
			<Menu.Item>Клиенты</Menu.Item>
		</MainMenu>
	</div>
);

const sectionHtml = (isOpen: boolean) => [
	'<ul class="k-panelbar" style="width: 400px">',
	`<li class="k-panelbar-header k-item ${isOpen ? 'k-expanded' : ''}"><span class="k-link" tabindex="-1">`,
	'<span class="k-panelbar-item-text">Данные</span>',
	'<span class="k-panelbar-toggle k-icon k-svg-icon"><svg viewBox="0 0 512 512"></svg></span></span>',
	isOpen ? '<div class="k-panelbar-content k-content" style="display: block">Текст</div>' : '',
	'</li></ul>'
].join('');

const renderSection = (isOpen: boolean) => (
	<ExpansionPanel title='Данные' defaultOpen={isOpen} style={{ inlineSize: 400 }}>Текст</ExpansionPanel>
);

const sectionHeader = { reference: '.k-panelbar-header > .k-link', kit: 'button' };

const menuItem = { reference: '.k-link', kit: '[role="menuitem"]' };

const rangeSliderHtml = [
	'<div style="width: 300px">',
	'<div class="k-slider k-rangeslider k-slider-horizontal" style="width: 100%; --kendo-slider-start: 20; --kendo-slider-end: 60">',
	'<div class="k-slider-track-wrap">',
	'<div class="k-slider-track"></div>',
	'<div class="k-slider-selection"></div>',
	'<div class="k-draghandle k-draghandle-start" tabindex="0"></div>',
	'<div class="k-draghandle k-draghandle-end" tabindex="0"></div>',
	'</div></div></div>'
].join('');

const renderRangeSlider = () => (
	<div style={{ inlineSize: 300 }}>
		<RangeSlider min={0} max={100} defaultValue={[20, 60]}/>
	</div>
);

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
		name: 'combo-box',
		referenceHtml: comboBoxHtml,
		render: () => <ComboBox className='input' items={people} defaultValue={1}/>,
		target: field,
		states: fieldStates,
		accepted: { height }
	},
	{
		name: 'combo-box-text',
		referenceHtml: comboBoxHtml,
		render: () => <ComboBox className='input' items={people} defaultValue={1}/>,
		target: fieldText,
		states: fieldStates,
		accepted: { height: { kit: '28px', reason: 'Поле выше на 1px, рамка та же' } }
	},
	{
		name: 'combo-box-arrow',
		referenceHtml: comboBoxHtml,
		render: () => <ComboBox className='input' items={people} defaultValue={1}/>,
		target: button,
		states: [StandState.Normal, StandState.Hover],
		accepted: arrowAccepted
	},
	{
		name: 'date-picker',
		referenceHtml: datePickerHtml,
		render: () => <DatePicker className='input' defaultValue={createDate(2026, 11, 18)}/>,
		target: field,
		states: fieldStates,
		accepted: { height }
	},
	{
		name: 'date-picker-button',
		referenceHtml: datePickerHtml,
		render: () => <DatePicker className='input' defaultValue={createDate(2026, 11, 18)}/>,
		target: button,
		states: [StandState.Normal, StandState.Hover],
		accepted: arrowAccepted
	},
	{
		name: 'color-picker',
		referenceHtml: colorPickerHtml(),
		render: () => renderColorPicker(),
		target: { reference: '.k-colorpicker', kit: 'span:has(> button)' },
		states: [StandState.Normal],
		accepted: { height }
	},
	{
		name: 'color-picker-swatch',
		referenceHtml: colorPickerHtml(),
		render: () => renderColorPicker(),
		target: { reference: '.k-color-preview', kit: 'button > span:first-child' },
		states: [StandState.Normal],
		accepted: {}
	},
	{
		name: 'color-picker-empty-swatch',
		referenceHtml: colorPickerHtml(' k-no-color', ''),
		render: () => renderColorPicker(null),
		target: { reference: '.k-color-preview.k-no-color', kit: 'button > span:first-child[data-empty]' },
		states: [StandState.Normal],
		accepted: {}
	},
	{
		name: 'calendar-day',
		referenceHtml: calendarHtml,
		render: renderCalendar,
		target: { reference: '.k-calendar-td:nth-child(2) .k-link', kit: 'button[aria-label^="вторник, 15 "]' },
		states: [StandState.Normal],
		accepted: dayAccepted('163,208,228,255')
	},
	{
		name: 'calendar-day-hover',
		referenceHtml: calendarHtml,
		render: renderCalendar,
		target: { reference: '.k-calendar-td:nth-child(2) .k-link', kit: 'button[aria-label^="вторник, 15 "]' },
		states: [StandState.Hover],
		accepted: dayAccepted('0,0,0,0')
	},
	{
		name: 'calendar-day-selected',
		referenceHtml: calendarHtml,
		render: renderCalendar,
		target: { reference: '.k-selected .k-link', kit: '[aria-selected="true"] button' },
		states: [StandState.Normal],
		accepted: {
			...dayAccepted('0,0,0,0'),
			fontWeight: { kit: '700', reason: 'Так в проекте' }
		}
	},
	{
		name: 'drop-down-list',
		referenceHtml: [
			'<span class="k-picker k-dropdownlist" tabindex="0" style="width: 200px">',
			'<span class="k-input-inner"><span class="k-input-value-text">Иван</span></span>',
			arrowHtml,
			'</span>'
		].join(''),
		render: () => <DropDownList className='input' items={people} defaultValue={1}/>,
		target: { reference: '.k-picker', kit: '.input' },
		states: [StandState.Normal],
		accepted: { height }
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
	},
	{
		name: 'tab-selected',
		referenceHtml: tabsHtml,
		render: renderTabs,
		target: { reference: '.k-tabstrip-item.k-active', kit: '[role="tab"]:nth-child(1)' },
		states: [StandState.Normal],
		accepted: tabAccepted
	},
	{
		name: 'tab',
		referenceHtml: tabsHtml,
		render: renderTabs,
		target: { reference: '.k-tabstrip-item:nth-child(2)', kit: '[role="tab"]:nth-child(2)' },
		states: [StandState.Normal, StandState.Hover],
		accepted: {
			...tabAccepted,
			color: { kit: '0,51,153,255', reason: 'Под мышью меняется рамка, бледнеть тексту незачем' }
		}
	},
	{
		name: 'tab-disabled',
		referenceHtml: tabsHtml,
		render: renderTabs,
		target: { reference: '.k-tabstrip-item.k-disabled', kit: '[role="tab"]:nth-child(3)' },
		states: [StandState.Normal],
		accepted: tabAccepted
	},
	{
		name: 'tab-panel',
		referenceHtml: tabsHtml,
		render: renderTabs,
		target: { reference: '.k-tabstrip-content', kit: '[role="tabpanel"]' },
		states: [StandState.Normal],
		accepted: {
			borderStyle: { kit: 'none solid solid', reason: 'Сверху линия полосы, у Kendo там рамка нулевой толщины' },
			borderColor: { kit: '0,63,89,255 163,208,228,255 163,208,228,255', reason: 'Сверху рамки нет' },
			borderRadius: { kit: '0px 0px 4px 4px', reason: 'Один радиус на весь кит' }
		}
	},
	{
		name: 'section',
		referenceHtml: sectionHtml(false),
		render: () => renderSection(false),
		target: sectionHeader,
		states: [StandState.Normal, StandState.Hover],
		accepted: {
			backgroundColor: { kit: '194,214,255,255', reason: 'Под мышью цвет один, а не разный у выбранной и невыбранной шапки' }
		}
	},
	{
		name: 'section-open',
		referenceHtml: sectionHtml(true),
		render: () => renderSection(true),
		target: sectionHeader,
		states: [StandState.Normal],
		accepted: {}
	},
	{
		name: 'main-menu-item',
		referenceHtml: barHtml,
		render: renderBar,
		target: { reference: '.k-item:nth-child(2)', kit: '[role="menuitem"]:nth-child(2)' },
		states: [StandState.Normal, StandState.Hover],
		accepted: {
			...barAccepted('0,63,89,255'),
			color: { kit: '0,63,89,255', reason: 'Под мышью меняется фон, бледнеть тексту незачем' }
		}
	},
	{
		name: 'main-menu-current',
		referenceHtml: barHtml,
		render: renderBar,
		target: { reference: '.k-item:nth-child(1)', kit: '[role="menuitem"]:nth-child(1)' },
		states: [StandState.Normal],
		accepted: barAccepted('255,255,255,255')
	},
	{
		name: 'range-slider',
		referenceHtml: rangeSliderHtml,
		render: renderRangeSlider,
		target: { reference: '.k-slider', kit: '[role="group"]' },
		states: [StandState.Normal],
		accepted: { height: { kit: '30px', reason: 'Высота контрола, решение проекта RS-11' } }
	},
	{
		name: 'range-slider-track',
		referenceHtml: rangeSliderHtml,
		render: renderRangeSlider,
		target: { reference: '.k-slider-track', kit: '[data-slider-track]' },
		states: [StandState.Normal],
		accepted: { width: { kit: '284px', reason: trackInset } }
	},
	{
		name: 'range-slider-selection',
		referenceHtml: rangeSliderHtml,
		render: renderRangeSlider,
		target: { reference: '.k-slider-selection', kit: '[data-slider-selection]' },
		states: [StandState.Normal],
		accepted: { width: { kit: '113.59375px', reason: trackInset } }
	},
	{
		name: 'range-slider-handle',
		referenceHtml: rangeSliderHtml,
		render: renderRangeSlider,
		target: { reference: '.k-draghandle-start', kit: '[data-slider-track] + [role="slider"]' },
		states: [StandState.Normal, StandState.Hover, StandState.Focus],
		accepted: {}
	}
];
