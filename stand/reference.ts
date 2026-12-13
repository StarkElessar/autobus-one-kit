import '@progress/kendo-theme-bootstrap/dist/bootstrap-urban.css';
import './reference-overrides.css';
import './stand.css';

import { cases } from './cases';

document.body.innerHTML = cases
	.map(({ name, referenceHtml }) => `<div class="case" data-case="${name}">${referenceHtml}</div>`)
	.join('');

window.standCases = cases.map(({ name, target, states, accepted }) => ({ name, target, states, accepted }));
