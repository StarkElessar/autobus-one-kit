import styles from './branch-loader.module.scss';

/** Кольцо загрузки ветки на месте стрелки. */
export function BranchLoader() {
	return <span data-tree-loader aria-hidden='true' className={styles.loader}/>;
}
