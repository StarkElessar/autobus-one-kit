/** Убирает комментарии: в буфере это пометки программы, из которой скопировали. */
export const dropComments = (fragment: DocumentFragment): void => {
	const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_COMMENT);
	const comments: Comment[] = [];

	while (walker.nextNode()) {
		comments.push(walker.currentNode as Comment);
	}

	for (const comment of comments) {
		comment.remove();
	}
};
