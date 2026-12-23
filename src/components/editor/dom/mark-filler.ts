import { isBlank } from './is-blank';

/** Перенос в пустом блоке становится служебным: когда в строке появится текст, он пропадёт. */
export const markFiller = (block: HTMLElement): void => {
	if (isBlank(block)) {
		block.querySelector('br')?.setAttribute('data-editor-filler', '');
	}
};
