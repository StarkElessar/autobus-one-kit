import { strToU8, Zip, ZipDeflate } from 'fflate';

import type { ExcelFile } from './excel-file';
import { createExcelStyles } from './excel-styles';
import { writeSheet } from './write-sheet';
import { escapeXml, removeForbidden } from './xml-text';

const xmlStart = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const packageSchema = 'http://schemas.openxmlformats.org/package/2006';
const documentSchema = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const contentTypes = [
	`<Types xmlns="${packageSchema}/content-types">`,
	'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
	'<Default Extension="xml" ContentType="application/xml"/>',
	`<Override PartName="/xl/workbook.xml" ContentType="${contentType}.sheet.main+xml"/>`,
	`<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${contentType}.worksheet+xml"/>`,
	`<Override PartName="/xl/styles.xml" ContentType="${contentType}.styles+xml"/>`,
	'</Types>'
].join('');

/** Связи части файла с другими частями или адресами. Номера идут с `rId1`. */
const getRelations = (type: string, targets: readonly string[], mode = '') => targets.map((target, index) =>
	`<Relationship Id="rId${String(index + 1)}" Type="${documentSchema}/${type}" Target="${escapeXml(target)}"${mode}/>`).join('');

const wrapRelations = (relations: string) => `<Relationships xmlns="${packageSchema}/relationships">${relations}</Relationships>`;

/** Название, которое примет Excel: до 31 знака, без служебных и без апострофов по краям. */
const getSheetName = (name: string) =>
	removeForbidden(name.replace(/[*/:?[\\\]]/g, '').slice(0, 31)).replace(/^'+|'+$/g, '').trim() || 'Sheet1';

const getWorkbook = (sheetName: string, filterArea: readonly string[] | null) => {
	const area = filterArea?.map((ref) => ref.replace(/([A-Z]+)(\d+)/, '$$$1$$$2')).join(':');

	return [
		`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${documentSchema}">`,
		`<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>`,
		// без этого имени фильтр работает не во всех программах
		area && '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">',
		area && `${escapeXml(`'${sheetName.replaceAll('\'', '\'\'')}'!${area}`)}</definedName></definedNames>`,
		'</workbook>'
	].filter(Boolean).join('');
};

/** Файл `.xlsx` из модели. Пишется по кускам, страница в это время отвечает. */
export const writeExcelFile = async (file: ExcelFile): Promise<Blob> => {
	const chunks: BlobPart[] = [];
	const zip = new Zip((error, chunk) => {
		if (error) {
			throw error;
		}

		chunks.push(chunk);
	});

	const addPart = (path: string) => {
		const part = new ZipDeflate(path, { level: 4 });

		zip.add(part);

		return (xml: string, isLast = true) => {
			part.push(strToU8(xml), isLast);
		};
	};

	const styles = createExcelStyles();
	const writeSheetPart = addPart('xl/worksheets/sheet1.xml');

	writeSheetPart(xmlStart, false);

	const { filterArea, links } = await writeSheet(file, styles, writeSheetPart);
	const parts = {
		'[Content_Types].xml': contentTypes,
		'_rels/.rels': wrapRelations(getRelations('officeDocument', ['xl/workbook.xml'])),
		'xl/workbook.xml': getWorkbook(getSheetName(file.sheetName), filterArea),
		'xl/_rels/workbook.xml.rels': wrapRelations([
			getRelations('worksheet', ['worksheets/sheet1.xml']),
			`<Relationship Id="rId2" Type="${documentSchema}/styles" Target="styles.xml"/>`
		].join('')),
		'xl/styles.xml': styles.toXml(),
		...links.length && {
			'xl/worksheets/_rels/sheet1.xml.rels': wrapRelations(getRelations('hyperlink', links, ' TargetMode="External"'))
		}
	};

	for (const [path, xml] of Object.entries(parts)) {
		addPart(path)(xmlStart + xml);
	}

	zip.end();

	return new Blob(chunks, { type: `${contentType}.sheet` });
};
