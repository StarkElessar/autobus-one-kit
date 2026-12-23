const solidTag = /<(?:img|video|audio|iframe|object|embed|canvas|svg|math|table|hr|input|select|button|textarea)\b/i;
const anyTag = /<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi;

/** Пустой абзац или пустой список: теги есть, показывать нечего. */
export const isEmptyHtml = (text: string): boolean => {
	const html = text.replace(/<!--[\s\S]*?-->/g, '');

	return /^\s*<(?:[a-z]|!--)/i.test(text)
		&& !solidTag.test(html)
		&& /^(?:&nbsp;|&#160;|[\s\u200B\uFEFF])*$/i.test(html.replace(anyTag, ''));
};
