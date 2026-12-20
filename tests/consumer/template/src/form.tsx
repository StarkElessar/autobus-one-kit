/** Все контролы, меню, окно, сообщение и уведомление. Загружается отдельно от кнопки: по ней видно, что кит не тянет лишнего. */
import { AutoComplete } from '@stark/autobus-one-kit/auto-complete';
import { Button } from '@stark/autobus-one-kit/button';
import { ButtonGroup } from '@stark/autobus-one-kit/button-group';
import { Checkbox } from '@stark/autobus-one-kit/checkbox';
import { Calendar } from '@stark/autobus-one-kit/calendar';
import { ComboBox } from '@stark/autobus-one-kit/combo-box';
import { ContextMenu } from '@stark/autobus-one-kit/context-menu';
import { showConfirm } from '@stark/autobus-one-kit/dialog';
import { DatePicker, formatDate } from '@stark/autobus-one-kit/date-picker';
import { DateTimePicker } from '@stark/autobus-one-kit/date-time-picker';
import { DropDownButton } from '@stark/autobus-one-kit/drop-down-button';
import { DropDownList } from '@stark/autobus-one-kit/drop-down-list';
import { DurationInput } from '@stark/autobus-one-kit/duration-input';
import { ExpansionPanel } from '@stark/autobus-one-kit/expansion-panel';
import { Field } from '@stark/autobus-one-kit/field';
import { Input } from '@stark/autobus-one-kit/input';
import { KitProvider } from '@stark/autobus-one-kit/kit-provider';
import { MainMenu } from '@stark/autobus-one-kit/main-menu';
import { MaskedInput } from '@stark/autobus-one-kit/masked-input';
import { Menu } from '@stark/autobus-one-kit/menu';
import { MultiCalendar } from '@stark/autobus-one-kit/multi-calendar';
import { MultiSelect } from '@stark/autobus-one-kit/multi-select';
import { formatNumber, NumericInput } from '@stark/autobus-one-kit/numeric-input';
import { PasswordInput } from '@stark/autobus-one-kit/password-input';
import { Period, type PeriodValue } from '@stark/autobus-one-kit/period';
import { type PhoneCountry, PhoneInput } from '@stark/autobus-one-kit/phone-input';
import { RadioGroup } from '@stark/autobus-one-kit/radio-group';
import { Tabs } from '@stark/autobus-one-kit/tabs';
import { TextArea } from '@stark/autobus-one-kit/text-area';
import { showToast } from '@stark/autobus-one-kit/toast';
import { TimePicker } from '@stark/autobus-one-kit/time-picker';
import { Tooltip } from '@stark/autobus-one-kit/tooltip';
import { Window } from '@stark/autobus-one-kit/window';
import { useState } from 'react';

const country: PhoneCountry = 'ru';
const cities = [{ id: 1, text: 'Москва' }, { id: 2, text: 'Казань' }];

export default function Form() {
	const [phone, setPhone] = useState('');
	const [sent, setSent] = useState('');
	const [price, setPrice] = useState<number | null>(1500);
	const [kind, setKind] = useState<'group' | 'personal' | null>('group');
	const [days, setDays] = useState<readonly number[]>([1]);
	const [city, setCity] = useState<number | null>(1);
	const [cityIds, setCityIds] = useState([-1]);
	const [date, setDate] = useState<Date | null>(null);
	const [period, setPeriod] = useState<PeriodValue>({ from: null, to: null });
	const [dates, setDates] = useState<Date[]>([]);
	const [isPublic, setIsPublic] = useState(false);
	const [isOpen, setIsOpen] = useState(false);

	const items = (
		<Menu.Item
			onSelect={() => {
				setIsOpen(true);
			}}
		>
			Править
		</Menu.Item>
	);

	const close = async () => {
		if (await showConfirm({ title: 'Закрыть окно?' })) {
			setIsOpen(false);
			showToast({ kind: 'success', content: 'Окно закрыто' });
		}
	};

	return (
		<KitProvider labelTag='label' numberFormat={{ group: ' ', decimal: ',' }}>
			<MainMenu aria-label='Главное меню'>
				<Menu.Item href='/' current>Главная</Menu.Item>
				<Menu.Sub label='CRM'><Menu.Item>Клиенты</Menu.Item></Menu.Sub>
			</MainMenu>
			<Tabs.Root defaultValue='first'>
				<Tabs.List>
					<Tabs.Tab value='first'>Первая</Tabs.Tab>
					<Tabs.Tab value='second'>Вторая</Tabs.Tab>
				</Tabs.List>
				<Tabs.Panel value='second' keepMounted>
					<ExpansionPanel title='Блок' defaultOpen>Внутри блока</ExpansionPanel>
				</Tabs.Panel>
			</Tabs.Root>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					void import('@stark/autobus-one-kit/phone').then(({ parsePhone }) => {
						setSent(parsePhone(phone, country)?.number ?? 'нет');
					});
				}}
			>
				<Field.Root required>
					<Field.Label>Телефон</Field.Label>
					<Field.Control><PhoneInput defaultCountry={country} value={phone} onValueChange={setPhone}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<Field.Root><Field.Label>Название</Field.Label><Field.Control><Input/></Field.Control></Field.Root>
				<Field.Root><Field.Label>Пароль</Field.Label><Field.Control><PasswordInput/></Field.Control></Field.Root>
				<Field.Root><Field.Label>Договор</Field.Label><Field.Control><MaskedInput mask='00-000/A'/></Field.Control></Field.Root>
				<Field.Root><Field.Label>Комментарий</Field.Label><Field.Control><TextArea/></Field.Control></Field.Root>
				<Field.Root>
					<Field.Label>Цена</Field.Label>
					<Field.Control><NumericInput decimals={2} value={price} onValueChange={setPrice}/></Field.Control>
				</Field.Root>
				<Field.Root>
					<Field.Label>Город</Field.Label>
					<Field.Control><ComboBox items={cities} value={city} onValueChange={setCity}/></Field.Control>
				</Field.Root>
				<MultiSelect aria-label='Города' items={cities} withAll value={cityIds} onValueChange={setCityIds}/>
				<DropDownList aria-label='Код' items={[{ code: 'a' }]} getId={({ code }) => code} getText={({ code }) => code}/>
				<AutoComplete aria-label='Адрес' items={['Лесная улица']}/>
				<Field.Root>
					<Field.Label>Дата</Field.Label>
					<Field.Control><DatePicker value={date} onValueChange={setDate}/></Field.Control>
					<Field.Error/>
				</Field.Root>
				<DateTimePicker aria-label='Выезд' value={date} onValueChange={setDate}/>
				<TimePicker aria-label='Время' value={date} onValueChange={setDate}/>
				<DurationInput aria-label='В пути' defaultValue={90}/>
				<Period aria-label='Период' kind='month' value={period} onValueChange={setPeriod}/>
				<Calendar value={date} onValueChange={setDate}/>
				<MultiCalendar value={dates} onValueChange={setDates}/>
				<p>{date && formatDate(date)}</p>
				<Field.Mode editing={false}>
					<Field.Root>
						<Field.Label>Итого</Field.Label>
						<Field.Value>{formatNumber(price ?? 0, { decimals: 2 })}</Field.Value>
					</Field.Root>
				</Field.Mode>
				<RadioGroup.Root value={kind} onValueChange={setKind}>
					<RadioGroup.Item value='group'>Групповая</RadioGroup.Item>
					<RadioGroup.Item value='personal'>Личная</RadioGroup.Item>
				</RadioGroup.Root>
				<ButtonGroup.Root multiple value={days} onValueChange={setDays}>
					<ButtonGroup.Item value={1}>Пн</ButtonGroup.Item>
					<ButtonGroup.Item value={2}>Вт</ButtonGroup.Item>
				</ButtonGroup.Root>
				<Checkbox checked={isPublic} onCheckedChange={setIsPublic}>Показывать на сайте</Checkbox>
				<Button type='submit'>Отправить</Button>
				<output>{sent}</output>
			</form>
			<ContextMenu items={items}><p>Правая кнопка</p></ContextMenu>
			<Tooltip content='Подсказка'><span>Слово</span></Tooltip>
			<DropDownButton items={items}>Действия</DropDownButton>
			{isOpen && (
				<Window.Root title='Окно' modal onClose={() => void close()}>
					<Window.Content>Текст окна</Window.Content>
				</Window.Root>
			)}
		</KitProvider>
	);
}
