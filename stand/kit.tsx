import '#styles/tokens.css';
import '#styles/themes/classic.css';
import './stand.css';

import { createRoot } from 'react-dom/client';

import { cases } from './cases';

createRoot(document.body).render(cases.map(({ name, render }) => (
	<div key={name} className='case' data-case={name}>{render()}</div>
)));
