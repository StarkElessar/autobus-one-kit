import { indexOf } from './index-of';

/** Место в DOM номерами узлов от root: переживает замену содержимого копией. */
export type DomPath = readonly number[];

export const toPath = (root: Node, container: Node, offset: number): DomPath => {
	const path = [offset];

	for (let node = container; node !== root && node.parentNode; node = node.parentNode) {
		path.unshift(indexOf(node as ChildNode));
	}

	return path;
};

export const fromPath = (root: Node, path: DomPath): [container: Node, offset: number] => {
	let node = root;

	for (const index of path.slice(0, -1)) {
		node = node.childNodes[index] ?? node;
	}

	const length = node instanceof Text ? node.length : node.childNodes.length;

	return [node, Math.min(path[path.length - 1] ?? 0, length)];
};
