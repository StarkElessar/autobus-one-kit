import { type DomPath, fromPath, toPath } from './range-path';

export type EditorChange = 'type' | 'delete' | 'command';

export interface EditorHistory {
	/** Запоминает состояние. Зовут до правки. */
	record: (kind: EditorChange, range: Range | null) => void;
	/** Возвращает прошлое состояние и то, что в нём было выделено. `null`: отменять нечего. */
	undo: (range: Range | null) => Range | null;
	redo: (range: Range | null) => Range | null;
	/** Следующая буква начнёт новый шаг. */
	breakGroup: () => void;
	clear: () => void;
}

interface Snapshot {
	content: DocumentFragment;
	start: DomPath;
	end: DomPath;
}

const maxSteps = 100;
const groupPause = 1000;

/** Отмена и повтор. Снимок это копия узлов: строка потеряла бы границы текстовых узлов, а с ними и курсор. */
export const createHistory = (root: HTMLElement): EditorHistory => {
	let past: Snapshot[] = [];
	let future: Snapshot[] = [];
	let group: EditorChange | null = null;
	let changedAt = 0;

	const take = (range: Range | null): Snapshot => {
		const content = document.createDocumentFragment();
		content.append(...[...root.childNodes].map((node) => node.cloneNode(true)));
		const isInside = range !== null && root.contains(range.commonAncestorContainer);

		return {
			content,
			start: isInside ? toPath(root, range.startContainer, range.startOffset) : [0],
			end: isInside ? toPath(root, range.endContainer, range.endOffset) : [0]
		};
	};

	const isCurrent = ({ content }: Snapshot): boolean => (
		content.childNodes.length === root.childNodes.length
		&& [...content.childNodes].every((node, index) => node.isEqualNode(root.childNodes[index] ?? null))
	);

	const move = (from: Snapshot[], to: Snapshot[], range: Range | null): Range | null => {
		group = null;

		let target = from.pop();

		// правка, которая ничего не изменила, шагом не считается
		while (target && isCurrent(target)) {
			target = from.pop();
		}

		if (!target) {
			return null;
		}

		to.push(take(range));
		root.replaceChildren(target.content);

		const restored = document.createRange();
		restored.setStart(...fromPath(root, target.start));
		restored.setEnd(...fromPath(root, target.end));

		return restored;
	};

	return {
		record: (kind, range) => {
			const now = Date.now();
			const isSameGroup = kind !== 'command' && kind === group && now - changedAt < groupPause;

			future = [];
			group = kind;
			changedAt = now;

			if (isSameGroup) {
				return;
			}

			past.push(take(range));

			if (past.length > maxSteps) {
				past.shift();
			}
		},
		undo: (range) => move(past, future, range),
		redo: (range) => move(future, past, range),
		breakGroup: () => {
			group = null;
		},
		clear: () => {
			past = [];
			future = [];
			group = null;
		}
	};
};
