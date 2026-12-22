export function getFileExtension(name: string): string {
	const dot = name.lastIndexOf('.');

	return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}
