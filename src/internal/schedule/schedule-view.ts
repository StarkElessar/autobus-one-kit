/** Какой период виден. */
export const ScheduleView = {
	Day: 'day',
	Week: 'week',
	Month: 'month'
} as const;

export type ScheduleView = typeof ScheduleView[keyof typeof ScheduleView];
