import { sanitizeHtml } from '#internal/html/sanitize-html';

const inheritedStyles = ['font-family', 'font-size', 'line-height', 'color'] as const;

/** Печатает один текст: он ложится в невидимый документ со стилями страницы, сама страница на бумагу не попадает. */
export const printHtml = (root: HTMLElement, html: string): void => {
	const page = document.implementation.createHTMLDocument();
	const base = page.createElement('base');
	const text = page.createElement('div');
	const view = getComputedStyle(root);

	base.href = document.baseURI;
	page.head.append(base);

	for (const { name, value } of [...document.documentElement.attributes]) {
		page.documentElement.setAttribute(name, value);
	}

	for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
		page.head.append(page.importNode(sheet, true));
	}

	text.className = root.className;

	for (const property of inheritedStyles) {
		text.style.setProperty(property, view.getPropertyValue(property));
	}

	// поле прокручивается, а на бумаге текст виден целиком
	text.style.cssText += 'block-size: auto; min-block-size: 0; padding: 0; overflow: visible; contain: none; resize: none;';
	text.append(sanitizeHtml(html, page));
	page.body.style.cssText = 'margin: 0; background: none;';
	page.body.append(text);

	// прошлая печать могла не сообщить, что закончилась
	document.querySelector('iframe[data-editor-print]')?.remove();

	const frame = document.createElement('iframe');
	frame.dataset['editorPrint'] = '';
	frame.ariaHidden = 'true';
	frame.tabIndex = -1;
	// скриптов внутри нет и быть не должно
	frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
	frame.style.cssText = 'position: fixed; inline-size: 0; block-size: 0; border: 0; visibility: hidden;';
	frame.srcdoc = `<!doctype html>${page.documentElement.outerHTML}`;
	frame.addEventListener(
		'load',
		() => {
			const { contentWindow: printed } = frame;

			printed?.addEventListener(
				'afterprint',
				() => {
					frame.remove();
				}
			);
			printed?.print();
		}
	);
	document.body.append(frame);
};
