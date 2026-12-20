import type { ExcelCell } from '../table/column';

import { getTextColor } from './cell-color';
import { escapeXml } from './xml-text';

/** Вид ячейки. Цвет уже в виде `RRGGBB`. */
export interface ExcelLook extends Pick<ExcelCell, 'format' | 'bold' | 'align' | 'wrap' | 'indent'> {
	color?: string | null | undefined;
	isLink?: boolean | undefined;
}

const linkColor = '0563C1';

/** Первые номера форматов заняты самим Excel. */
const firstFormatId = 164;

/** Список без повторов: одинаковые элементы получают один номер. */
const createList = (initial: readonly string[] = []) => {
	const ids = new Map(initial.map((item, index) => [item, index]));

	return {
		add: (item: string) => {
			const id = ids.get(item) ?? ids.size;

			ids.set(item, id);

			return id;
		},
		toXml: (tag: string) => ids.size ? `<${tag} count="${String(ids.size)}">${[...ids.keys()].join('')}</${tag}>` : ''
	};
};

const getFont = ({ bold, color, isLink }: ExcelLook) => {
	const textColor = color ? getTextColor(color) : isLink ? linkColor : null;

	return [
		'<font>',
		bold && '<b/>',
		isLink && '<u/>',
		'<sz val="11"/>',
		textColor && `<color rgb="FF${textColor}"/>`,
		'<name val="Calibri"/></font>'
	].filter(Boolean).join('');
};

const getAlignment = ({ align, wrap, indent }: ExcelLook) => [
	'<alignment',
	// отступ действует только вместе со стороной
	align ?? (indent && 'left') ? ` horizontal="${align ?? 'left'}"` : '',
	' vertical="top"',
	wrap ? ' wrapText="1"' : '',
	indent ? ` indent="${String(indent)}"` : '',
	'/>'
].join('');

/** Все виды ячеек файла. На листе стоят только их номера. */
export const createExcelStyles = () => {
	const formats = new Map<string, number>();
	const fonts = createList();
	// первые две заливки Excel ждёт именно такими
	const fills = createList([
		'<fill><patternFill patternType="none"/></fill>',
		'<fill><patternFill patternType="gray125"/></fill>'
	]);
	const looks = createList();
	const known = new Map<string, number>();

	const getFormatId = (format: string | undefined) => {
		if (!format) {
			return 0;
		}

		const id = formats.get(format) ?? firstFormatId + formats.size;

		formats.set(format, id);

		return id;
	};

	const createLook = (look: ExcelLook) => {
		const fill = look.color
			? `<fill><patternFill patternType="solid"><fgColor rgb="FF${look.color}"/><bgColor indexed="64"/></patternFill></fill>`
			: null;

		return looks.add([
			`<xf numFmtId="${String(getFormatId(look.format))}"`,
			` fontId="${String(fonts.add(getFont(look)))}"`,
			` fillId="${String(fill ? fills.add(fill) : 0)}"`,
			' borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1">',
			getAlignment(look),
			'</xf>'
		].join(''));
	};

	/** Номер вида. Вызывается для каждой ячейки, поэтому повтор находится по короткому ключу. */
	const getStyle = (look: ExcelLook) => {
		const { format = '', color = '', bold, align = '', wrap, indent = 0, isLink } = look;
		const key = `${format}|${color ?? ''}|${bold ? 'b' : ''}${wrap ? 'w' : ''}${isLink ? 'l' : ''}|${align}|${String(indent)}`;
		const id = known.get(key) ?? createLook(look);

		known.set(key, id);

		return id;
	};

	// номер 0 это обычная ячейка
	getStyle({});

	return {
		getStyle,
		toXml: () => [
			'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
			formats.size && `<numFmts count="${String(formats.size)}">`,
			...[...formats].map(([format, id]) => `<numFmt numFmtId="${String(id)}" formatCode="${escapeXml(format)}"/>`),
			formats.size && '</numFmts>',
			fonts.toXml('fonts'),
			fills.toXml('fills'),
			'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
			'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
			looks.toXml('cellXfs'),
			'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
			'</styleSheet>'
		].filter(Boolean).join('')
	};
};

export type ExcelStyles = ReturnType<typeof createExcelStyles>;
