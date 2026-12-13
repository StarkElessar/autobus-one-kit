import '#styles/tokens.css';

import { beforeEach, expect, test } from 'vitest';
import { render } from 'vitest-browser-react';

import { saveIcon } from '#icons';
import { applyTheme } from '#storybook/themes';

import { Icon } from './index';

const svgIn = (container: Element) => {
	const svg = container.querySelector('svg');

	if (!svg) {
		throw new Error('Иконка не отрисована');
	}

	return svg;
};

beforeEach(() => {
	applyTheme('classic');
});

test('иконка 16px, цвет текста, скрыта от скринридера', async () => {
	const { container } = await render(<span style={{ color: 'rgb(1, 2, 3)' }}><Icon icon={saveIcon}/></span>);
	const svg = svgIn(container);
	const { width, height } = svg.getBoundingClientRect();

	expect([width, height, getComputedStyle(svg).fill]).toEqual([16, 16, 'rgb(1, 2, 3)']);
	expect(svg.getAttribute('aria-hidden')).toBe('true');
});

test('рисует контур и viewBox из данных', async () => {
	const { container } = await render(<Icon icon={{ viewBox: '0 0 24 24', path: 'M1 1h5z' }}/>);
	const svg = svgIn(container);

	expect([svg.getAttribute('viewBox'), svg.querySelector('path')?.getAttribute('d')]).toEqual(['0 0 24 24', 'M1 1h5z']);
});

test('в тесной строке не сжимается', async () => {
	const { container } = await render(
		<div style={{ display: 'flex', width: 20 }}><Icon icon={saveIcon}/><span style={{ flex: '0 0 20px' }}/></div>
	);

	expect(svgIn(container).getBoundingClientRect().width).toBe(16);
});

test('размер меняет токен, className и остальные атрибуты доходят до svg', async () => {
	const { container } = await render(
		<div style={{ '--autobus-icon-size': '24px' } as React.CSSProperties}>
			<Icon icon={saveIcon} className='mine' data-test='a'/>
		</div>
	);
	const svg = svgIn(container);

	expect([svg.getBoundingClientRect().width, svg.classList.contains('mine'), svg.dataset['test']]).toEqual([24, true, 'a']);
	expect(svg.classList.length).toBe(2);
});
