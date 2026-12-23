import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { TreeKey } from './tree-types';

export interface LoadChildrenRow<T> {
	node: T;
	expanded: boolean;
	isMissing: boolean;
}

export interface LoadChildrenOptions<T> {
	/** Строка узла. Скрыта свёрнутым родителем или узла нет: `undefined`. */
	getRow: (key: TreeKey) => LoadChildrenRow<T> | undefined;
	/** Перечитывается всё дерево: что было раньше, уже не важно. */
	loading: boolean;
	onLoadChildren?: ((node: T) => Promise<unknown>) | undefined;
	/** Сворачивает узел после отказа. Уже свёрнутый узел пропускает. */
	onCollapse?: ((key: TreeKey) => void) | undefined;
}

export interface LoadChildrenResult {
	loadingKeys: ReadonlySet<TreeKey>;
	needChildren: (key: TreeKey) => void;
}

/** Просит детей у раскрытых незагруженных строк и помнит узлы, на которые пришёл пустой ответ, пока их строки раскрыты. */
export function useLoadChildren<T>({
	getRow,
	loading,
	onLoadChildren,
	onCollapse
}: LoadChildrenOptions<T>): LoadChildrenResult {
	const [loadingKeys, setLoadingKeys] = useState<ReadonlySet<TreeKey>>(() => new Set());
	const loadingRef = useRef(new Set<TreeKey>());
	const settledRef = useRef(new Set<TreeKey>());
	/** Сколько раз перечитали дерево. */
	const reloadCountRef = useRef(0);
	const mountedRef = useRef(true);
	const latestRef = useRef({ getRow, onLoadChildren, onCollapse });

	useLayoutEffect(() => {
		latestRef.current = { getRow, onLoadChildren, onCollapse };
	});

	useLayoutEffect(
		() => {
			if (loading) {
				reloadCountRef.current += 1;
				settledRef.current.clear();
			}
		},
		[loading]
	);

	useLayoutEffect(
		() => {
			mountedRef.current = true;

			return () => {
				mountedRef.current = false;
			};
		},
		[]
	);

	useEffect(() => {
		for (const key of settledRef.current) {
			const row = latestRef.current.getRow(key);

			if (!row?.expanded || !row.isMissing) {
				settledRef.current.delete(key);
			}
		}
	});

	return {
		loadingKeys,
		needChildren: useCallback(
			(key: TreeKey) => {
				const latest = latestRef.current;
				const row = latest.getRow(key);
				const load = latest.onLoadChildren;

				if (!mountedRef.current || !load || !row?.isMissing || !row.expanded) {
					return;
				}

				if (loadingRef.current.has(key) || settledRef.current.has(key)) {
					return;
				}

				const reloadCount = reloadCountRef.current;

				loadingRef.current.add(key);
				setLoadingKeys(new Set(loadingRef.current));

				const finish = (isLoaded: boolean) => {
					if (!mountedRef.current) {
						return;
					}

					const isStale = reloadCount !== reloadCountRef.current;
					const apply = () => {
						loadingRef.current.delete(key);
						setLoadingKeys(new Set(loadingRef.current));

						if (isStale) {
							// спрашивали про прежние данные. Если дети ещё нужны, строка попросит снова
							return;
						}

						const { getRow: getCurrentRow, onCollapse: collapse } = latestRef.current;
						const current = getCurrentRow(key);

						if (current?.isMissing) {
							settledRef.current.add(key);
						}

						// строки может не быть на виду: свёрнут родитель или её спрятал поиск
						if (!isLoaded && (current?.isMissing ?? true)) {
							collapse?.(key);
						}
					};

					if (isLoaded || isStale) {
						apply();

						return;
					}

					// сразу на экран: следующий отказ сворачивает свою ветку поверх уже свёрнутой этой
					flushSync(apply);
				};

				// async: ошибка, брошенная сразу, становится таким же отказом
				const request = async () => load(row.node);

				request().then(
					() => {
						finish(true);
					},
					() => {
						finish(false);
					}
				);
			},
			[]
		)
	};
}
