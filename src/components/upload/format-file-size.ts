export function formatFileSize(
	size: number,
	locale: string,
	units: { kb: string; mb: string }
): string {
	const kilobytes = size / 1024;
	const formatter = new Intl.NumberFormat(locale, {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});

	if (kilobytes < 1024) {
		return `${formatter.format(kilobytes)} ${units.kb}`;
	}

	return `${formatter.format(kilobytes / 1024)} ${units.mb}`;
}
