import { ScheduleView } from '#internal/schedule/schedule-view';

/** Какой период виден. */
export const TimelineView = {
	Day: ScheduleView.Day,
	Week: ScheduleView.Week,
	Month: ScheduleView.Month
} as const;

export type TimelineView = typeof TimelineView[keyof typeof TimelineView];
