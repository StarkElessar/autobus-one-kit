/** Какие часы суток видны. */
export const ScheduleHours = {
	/** Все сутки. */
	All: 'all',
	/** От `workDayStart` до `workDayEnd`. */
	Work: 'work',
	/** От самого раннего события до самого позднего. */
	Events: 'events'
} as const;

export type ScheduleHours = typeof ScheduleHours[keyof typeof ScheduleHours];
