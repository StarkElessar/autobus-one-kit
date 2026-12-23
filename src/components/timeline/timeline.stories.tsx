import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentType, useState } from 'react';

import { formatDate, formatTime } from '#internal/date/date-text';

import { Timeline, type TimelineProps, type TimelineSlot, type TimelineView } from './index';

interface BusRow {
	key: string;
	title: string;
	driver: string;
	group: string;
}

type TripTitle = 'Аэропорт' | 'Вокзал' | 'Экскурсия' | 'Ремонт';

interface Trip {
	id: number;
	title: TripTitle;
	rowKey: string;
	start: Date;
	end: Date;
}

const baseDate = new Date(2026, 11, 23);
const at = (day: number, hours: number, minutes = 0) => new Date(2026, 11, day, hours, minutes);
const tripColors: Record<TripTitle, string> = {
	'Аэропорт': '#cfe8ff',
	'Вокзал': '#ffe3a3',
	'Экскурсия': '#d9c7f5',
	'Ремонт': '#f5f5dc'
};
const driverNames = ['Анна Соколова', 'Борис Лебедев', 'Вера Орлова', 'Глеб Волков', 'Дарья Смирнова', 'Егор Морозов'];

const buses: BusRow[] = Array.from({ length: 12 }, (_, index) => ({
	key: `bus-${String(index + 1)}`,
	title: `Автобус ${String(101 + index)}`,
	driver: driverNames[index % driverNames.length] ?? '',
	group: 'buses'
}));

const noBusRows: BusRow[] = [
	{ key: 'no-bus-large', title: 'Без машины: большие', driver: 'Свободная машина', group: 'no-bus' },
	{ key: 'no-bus-small', title: 'Без машины: малые', driver: 'Свободная машина', group: 'no-bus' }
];

const trip = (
	id: number,
	title: TripTitle,
	busNumber: number,
	startDay: number,
	startHour: number,
	startMinute: number,
	endDay: number,
	endHour: number,
	endMinute: number
): Trip => ({
	id,
	title,
	rowKey: `bus-${String(busNumber)}`,
	start: at(startDay, startHour, startMinute),
	end: at(endDay, endHour, endMinute)
});

const trips: Trip[] = [
	trip(1, 'Аэропорт', 1, 23, 8, 0, 23, 10, 30),
	trip(2, 'Вокзал', 1, 23, 9, 30, 23, 11, 30),
	trip(3, 'Экскурсия', 2, 23, 7, 0, 23, 14, 0),
	trip(4, 'Ремонт', 3, 23, 12, 0, 23, 16, 0),
	trip(5, 'Аэропорт', 4, 23, 15, 0, 23, 18, 0),
	trip(6, 'Вокзал', 5, 23, 8, 0, 23, 9, 30),
	trip(7, 'Экскурсия', 6, 23, 16, 0, 23, 20, 0),
	trip(8, 'Вокзал', 2, 21, 9, 0, 21, 12, 0),
	trip(9, 'Аэропорт', 3, 22, 7, 0, 22, 9, 30),
	trip(10, 'Ремонт', 4, 24, 10, 0, 24, 13, 0),
	trip(11, 'Экскурсия', 5, 25, 8, 0, 25, 17, 0),
	trip(12, 'Вокзал', 6, 26, 11, 0, 26, 15, 0),
	trip(13, 'Аэропорт', 7, 27, 7, 0, 27, 12, 0),
	trip(14, 'Вокзал', 8, 24, 22, 0, 25, 6, 0),
	trip(15, 'Экскурсия', 9, 1, 9, 0, 1, 15, 0),
	trip(16, 'Ремонт', 10, 5, 10, 0, 5, 18, 0),
	trip(17, 'Аэропорт', 11, 12, 7, 0, 12, 12, 0),
	trip(18, 'Вокзал', 12, 18, 13, 0, 18, 19, 0),
	trip(19, 'Ремонт', 3, 28, 8, 0, 28, 16, 0),
	trip(20, 'Экскурсия', 4, 31, 9, 0, 31, 13, 0)
];

const groupsTrips: Trip[] = [
	...trips,
	{
		id: 101,
		title: 'Экскурсия',
		rowKey: 'no-bus-large',
		start: at(23, 9),
		end: at(23, 13)
	},
	{
		id: 102,
		title: 'Вокзал',
		rowKey: 'no-bus-small',
		start: at(23, 15),
		end: at(23, 17)
	}
];

const getRowKey = (row: BusRow) => row.key;
const renderRow = (row: BusRow) => <span>{row.title}</span>;
const getEventRow = (item: Trip) => item.rowKey;
const getRowGroup = (row: BusRow) => row.group;
const getEventKey = (item: Trip) => item.id;
const getEventTitle = (item: Trip) => item.title;
const getEventColor = (item: Trip) => tripColors[item.title];
const getStart = (item: Trip) => item.start;
const getEnd = (item: Trip) => item.end;

type StoryProps = TimelineProps<Trip, BusRow>;

const meta = {
	component: Timeline as ComponentType<StoryProps>,
	args: {
		'aria-label': 'Лента занятости',
		'rows': buses,
		'events': trips,
		'defaultDate': baseDate,
		'getRowKey': getRowKey,
		'renderRow': renderRow,
		'getEventKey': getEventKey,
		'getEventTitle': getEventTitle,
		'getEventColor': getEventColor,
		'getStart': getStart,
		'getEnd': getEnd,
		'getEventRow': getEventRow,
		'height': 400
	},
	decorators: [
		(Story) => (
			<div
				style={{
					inlineSize: 'min(1000px, 100vw - 48px)',
					fontFamily: 'var(--autobus-font-family)',
					fontSize: 'var(--autobus-font-size)'
				}}
			>
				<Story/>
			</div>
		)
	]
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

export const Day: Story = {
	args: { defaultView: 'day', hours: 'work' }
};

export const Week: Story = {
	args: { defaultView: 'week' }
};

export const Month: Story = {
	args: { defaultView: 'month' }
};

export const EventsHours: Story = {
	args: { defaultView: 'day', hours: 'events' }
};

export const Groups: Story = {
	args: {
		rows: [...noBusRows, ...buses],
		events: groupsTrips,
		getRowGroup: getRowGroup,
		defaultView: 'day',
		hours: 'work'
	}
};

export const Compact: Story = {
	args: {
		defaultView: 'week',
		eventHeight: 20,
		columnWidth: 20,
		renderEvent: () => null
	}
};

export const CustomEvent: Story = {
	args: {
		defaultView: 'week',
		renderEvent: (item, state) => (
			<span style={{ whiteSpace: 'nowrap' }}>
				<strong>{item.title}</strong> {state.time}
				<br/>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
					}}
				>Подробнее</a>
			</span>
		),
		renderRow: (row) => (
			<span style={{ display: 'flex', flexDirection: 'column' }}>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
					}}
				>{row.title}</a>
				<span>{row.driver}</span>
			</span>
		)
	}
};

export const Loading: Story = {
	args: {
		defaultView: 'week',
		loading: true
	}
};

export const Empty: Story = {
	args: {
		rows: [],
		events: [],
		defaultView: 'day',
		emptyText: 'На этот день рейсов нет'
	}
};

const describeSlot = (slot: TimelineSlot<BusRow>): string =>
	`${slot.row.title}: ${formatTime(slot.start)} - ${formatTime(slot.end)}`;

function InteractiveTimeline() {
	const [date, setDate] = useState(baseDate);
	const [view, setView] = useState<TimelineView>('day');
	const [range, setRange] = useState('');
	const [eventText, setEventText] = useState('');
	const [slotText, setSlotText] = useState('');

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
			<Timeline
				aria-label='Лента занятости'
				rows={buses}
				events={trips}
				date={date}
				view={view}
				height={400}
				getRowKey={getRowKey}
				renderRow={renderRow}
				getEventKey={getEventKey}
				getEventTitle={getEventTitle}
				getEventColor={getEventColor}
				getStart={getStart}
				getEnd={getEnd}
				getEventRow={getEventRow}
				onDateChange={setDate}
				onViewChange={setView}
				onRangeChange={(next) => {
					setRange(`${formatDate(next.start)} - ${formatDate(next.end)}`);
				}}
				onEventClick={(item) => {
					setEventText(`${item.title} (${String(item.id)})`);
				}}
				onSlotClick={(slot) => {
					setSlotText(describeSlot(slot));
				}}
			/>
			<div>
				onRangeChange: {range || 'нет'}; onEventClick: {eventText || 'нет'}; onSlotClick: {slotText || 'нет'}
			</div>
		</div>
	);
}

export const Interactive: Story = {
	render: () => <InteractiveTimeline/>
};
