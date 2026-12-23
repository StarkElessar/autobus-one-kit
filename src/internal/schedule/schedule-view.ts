/** Какой период виден. Лента показывает только часть из них. */
export const ScheduleView = {
	Day: 'day',
	/** С понедельника по пятницу. */
	WorkWeek: 'workWeek',
	Week: 'week',
	Month: 'month',
	/** Список по дням. */
	Agenda: 'agenda'
} as const;

export type ScheduleView = typeof ScheduleView[keyof typeof ScheduleView];
