/** Предел Excel для одной ячейки. */
const maxLength = 32_767;

/** Управляющие знаки и половинки эмодзи: с ними XML не открывается. */
// eslint-disable-next-line no-control-regex -- ищем именно их
const forbidden = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|\p{Surrogate}/gu;

export const escapeXml = (text: string) => text
	.replaceAll('&', '&amp;')
	.replaceAll('"', '&quot;')
	.replaceAll('<', '&lt;')
	.replaceAll('>', '&gt;');

/** Убирает знаки, с которыми файл не откроется. */
export const removeForbidden = (text: string) => text.replace(forbidden, '');

/** Текст ячейки, готовый для XML. */
export const toCellText = (text: string) => escapeXml(
	// после обрезки: она могла разорвать эмодзи
	removeForbidden(text.replace(/\r\n?/g, '\n').slice(0, maxLength))
		// `_x0041_` Excel прочитал бы как букву A
		.replace(/_(?=x[\da-f]{4}_)/gi, '_x005F_')
);
