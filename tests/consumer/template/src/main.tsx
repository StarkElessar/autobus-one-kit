import '@stark/autobus-one-kit/tokens.css';
import '@stark/autobus-one-kit/themes/classic.css';

import { Button } from '@stark/autobus-one-kit/button';
import { saveIcon } from '@stark/autobus-one-kit/icons';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

import styles from './own.module.scss';

const Form = lazy(() => import('./form'));

createRoot(document.getElementById('root')!).render(
	<>
		<Button icon={saveIcon} className={`${styles.camelName} ${styles.kebabName}`}>Сохранить</Button>
		<Suspense><Form/></Suspense>
	</>
);
