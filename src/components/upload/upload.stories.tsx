import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentType, useState } from 'react';
import { waitFor } from 'storybook/test';

import { Upload, type UploadHandler, type UploadProps } from './index';

const delayedUpload = (duration: number, shouldFail: () => boolean = () => false): UploadHandler => (
	(file, { signal, onProgress }) => new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason as Error);
			return;
		}

		const startedAt = performance.now();
		let timer = 0;

		const abort = () => {
			window.clearTimeout(timer);
			reject(signal.reason as Error);
		};

		const tick = () => {
			const progress = Math.min(100, Math.round((performance.now() - startedAt) / duration * 100));

			onProgress(progress);

			if (progress >= 100) {
				signal.removeEventListener('abort', abort);

				if (shouldFail()) {
					reject(new Error('Не удалось загрузить файл'));
				}
				else {
					resolve({ name: file.name });
				}

				return;
			}

			timer = window.setTimeout(tick, 50);
		};

		signal.addEventListener('abort', abort, { once: true });
		timer = window.setTimeout(tick, 50);
	})
);

const baseUpload = delayedUpload(1500);
const hiddenListUpload = delayedUpload(900);
const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const squareImage = (color: string) => (
	`data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${color}"/></svg>`
	)}`
);

const defaultImages = [
	{ name: 'схема.svg', size: 2048, url: squareImage('#3f7ea3') },
	{ name: 'обложка.png', size: 4096, url: squareImage('#6fbddd') }
];

function MultipleUpload() {
	const [upload] = useState(() => {
		let completed = 0;

		return delayedUpload(1400, () => {
			completed += 1;
			return completed % 3 === 0;
		});
	});

	return (
		<Upload
			multiple
			accept={['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'pdf']}
			maxFileSize={2 * 1024 * 1024}
			upload={upload}
		/>
	);
}

function HiddenListUpload() {
	const [count, setCount] = useState(0);

	return (
		<div>
			<Upload
				showFileList={false}
				upload={hiddenListUpload}
				onSuccess={() => {
					setCount((value) => value + 1);
				}}
			/>
			<div style={{ marginTop: 8 }}>Загружено: {count}</div>
		</div>
	);
}

type StoryProps = UploadProps;

const meta = {
	component: Upload as ComponentType<StoryProps>,
	args: {
		upload: baseUpload
	},
	decorators: [
		(Story) => (
			<div style={{ width: 340, maxWidth: '100%', fontFamily: 'var(--autobus-font-family)', fontSize: 'var(--autobus-font-size)' }}>
				<Story/>
			</div>
		)
	]
} satisfies Meta<StoryProps>;

export default meta;

type Story = StoryObj<StoryProps>;

export const Base: Story = {
	args: {
		upload: baseUpload,
		accept: ['.xlsx']
	},
	play: async ({ userEvent }) => {
		const input = document.querySelector<HTMLInputElement>('[data-upload-input]');

		if (!input) {
			throw new Error('Поле выбора файлов не найдено');
		}

		await userEvent.upload(input, new File(['содержимое'], 'смета.xlsx', { type: xlsxType }));
		await waitFor(
			() => {
				const row = document.querySelector('[data-upload-file]');

				if (row?.getAttribute('data-status') !== 'uploaded') {
					throw new Error('Файл ещё не загружен');
				}
			},
			{ timeout: 5000 }
		);
	}
};

export const Multiple: Story = {
	render: () => <MultipleUpload/>
};

export const Thumbnails: Story = {
	args: {
		thumbnails: true,
		multiple: true,
		defaultFiles: defaultImages
	}
};

export const Disabled: Story = {
	args: {
		disabled: true,
		defaultFiles: [{ name: 'договор.pdf', size: 12640 }]
	}
};

export const HiddenList: Story = {
	render: () => <HiddenListUpload/>
};
