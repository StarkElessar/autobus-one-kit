import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentType, useState } from 'react';

import { formatDateTime } from '#internal/date/date-text';

import { Scheduler, type SchedulerProps } from './index';

type MeetingKind = 'Осмотр' | 'Выдача' | 'Собеседование' | 'Ремонт';

interface Meeting {
	id: number;
	title: string;
	kind: MeetingKind;
	start: Date;
	end: Date;
}

const baseDate = new Date(2026, 11, 23);
const at = (day: number, hours = 0, minutes = 0) => new Date(2026, 11, day, hours, minutes);
const kindColors: Record<MeetingKind, string> = {
	'Осмотр': '#cfe8ff',
	'Выдача': '#cdebc8',
	'Собеседование': '#ffe3a3',
	'Ремонт': '#f3c9c9'
};

const meeting = (id: number, kind: MeetingKind, title: string, start: Date, end: Date): Meeting => ({ id, kind, title, start, end });

const meetings: Meeting[] = [
	meeting(1, 'Осмотр', 'Осмотр машины', at(23, 9), at(23, 10, 30)),
	meeting(2, 'Выдача', 'Выдача ключей', at(23, 9, 30), at(23, 11)),
	meeting(3, 'Собеседование', 'Анна Соколова', at(23, 10), at(23, 11, 30)),
	meeting(4, 'Собеседование', 'Борис Лебедев', at(23, 13), at(23, 14)),
	meeting(5, 'Осмотр', 'Осмотр после ремонта', at(21, 8), at(21, 9, 30)),
	meeting(6, 'Выдача', 'Выдача машины', at(22, 12), at(22, 12, 30)),
	meeting(7, 'Собеседование', 'Вера Орлова', at(24, 11), at(24, 12, 30)),
	meeting(8, 'Осмотр', 'Приёмка', at(25, 7, 30), at(25, 10)),
	meeting(9, 'Ремонт', 'Ночная мойка', at(24, 19), at(25, 7)),
	meeting(10, 'Собеседование', 'Глеб Волков', at(8, 10), at(8, 11)),
	meeting(11, 'Выдача', 'Выдача машины', at(8, 12), at(8, 13)),
	meeting(12, 'Осмотр', 'Осмотр', at(8, 15), at(8, 16)),
	meeting(13, 'Собеседование', 'Дарья Смирнова', at(8, 16), at(8, 17)),
	meeting(14, 'Выдача', 'Выдача ключей', at(30, 9), at(30, 10))
];

const longMeetings: Meeting[] = [
	...meetings,
	meeting(101, 'Ремонт', 'Ремонт кузова', at(18), at(23)),
	meeting(102, 'Ремонт', 'Диагностика', at(24), at(24, 23, 59)),
	meeting(103, 'Выдача', 'Выездная выдача', at(22, 10), at(26, 18))
];

const getEventKey = (item: Meeting) => item.id;
const getEventTitle = (item: Meeting) => item.title;
const getEventColor = (item: Meeting) => kindColors[item.kind];
const getStart = (item: Meeting) => item.start;
const getEnd = (item: Meeting) => item.end;

type StoryProps = SchedulerProps<Meeting>;

const meta = {
	component: Scheduler as ComponentType<StoryProps>,
	args: {
		'aria-label': 'Календарь встреч',
		'events': meetings,
		'defaultDate': baseDate,
		'getEventKey': getEventKey,
		'getEventTitle': getEventTitle,
		'getEventColor': getEventColor,
		'getStart': getStart,
		'getEnd': getEnd,
		'height': 560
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

export const WorkWeek: Story = {
	args: { defaultView: 'workWeek', hours: 'work' }
};

export const Week: Story = {
	args: { defaultView: 'week' }
};

/** События от суток лежат в полосе над сеткой. */
export const LongEvents: Story = {
	args: { defaultView: 'week', events: longMeetings, hours: 'work' }
};

export const Month: Story = {
	args: { defaultView: 'month', events: longMeetings, height: 760 }
};

export const Agenda: Story = {
	args: { defaultView: 'agenda', events: longMeetings }
};

export const CustomEvent: Story = {
	args: {
		defaultView: 'workWeek',
		hours: 'work',
		renderEvent: (item, { time }) => (
			<>
				<a
					href='#'
					onClick={(mouseEvent) => {
						mouseEvent.preventDefault();
					}}
				>{item.title}</a>
				<div>{item.kind}, {time}</div>
			</>
		)
	}
};

export const Loading: Story = {
	args: { defaultView: 'workWeek', hours: 'work', loading: true }
};

export const Empty: Story = {
	args: { defaultView: 'agenda', events: [], emptyText: 'На этой неделе встреч нет' }
};

function EditableScheduler() {
	const [events, setEvents] = useState(longMeetings);
	const [text, setText] = useState('ничего не меняли');

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
			<Scheduler
				aria-label='Календарь встреч'
				canMove
				canResize
				events={events}
				defaultDate={baseDate}
				defaultView='week'
				hours='work'
				height={560}
				getEventKey={getEventKey}
				getEventTitle={getEventTitle}
				getEventColor={getEventColor}
				getStart={getStart}
				getEnd={getEnd}
				onEventChange={(item, change) => {
					setEvents((current) => current.map((other) => other.id === item.id ? { ...other, ...change } : other));
					setText(`${item.title}: ${formatDateTime(change.start)} - ${formatDateTime(change.end)}`);
				}}
				onSlotDoubleClick={({ start, end }) => {
					setText(`новая встреча: ${formatDateTime(start)} - ${formatDateTime(end)}`);
				}}
			/>
			<div>{text}</div>
		</div>
	);
}

export const Editable: Story = {
	render: () => <EditableScheduler/>
};
