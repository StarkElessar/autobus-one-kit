import '#styles/tokens.css';

import { useState } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';

import { Field } from '#components/field';
import { KitProvider } from '#components/kit-provider';
import { applyTheme } from '#storybook/themes';

import { Upload } from '.';

interface TestUploadFile<R = unknown> {
	name: string;
	status: string;
	rawFile?: File | undefined;
	progress?: number | undefined;
	response?: R | undefined;
}

interface TestRequestOptions {
	signal: AbortSignal;
	onProgress: (percent: number) => void;
}

type TestUploadHandler<R = unknown> = (file: File, options: TestRequestOptions) => Promise<R>;

const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const errorColor = 'rgb(220, 53, 69)';

const deferred = <T = unknown>() => {
	let settle: (value: T) => void = () => undefined;
	let fail: (reason?: unknown) => void = () => undefined;
	const promise = new Promise<T>((resolve, reject) => {
		settle = resolve;
		fail = reject;
	});

	return {
		promise,
		resolve: (value: T) => {
			settle(value);
		},
		reject: (reason?: unknown) => {
			fail(reason);
		}
	};
};

const frames = async (count = 3) => {
	for (let index = 0; index < count; index++) {
		await new Promise(requestAnimationFrame);
	}
};

const reportFile = () => new File(['содержимое'], 'отчёт.xlsx', {
	type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
});

const sizedFile = (name: string, size: number, type = 'application/octet-stream') =>
	new File([new Uint8Array(size)], name, { type });

const makePngFile = (name = 'фото.png') => {
	const bytes = Uint8Array.from(atob(pngBase64), (char) => char.charCodeAt(0));

	return new File([bytes], name, { type: 'image/png' });
};

const root = (container: ParentNode = document) => {
	const element = container.querySelector<HTMLElement>('[data-upload]');

	if (!element) {
		throw new Error('Корень загрузчика не найден');
	}

	return element;
};

const uploadInput = () => {
	const element = document.querySelector<HTMLInputElement>('[data-upload-input]');

	if (!element) {
		throw new Error('Поле выбора файлов не найдено');
	}

	return element;
};

const selectButton = () => {
	const button = document.querySelector<HTMLButtonElement>('[data-upload-select]');

	if (!button) {
		throw new Error('Кнопка выбора не найдена');
	}

	return button;
};

const hint = () => document.querySelector<HTMLElement>('[data-upload-hint]');

const statusElement = () => document.querySelector<HTMLElement>('[data-upload-status]');

const statusText = () => statusElement()?.textContent.trim() ?? '';

const rows = () => [...document.querySelectorAll<HTMLElement>('[data-upload-file]')];

const nameElement = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-upload-file-name]');

const rowByName = (name: string) => {
	const row = rows().find((element) => nameElement(element)?.textContent.trim() === name);

	if (!row) {
		throw new Error(`Строка файла ${name} не найдена`);
	}

	return row;
};

const rowNames = () => rows().map((row) => nameElement(row)?.textContent.trim() ?? '');

const messageOf = (row: HTMLElement) => (
	row.querySelector<HTMLElement>('[data-upload-file-message]')?.textContent.trim() ?? ''
);

const sizeOf = (row: HTMLElement) => {
	const element = row.querySelector<HTMLElement>('[data-upload-file-size]');

	if (!element) {
		throw new Error('Размер файла не найден');
	}

	return element.textContent.trim();
};

const actionButton = (row: HTMLElement, action: string) => {
	const button = row.querySelector<HTMLButtonElement>(`[data-upload-action="${action}"]`);

	if (!button) {
		throw new Error(`Кнопка ${action} не найдена`);
	}

	return button;
};

const selectFiles = async (files: File | File[]) => {
	await userEvent.upload(uploadInput(), files);
	await frames();
};

const makeTransfer = (files: File[]) => {
	const dataTransfer = new DataTransfer();

	files.forEach((file) => {
		dataTransfer.items.add(file);
	});

	return dataTransfer;
};

const fireDrag = (
	type: string,
	dataTransfer: DataTransfer,
	target: Element = root(),
	init: DragEventInit = {}
) => {
	target.dispatchEvent(new DragEvent(type, {
		bubbles: true,
		cancelable: true,
		dataTransfer,
		...init
	}));
};

const chooseThroughInput = async (files: File[]) => {
	const input = uploadInput();
	const transfer = makeTransfer(files);

	input.files = transfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
	await frames();
};

const dropFiles = async (files: File[]) => {
	fireDrag('drop', makeTransfer(files));
	await frames();
};

beforeEach(() => {
	applyTheme('classic');
	vi.clearAllMocks();
});

test('UP-1: кнопка выбора с текстом по умолчанию и подсказка перетаскивания', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(<Upload upload={upload}/>);

	expect(selectButton().textContent.trim()).toBe('Выбрать...');
	expect(hint()?.textContent.trim()).toBe('перетащите сюда файлы для загрузки');
});

test('UP-1: selectText заменяет текст кнопки выбора', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(<Upload upload={upload} selectText='Загрузить'/>);

	expect(selectButton().textContent.trim()).toBe('Загрузить');
	expect(hint()?.textContent.trim()).toBe('перетащите сюда файлы для загрузки');
});

test('UP-1: клик, Enter и пробел на кнопке вызывают click у поля выбора', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(<Upload upload={upload}/>);
	const click = vi.spyOn(uploadInput(), 'click').mockImplementation(() => undefined);
	const button = selectButton();

	await userEvent.click(button);
	expect(click).toHaveBeenCalledTimes(1);

	button.focus();
	await userEvent.keyboard('{Enter}');
	expect(click).toHaveBeenCalledTimes(2);

	await userEvent.keyboard(' ');
	expect(click).toHaveBeenCalledTimes(3);
});

test('UP-1: accept передаётся в поле выбора через запятую с точкой', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(<Upload upload={upload} accept={['.xlsx', 'csv']}/>);

	expect(uploadInput().getAttribute('accept')).toBe('.xlsx,.csv');
});

test('UP-2: без multiple второй выбор заменяет прежний загруженный файл и зовёт remove', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const removeRequest = deferred();
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => removeRequest.promise);
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} remove={remove}/>);

	await selectFiles([first]);
	expect(rowByName('первый.txt').dataset.status).toBe('uploaded');

	await selectFiles([second]);
	expect(rowNames()).toEqual(['второй.txt']);
	expect(remove).toHaveBeenCalledOnce();
	expect(remove.mock.calls[0]?.[0]).toMatchObject({
		name: 'первый.txt',
		rawFile: first,
		status: 'uploaded'
	});

	removeRequest.resolve(undefined);
	await frames();
	expect(rowNames()).toEqual(['второй.txt']);
});

test('UP-2: без multiple незаконченная загрузка прежнего файла прерывается без событий', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let signal: AbortSignal | undefined;
	let index = 0;
	const upload = vi.fn<TestUploadHandler>((_file, options) => {
		if (index === 0) {
			signal = options.signal;
		}
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const onSuccess = vi.fn();
	const onError = vi.fn();
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} onSuccess={onSuccess} onError={onError}/>);
	await selectFiles([first]);
	expect(signal?.aborted).toBe(false);

	await selectFiles([second]);
	expect(signal?.aborted).toBe(true);
	expect(rowNames()).toEqual(['второй.txt']);

	firstRequest.reject(new Error('сбой'));
	await frames();
	expect(onSuccess).not.toHaveBeenCalled();
	expect(onError).not.toHaveBeenCalled();
	expect(rowNames()).toEqual(['второй.txt']);

	secondRequest.resolve('ok');
	await frames();
});

test('UP-2: с multiple файлы добавляются в конец списка в порядке выбора', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple/>);

	expect(uploadInput().hasAttribute('multiple')).toBe(true);

	await selectFiles([first, second]);

	expect(rowNames()).toEqual(['первый.txt', 'второй.txt']);
});

test('UP-2: атрибут multiple у поля выбора только при multiple', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());
	const screen = await render(<Upload upload={upload}/>);

	expect(uploadInput().hasAttribute('multiple')).toBe(false);

	await screen.rerender(<Upload upload={upload} multiple/>);

	expect(uploadInput().hasAttribute('multiple')).toBe(true);
});

test('UP-3: брошенный файл появляется в списке и уходит в upload', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = reportFile();

	await render(<Upload upload={upload}/>);
	await dropFiles([file]);

	expect(rowNames()).toEqual(['отчёт.xlsx']);
	expect(upload).toHaveBeenCalledOnce();
	expect(upload.mock.calls[0]?.[0]).toBe(file);
});

test('UP-3: dragenter включает data-dragover, dragleave и drop снимают', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = reportFile();

	await render(<Upload upload={upload}/>);
	const dataTransfer = makeTransfer([file]);

	fireDrag('dragenter', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(true);

	fireDrag('dragleave', dataTransfer, root(), { relatedTarget: document.body });
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);

	fireDrag('dragover', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(true);

	fireDrag('drop', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);
});

test('UP-3: без multiple из двух брошенных файлов берётся первый', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload}/>);
	await dropFiles([first, second]);

	expect(rowNames()).toEqual(['первый.txt']);
	expect(upload).toHaveBeenCalledOnce();
	expect(upload.mock.calls[0]?.[0]).toBe(first);
});

test('UP-3: dropZone false убирает подсказку и не принимает брошенные файлы', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} dropZone={false}/>);
	await dropFiles([reportFile()]);

	expect(hint()).toBeNull();
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();
});

test('UP-3: disabled не принимает брошенные файлы', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} disabled/>);
	await dropFiles([reportFile()]);

	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();
});

test('UP-3: при disabled и dropZone false перетаскивание не подсвечивает загрузчик', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const dataTransfer = makeTransfer([reportFile()]);
	const { rerender } = await render(<Upload upload={upload} disabled/>);

	fireDrag('dragenter', dataTransfer);
	fireDrag('dragover', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);

	await rerender(<Upload upload={upload} dropZone={false}/>);
	fireDrag('dragenter', dataTransfer);
	fireDrag('dragover', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);
});

test('UP-4: accept проверяет расширение без учёта регистра и не зовёт onError', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onError = vi.fn();
	const valid = new File(['1'], 'а.XLSX', { type: 'application/vnd.ms-excel' });
	const wrongType = new File(['2'], 'а.pdf', { type: 'application/pdf' });
	const withoutExtension = new File(['3'], 'безрасширения', { type: 'application/octet-stream' });

	await render(<Upload upload={upload} accept={['xlsx']} onError={onError}/>);

	await selectFiles([valid]);
	expect(rowByName('а.XLSX').dataset.status).toBe('uploaded');
	expect(upload).toHaveBeenCalledOnce();

	await selectFiles([wrongType]);
	expect(rowByName('а.pdf').dataset.status).toBe('invalid');
	expect(messageOf(rowByName('а.pdf'))).toBe('Недопустимый тип файла');
	expect(upload).toHaveBeenCalledOnce();
	expect(onError).not.toHaveBeenCalled();

	await selectFiles([withoutExtension]);
	expect(rowByName('безрасширения').dataset.status).toBe('invalid');
	expect(messageOf(rowByName('безрасширения'))).toBe('Недопустимый тип файла');
	expect(upload).toHaveBeenCalledOnce();
	expect(onError).not.toHaveBeenCalled();
});

test('UP-4: maxFileSize отклоняет слишком большой файл без загрузки и onError', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onError = vi.fn();
	const file = sizedFile('большой.bin', 2000);

	await render(<Upload upload={upload} maxFileSize={1024} onError={onError}/>);
	await selectFiles([file]);

	expect(rowByName('большой.bin').dataset.status).toBe('invalid');
	expect(messageOf(rowByName('большой.bin'))).toBe('Файл слишком большой');
	expect(upload).not.toHaveBeenCalled();
	expect(onError).not.toHaveBeenCalled();
});

test('UP-4: файл ровно в maxFileSize проходит, accept в верхнем регистре сравнивается без учёта регистра', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} multiple accept={['.XLSX']} maxFileSize={1024}/>);
	await selectFiles([sizedFile('ровно.xlsx', 1024)]);

	expect(upload).toHaveBeenCalledTimes(1);
	expect(rowByName('ровно.xlsx').dataset.status).not.toBe('invalid');
});

test('UP-4: без accept и maxFileSize любой файл уходит в загрузку', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = new File(['1'], 'безрасширения', { type: 'application/octet-stream' });

	await render(<Upload upload={upload}/>);
	await selectFiles([file]);

	expect(upload).toHaveBeenCalledOnce();
	expect(rowByName('безрасширения').dataset.status).toBe('uploaded');
});

test('UP-5: onSelect получает выбранные файлы массивом', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onSelect = vi.fn();
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple onSelect={onSelect}/>);
	await selectFiles([first, second]);

	expect(onSelect).toHaveBeenCalledOnce();
	expect(onSelect).toHaveBeenCalledWith([first, second]);
});

test('UP-5: onSelect false оставляет список пустым и не запускает загрузку', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onSelect = vi.fn(() => false);
	const file = reportFile();

	await render(<Upload upload={upload} onSelect={onSelect}/>);
	await selectFiles([file]);

	expect(onSelect).toHaveBeenCalledWith([file]);
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();
});

test('UP-5: onSelect без false пропускает файл в загрузку', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onSelect = vi.fn(() => undefined);
	const file = reportFile();

	await render(<Upload upload={upload} onSelect={onSelect}/>);
	await selectFiles([file]);

	expect(onSelect).toHaveBeenCalledWith([file]);
	expect(upload).toHaveBeenCalledOnce();
	expect(rowByName('отчёт.xlsx').dataset.status).toBe('uploaded');
});

test('UP-5: после выбора значение поля сбрасывается и тот же файл выбирается снова', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = reportFile();

	await render(<Upload upload={upload}/>);
	await selectFiles([file]);

	expect(uploadInput().value).toBe('');

	await selectFiles([file]);

	expect(upload).toHaveBeenCalledTimes(2);
});

test('UP-6: во время загрузки прогресс и статус uploading, затем uploaded и onSuccess', async () => {
	const request = deferred<{ id: number }>();
	let reportProgress: TestRequestOptions['onProgress'] | undefined;
	const upload = vi.fn<TestUploadHandler<{ id: number }>>((_file, options) => {
		reportProgress = options.onProgress;

		return request.promise;
	});
	const onSuccess = vi.fn<(file: TestUploadFile<{ id: number }>, response: { id: number }) => void>();
	const file = reportFile();

	await render(<Upload<{ id: number }> upload={upload} onSuccess={onSuccess}/>);
	await selectFiles([file]);

	const row = rowByName('отчёт.xlsx');
	const bar = row.querySelector<HTMLElement>('[role="progressbar"]');

	expect(row.dataset.status).toBe('uploading');
	expect(messageOf(row)).toBe('загружается');
	expect(bar?.getAttribute('aria-valuenow')).toBe('0');
	expect(bar?.getAttribute('aria-valuemin')).toBe('0');
	expect(bar?.getAttribute('aria-valuemax')).toBe('100');

	reportProgress?.(40);
	await frames();
	expect(rowByName('отчёт.xlsx').querySelector<HTMLElement>('[role="progressbar"]')?.getAttribute('aria-valuenow'))
		.toBe('40');

	request.resolve({ id: 7 });
	await frames();

	const uploaded = rowByName('отчёт.xlsx');

	expect(uploaded.dataset.status).toBe('uploaded');
	expect(messageOf(uploaded)).toBe('загружено');
	expect(onSuccess).toHaveBeenCalledOnce();
	expect(onSuccess.mock.calls[0]?.[0]).toMatchObject({
		name: 'отчёт.xlsx',
		rawFile: file,
		status: 'uploaded',
		progress: 100,
		response: { id: 7 }
	});
	expect(onSuccess.mock.calls[0]?.[1]).toEqual({ id: 7 });
});

test('UP-6: отказ загрузки переводит строку в failed с кнопкой retry и onError', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);
	const onError = vi.fn();
	const error = new Error('сервер недоступен');
	const file = reportFile();

	await render(<Upload upload={upload} onError={onError}/>);
	await selectFiles([file]);
	request.reject(error);
	await frames();

	const row = rowByName('отчёт.xlsx');

	expect(row.dataset.status).toBe('failed');
	expect(messageOf(row)).toBe('загрузка прервана');
	expect(actionButton(row, 'retry')).toBeInstanceOf(HTMLButtonElement);
	expect(onError).toHaveBeenCalledOnce();
	expect(onError.mock.calls[0]?.[0]).toMatchObject({
		name: 'отчёт.xlsx',
		rawFile: file,
		status: 'failed'
	});
	expect(onError.mock.calls[0]?.[1]).toBe(error);
});

test('UP-6: после отказа можно выбрать новый файл и он загружается', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const onSuccess = vi.fn();
	const onError = vi.fn();
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} onSuccess={onSuccess} onError={onError}/>);
	await selectFiles([first]);
	firstRequest.reject(new Error('сбой'));
	await frames();
	expect(rowByName('первый.txt').dataset.status).toBe('failed');

	await selectFiles([second]);

	expect(upload).toHaveBeenCalledTimes(2);
	expect(rowNames()).toEqual(['второй.txt']);
	expect(rowByName('второй.txt').dataset.status).toBe('uploading');

	secondRequest.resolve('ok');
	await frames();

	expect(rowByName('второй.txt').dataset.status).toBe('uploaded');
	expect(onSuccess).toHaveBeenCalledOnce();
	expect(onSuccess.mock.calls[0]?.[0]).toMatchObject({ name: 'второй.txt', status: 'uploaded' });
});

test('UP-6: с multiple два файла загружаются одновременно', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple/>);
	await selectFiles([first, second]);

	expect(upload).toHaveBeenCalledTimes(2);
	// playwright пересоздаёт File при выборе, поэтому сверяем имена
	expect(upload.mock.calls.map(([file]) => file.name)).toEqual([first.name, second.name]);
	expect(rowByName('первый.txt').dataset.status).toBe('uploading');
	expect(rowByName('второй.txt').dataset.status).toBe('uploading');

	firstRequest.resolve('ok');
	secondRequest.resolve('ok');
	await frames();

	expect(rowByName('первый.txt').dataset.status).toBe('uploaded');
	expect(rowByName('второй.txt').dataset.status).toBe('uploaded');
});

test('UP-6: onSuccess берётся последний между стартом и завершением', async () => {
	const first = deferred<number>();
	const second = deferred<number>();
	const requests = [first, second];
	let index = 0;
	const upload = vi.fn<TestUploadHandler<number>>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const firstFile = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const secondFile = new File(['2'], 'второй.txt', { type: 'text/plain' });

	function Page() {
		const [ids, setIds] = useState<number[]>([]);

		return (
			<>
				<Upload<number>
					multiple
					upload={upload}
					onSuccess={(_file, response) => {
						setIds([...ids, response]);
					}}
				/>
				<div data-testid='ids'>{ids.join(',')}</div>
			</>
		);
	}

	await render(<Page/>);
	await selectFiles([firstFile, secondFile]);

	first.resolve(1);
	await frames();
	second.resolve(2);
	await frames();

	expect(document.querySelector('[data-testid="ids"]')?.textContent).toBe('1,2');
});

test('UP-6: onError берётся последний между стартом и завершением', async () => {
	const first = deferred();
	const second = deferred();
	const requests = [first, second];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const firstFile = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const secondFile = new File(['2'], 'второй.txt', { type: 'text/plain' });

	function Page() {
		const [errors, setErrors] = useState<string[]>([]);

		return (
			<>
				<Upload
					multiple
					upload={upload}
					onError={(_file, error) => {
						setErrors([...errors, error instanceof Error ? error.message : 'сбой']);
					}}
				/>
				<div data-testid='errors'>{errors.join(',')}</div>
			</>
		);
	}

	await render(<Page/>);
	await selectFiles([firstFile, secondFile]);

	first.reject(new Error('раз'));
	await frames();
	second.reject(new Error('два'));
	await frames();

	expect(document.querySelector('[data-testid="errors"]')?.textContent).toBe('раз,два');
});

test('UP-7: отмена загрузки прерывает signal, убирает строку и не зовёт события после resolve', async () => {
	const request = deferred();
	let signal: AbortSignal | undefined;
	const upload = vi.fn<TestUploadHandler>((_file, options) => {
		signal = options.signal;

		return request.promise;
	});
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => Promise.resolve());
	const onSuccess = vi.fn();
	const onError = vi.fn();

	await render(<Upload upload={upload} remove={remove} onSuccess={onSuccess} onError={onError}/>);
	await selectFiles([reportFile()]);
	expect(signal?.aborted).toBe(false);

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'cancel'));
	await frames();

	expect(signal?.aborted).toBe(true);
	expect(rows()).toHaveLength(0);
	expect(remove).not.toHaveBeenCalled();

	request.resolve('ok');
	await frames();

	expect(onSuccess).not.toHaveBeenCalled();
	expect(onError).not.toHaveBeenCalled();
});

test('UP-7: отмена загрузки не зовёт onError после отклонения обещания', async () => {
	const request = deferred();
	let signal: AbortSignal | undefined;
	const upload = vi.fn<TestUploadHandler>((_file, options) => {
		signal = options.signal;

		return request.promise;
	});
	const onSuccess = vi.fn();
	const onError = vi.fn();

	await render(<Upload upload={upload} onSuccess={onSuccess} onError={onError}/>);
	await selectFiles([reportFile()]);
	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'cancel'));
	await frames();

	expect(signal?.aborted).toBe(true);

	request.reject(new Error('сбой после отмены'));
	await frames();

	expect(onSuccess).not.toHaveBeenCalled();
	expect(onError).not.toHaveBeenCalled();
	expect(rows()).toHaveLength(0);
});

test('UP-8: удаление ждёт remove и убирает строку после успеха', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const removeRequest = deferred();
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => removeRequest.promise);

	await render(<Upload upload={upload} remove={remove}/>);
	await selectFiles([reportFile()]);
	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();

	const removing = rowByName('отчёт.xlsx');

	expect(removing.dataset.status).toBe('removing');
	expect(actionButton(removing, 'remove').disabled).toBe(true);

	removeRequest.resolve(undefined);
	await frames();

	expect(rows()).toHaveLength(0);
});

test('UP-8: при отказе remove строка возвращается с текстом ошибки', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const removeRequest = deferred();
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => removeRequest.promise);

	await render(<Upload upload={upload} remove={remove}/>);
	await selectFiles([reportFile()]);
	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();
	removeRequest.reject(new Error('не удалось'));
	await frames();

	const restored = rowByName('отчёт.xlsx');

	expect(restored.dataset.status).toBe('uploaded');
	expect(messageOf(restored)).toBe('Не удалось удалить');
});

test('UP-8: без remove строка исчезает сразу', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);
	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();

	expect(rows()).toHaveLength(0);
});

test('UP-8: файл с ошибкой проверки удаляется без вызова remove', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => Promise.resolve());

	await render(<Upload upload={upload} accept={['xlsx']} remove={remove}/>);
	await selectFiles([new File(['1'], 'а.pdf', { type: 'application/pdf' })]);
	expect(rowByName('а.pdf').dataset.status).toBe('invalid');

	await userEvent.click(actionButton(rowByName('а.pdf'), 'remove'));
	await frames();

	expect(rows()).toHaveLength(0);
	expect(remove).not.toHaveBeenCalled();
});

test('UP-8: файл с ошибкой загрузки удаляется без вызова remove', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => Promise.resolve());

	await render(<Upload upload={upload} remove={remove}/>);
	await selectFiles([reportFile()]);
	request.reject(new Error('сбой'));
	await frames();
	expect(rowByName('отчёт.xlsx').dataset.status).toBe('failed');

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();

	expect(rows()).toHaveLength(0);
	expect(remove).not.toHaveBeenCalled();
});

test('UP-9: retry заново отправляет тот же файл и возвращает статус uploading', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const file = reportFile();

	await render(<Upload upload={upload}/>);
	await selectFiles([file]);
	firstRequest.reject(new Error('сбой'));
	await frames();

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'retry'));
	await frames();

	expect(upload).toHaveBeenCalledTimes(2);
	expect(upload.mock.calls[1]?.[0]).toBe(upload.mock.calls[0]?.[0]);
	expect(upload.mock.calls[1]?.[0].name).toBe(file.name);
	expect(rowByName('отчёт.xlsx').dataset.status).toBe('uploading');

	secondRequest.resolve('ok');
	await frames();

	expect(rowByName('отчёт.xlsx').dataset.status).toBe('uploaded');
});

test('UP-10: статуса нет до первой загрузки', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload}/>);

	expect(statusElement()).toBeNull();
});

test('UP-10: у файлов из defaultFiles статуса нет, пока не начата загрузка', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} defaultFiles={[{ name: 'договор.pdf', size: 2048 }]}/>);

	expect(rows()).toHaveLength(1);
	expect(statusElement()).toBeNull();
});

test('UP-10: во время загрузки статус Загружается, после успеха Готово без предупреждения', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);

	expect(statusText()).toBe('Загружается...');

	request.resolve('ok');
	await frames();

	expect(statusText()).toBe('Готово');
	expect(statusElement()?.hasAttribute('data-warning')).toBe(false);
});

test('UP-10: отказ одного из двух файлов даёт Готово с предупреждением и один onComplete', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const onComplete = vi.fn();
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple onComplete={onComplete}/>);
	await selectFiles([first, second]);

	expect(statusText()).toBe('Загружается...');
	expect(onComplete).not.toHaveBeenCalled();

	firstRequest.resolve('ok');
	await frames();

	expect(statusText()).toBe('Загружается...');
	expect(onComplete).not.toHaveBeenCalled();

	secondRequest.reject(new Error('сбой'));
	await frames();

	expect(statusText()).toBe('Готово');
	expect(statusElement()?.hasAttribute('data-warning')).toBe(true);
	expect(onComplete).toHaveBeenCalledOnce();
});

test('UP-10: onComplete вызывается с последним обработчиком страницы', async () => {
	const first = deferred<string>();
	const second = deferred<string>();
	const requests = [first, second];
	let index = 0;
	const upload = vi.fn<TestUploadHandler<string>>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const firstFile = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const secondFile = new File(['2'], 'второй.txt', { type: 'text/plain' });

	function Page() {
		const [ids, setIds] = useState<string[]>([]);
		const [firstId, setFirstId] = useState('');
		const [completedId, setCompletedId] = useState('');

		return (
			<>
				<Upload<string>
					multiple
					upload={upload}
					onSuccess={(_file, response) => {
						setIds([...ids, response]);

						if (response === 'раз') {
							setFirstId(response);
						}
					}}
					onComplete={() => {
						setCompletedId(firstId);
					}}
				/>
				<div data-testid='ids'>{ids.join(',')}</div>
				<div data-testid='completed'>{completedId}</div>
			</>
		);
	}

	await render(<Page/>);
	await selectFiles([firstFile, secondFile]);

	first.resolve('раз');
	await frames();
	second.resolve('два');
	await frames();

	expect(document.querySelector('[data-testid="ids"]')?.textContent).toBe('раз,два');
	expect(document.querySelector('[data-testid="completed"]')?.textContent).toBe('раз');
});

test('UP-10: синхронная ошибка upload вызывает onError и onComplete по одному разу', async () => {
	const upload = vi.fn<TestUploadHandler>(() => {
		throw new Error('x');
	});
	const onError = vi.fn();
	const onComplete = vi.fn();

	await render(<Upload upload={upload} onError={onError} onComplete={onComplete}/>);
	await selectFiles([reportFile()]);

	expect(onError).toHaveBeenCalledOnce();
	expect(onComplete).toHaveBeenCalledOnce();
});

test('UP-10: синхронная ошибка первого файла пакета не завершает загрузки раньше второго', async () => {
	const second = deferred<string>();
	const onComplete = vi.fn();
	let call = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		call += 1;

		if (call === 1) {
			throw new Error('сбой подготовки');
		}

		return second.promise;
	});

	await render(<Upload upload={upload} multiple onComplete={onComplete}/>);
	await selectFiles([new File(['1'], 'первый.txt'), new File(['2'], 'второй.txt')]);
	await frames();

	expect(upload).toHaveBeenCalledTimes(2);
	expect(onComplete).not.toHaveBeenCalled();

	second.resolve('ok');
	await frames();

	expect(onComplete).toHaveBeenCalledOnce();
});

test('UP-10: onComplete видит состояние страницы, обновлённое в onSuccess', async () => {
	const saved: number[][] = [];
	const requests = [deferred<number>(), deferred<number>()];
	let call = 0;
	const upload = vi.fn<TestUploadHandler<number>>(() => {
		const request = requests[call];

		call += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});

	function Page() {
		const [ids, setIds] = useState<number[]>([]);

		return (
			<Upload<number>
				upload={upload}
				multiple
				onSuccess={(_, id) => {
					setIds((previous) => [...previous, id]);
				}}
				onComplete={() => {
					saved.push(ids);
				}}
			/>
		);
	}

	await render(<Page/>);
	await selectFiles([new File(['1'], 'первый.txt'), new File(['2'], 'второй.txt')]);
	requests[0]?.resolve(1);
	await frames();
	requests[1]?.resolve(2);
	await frames();

	expect(saved).toEqual([[1, 2]]);
});

test('UP-10: отмена последней активной загрузки вызывает onComplete один раз', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);
	const onComplete = vi.fn();

	await render(<Upload upload={upload} onComplete={onComplete}/>);
	await selectFiles([reportFile()]);
	expect(onComplete).not.toHaveBeenCalled();

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'cancel'));
	await frames();
	expect(onComplete).toHaveBeenCalledOnce();

	request.reject(new Error('после отмены'));
	await frames();
	expect(onComplete).toHaveBeenCalledOnce();
});

test('UP-10: замена активной загрузки без multiple не завершает загрузки раньше времени', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const onComplete = vi.fn();
	const firstFile = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const secondFile = new File(['2'], 'второй.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} onComplete={onComplete}/>);
	await selectFiles([firstFile]);
	await selectFiles([secondFile]);
	expect(onComplete).not.toHaveBeenCalled();

	secondRequest.resolve('ok');
	await frames();
	expect(onComplete).toHaveBeenCalledOnce();
});

test('UP-10: после удаления последней строки статус пропадает', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);
	expect(statusText()).toBe('Готово');

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();

	expect(statusElement()).toBeNull();
});

test('UP-11: размер показывается в КБ и МБ с двумя знаками и запятой', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(
		<Upload
			upload={upload}
			defaultFiles={[
				{ name: 'доклад.pdf', size: 12640 },
				{ name: 'архив.zip', size: 3 * 1024 * 1024 },
				{ name: 'граница.zip', size: 1024 * 1024 }
			]}
		/>
	);

	expect(sizeOf(rowByName('граница.zip'))).toBe('1,00 МБ');

	expect(sizeOf(rowByName('доклад.pdf'))).toBe('12,34 КБ');
	expect(sizeOf(rowByName('архив.zip'))).toBe('3,00 МБ');
});

test('UP-11: в KitProvider с языком en разделитель и единица размера английские', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(
		<KitProvider locale='en'>
			<Upload upload={upload} defaultFiles={[{ name: 'доклад.pdf', size: 12640 }]}/>
		</KitProvider>
	);

	expect(sizeOf(rowByName('доклад.pdf'))).toBe('12.34 KB');
});

test('UP-11: полное имя в title, нет размера без size и есть иконка svg', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());
	const name = 'очень-длинное-название-договора-для-проверки-обрезки.pdf';

	await render(<Upload upload={upload} defaultFiles={[{ name }]}/>);

	const row = rowByName(name);
	const nameNode = nameElement(row);

	expect(nameNode?.getAttribute('title')).toBe(name);
	expect(row.querySelector('[data-upload-file-size]')).toBeNull();
	expect(row.querySelector('svg')).not.toBeNull();
});

test('UP-12: thumbnails строит blob-миниатюру для картинки', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = makePngFile();

	await render(<Upload upload={upload} thumbnails/>);
	await selectFiles([file]);

	const image = rowByName('фото.png').querySelector<HTMLImageElement>('img[data-upload-thumbnail]');

	expect(image).not.toBeNull();
	expect(image?.getAttribute('src')?.startsWith('blob:')).toBe(true);
});

test('UP-12: без thumbnails картинка показывается иконкой', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload}/>);
	await selectFiles([makePngFile()]);

	const row = rowByName('фото.png');

	expect(row.querySelector('img[data-upload-thumbnail]')).toBeNull();
	expect(row.querySelector('svg')).not.toBeNull();
});

test('UP-12: thumbnails не строит миниатюру для xlsx и оставляет иконку svg', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} thumbnails/>);
	await selectFiles([reportFile()]);

	const row = rowByName('отчёт.xlsx');

	expect(row.querySelector('img[data-upload-thumbnail]')).toBeNull();
	expect(row.querySelector('svg')).not.toBeNull();
});

test('UP-12: у файла из defaultFiles миниатюра берётся из url', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());
	const url = `data:image/png;base64,${pngBase64}`;

	await render(<Upload upload={upload} thumbnails defaultFiles={[{ name: 'фото.png', url }]}/>);

	const image = rowByName('фото.png').querySelector<HTMLImageElement>('img[data-upload-thumbnail]');

	expect(image).not.toBeNull();
	expect(image?.getAttribute('src')).toBe(url);
});

test('UP-12: при ошибке загрузки миниатюры img заменяется иконкой svg', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(
		<Upload
			upload={upload}
			thumbnails
			defaultFiles={[{ name: 'фото.png', url: 'data:image/png;base64,AAAA' }]}
		/>
	);

	const image = rowByName('фото.png').querySelector<HTMLImageElement>('img[data-upload-thumbnail]');

	expect(image).not.toBeNull();
	image?.dispatchEvent(new Event('error'));
	await frames();

	expect(rowByName('фото.png').querySelector('img[data-upload-thumbnail]')).toBeNull();
	expect(rowByName('фото.png').querySelector('svg')).not.toBeNull();
});

test('UP-12: при удалении строки blob-миниатюра освобождается', async () => {
	const revoke = vi.spyOn(URL, 'revokeObjectURL');
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} thumbnails/>);
	await selectFiles([makePngFile()]);

	const image = rowByName('фото.png').querySelector<HTMLImageElement>('img[data-upload-thumbnail]');
	const blobUrl = image?.getAttribute('src');

	expect(blobUrl?.startsWith('blob:')).toBe(true);

	if (!blobUrl) {
		throw new Error('Миниатюра не найдена');
	}

	await userEvent.click(actionButton(rowByName('фото.png'), 'remove'));
	await frames();

	expect(revoke).toHaveBeenCalledWith(blobUrl);
});

test('UP-13: файл из defaultFiles загружен и удаляется через remove', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());
	const remove = vi.fn<(file: TestUploadFile) => Promise<unknown>>(() => Promise.resolve('ok'));

	await render(
		<Upload
			upload={upload}
			defaultFiles={[{ name: 'договор.pdf', size: 2048 }]}
			remove={remove}
		/>
	);

	const row = rowByName('договор.pdf');

	expect(row.dataset.status).toBe('uploaded');
	expect(messageOf(row)).toBe('загружено');
	expect(actionButton(row, 'remove')).toBeInstanceOf(HTMLButtonElement);

	await userEvent.click(actionButton(row, 'remove'));
	await frames();

	expect(remove).toHaveBeenCalledOnce();
	expect(remove.mock.calls[0]?.[0]).toMatchObject({ name: 'договор.pdf', status: 'uploaded' });
	expect(rows()).toHaveLength(0);
});

test('UP-13: onFilesChange не зовётся при монтировании, но сообщает о выборе, успехе и удалении', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);
	const onFilesChange = vi.fn<(files: TestUploadFile[]) => void>();

	await render(
		<Upload
			upload={upload}
			defaultFiles={[{ name: 'договор.pdf', size: 2048 }]}
			onFilesChange={onFilesChange}
		/>
	);
	await frames();

	expect(onFilesChange).not.toHaveBeenCalled();

	const file = new File(['содержимое'], 'новый.txt', { type: 'text/plain' });

	await selectFiles([file]);

	const afterSelectCalls = onFilesChange.mock.calls.length;
	const afterSelect = onFilesChange.mock.lastCall?.[0];

	expect(afterSelectCalls).toBeGreaterThan(0);
	expect(afterSelect).toHaveLength(1);
	expect(afterSelect?.[0]).toMatchObject({ name: 'новый.txt', status: 'uploading', rawFile: file });

	request.resolve('ok');
	await frames();

	const afterSuccess = onFilesChange.mock.lastCall?.[0];

	expect(onFilesChange.mock.calls.length).toBeGreaterThan(afterSelectCalls);
	expect(afterSuccess).toHaveLength(1);
	expect(afterSuccess?.[0]).toMatchObject({ name: 'новый.txt', status: 'uploaded' });
	expect(afterSuccess).not.toBe(afterSelect);

	await userEvent.click(actionButton(rowByName('новый.txt'), 'remove'));
	await frames();

	expect(onFilesChange.mock.lastCall?.[0]).toEqual([]);
});

test('UP-14: showFileList false скрывает список и статус, но загрузка и onSuccess работают', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onSuccess = vi.fn();

	await render(<Upload upload={upload} showFileList={false} onSuccess={onSuccess}/>);
	await selectFiles([reportFile()]);

	expect(upload).toHaveBeenCalledOnce();
	expect(onSuccess).toHaveBeenCalledOnce();
	expect(document.querySelector('[data-upload-list]')).toBeNull();
	expect(document.querySelector('[data-upload-status]')).toBeNull();
});

test('UP-15: disabled выключает кнопку выбора, поле и кнопки строк', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve());

	await render(
		<Upload upload={upload} disabled defaultFiles={[{ name: 'договор.pdf' }]}/>
	);

	expect(root().hasAttribute('data-disabled')).toBe(true);
	expect(selectButton().disabled).toBe(true);
	expect(uploadInput().disabled).toBe(true);
	expect(actionButton(rowByName('договор.pdf'), 'remove').disabled).toBe(true);
});

test('UP-15: выключенный fieldset не подсвечивает загрузчик и не принимает файлы', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = reportFile();
	const dataTransfer = makeTransfer([file]);

	await render(
		<fieldset disabled>
			<Upload upload={upload}/>
		</fieldset>
	);

	fireDrag('dragenter', dataTransfer);
	fireDrag('dragover', dataTransfer);
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);

	await dropFiles([file]);
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();

	await chooseThroughInput([file]);
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();
});

test('UP-15: fieldset, выключенный после монтирования, перестаёт принимать файлы', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const file = reportFile();
	const screen = await render(
		<fieldset>
			<Upload upload={upload}/>
		</fieldset>
	);

	fireDrag('dragenter', makeTransfer([file]));
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(true);
	fireDrag('dragleave', makeTransfer([file]), root(), { relatedTarget: document.body });
	await frames();

	await screen.rerender(
		<fieldset disabled>
			<Upload upload={upload}/>
		</fieldset>
	);

	fireDrag('dragenter', makeTransfer([file]));
	fireDrag('dragover', makeTransfer([file]));
	await frames();
	expect(root().hasAttribute('data-dragover')).toBe(false);

	await dropFiles([file]);
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();

	await chooseThroughInput([file]);
	expect(rows()).toHaveLength(0);
	expect(upload).not.toHaveBeenCalled();
});

test('UP-15: включение disabled во время загрузки не прерывает её', async () => {
	const request = deferred();
	let signal: AbortSignal | undefined;
	const upload = vi.fn<TestUploadHandler>((_file, options) => {
		signal = options.signal;

		return request.promise;
	});
	const screen = await render(<Upload upload={upload}/>);

	await selectFiles([reportFile()]);
	expect(signal?.aborted).toBe(false);

	await screen.rerender(<Upload upload={upload} disabled/>);
	await frames();

	expect(signal?.aborted).toBe(false);
	expect(actionButton(rowByName('отчёт.xlsx'), 'cancel').disabled).toBe(true);

	request.resolve('ok');
	await frames();

	expect(rowByName('отчёт.xlsx').dataset.status).toBe('uploaded');
});

test('UP-16: после удаления строк фокус идёт на следующую, предыдущую или кнопку выбора', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });
	const third = new File(['3'], 'третий.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple/>);
	await selectFiles([first, second, third]);

	await userEvent.click(actionButton(rowByName('второй.txt'), 'remove'));
	await frames();
	expect(document.activeElement).toBe(actionButton(rowByName('третий.txt'), 'remove'));

	await userEvent.click(actionButton(rowByName('третий.txt'), 'remove'));
	await frames();
	expect(document.activeElement).toBe(actionButton(rowByName('первый.txt'), 'remove'));

	await userEvent.click(actionButton(rowByName('первый.txt'), 'remove'));
	await frames();
	expect(document.activeElement).toBe(selectButton());
});

test('UP-16: после отмены загрузок фокус идёт на следующую, предыдущую или кнопку выбора', async () => {
	const requests = [deferred(), deferred(), deferred()];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});
	const first = new File(['1'], 'первый.txt', { type: 'text/plain' });
	const second = new File(['2'], 'второй.txt', { type: 'text/plain' });
	const third = new File(['3'], 'третий.txt', { type: 'text/plain' });

	await render(<Upload upload={upload} multiple/>);
	await selectFiles([first, second, third]);

	await userEvent.click(actionButton(rowByName('второй.txt'), 'cancel'));
	await frames();
	expect(document.activeElement).toBe(actionButton(rowByName('третий.txt'), 'cancel'));

	await userEvent.click(actionButton(rowByName('третий.txt'), 'cancel'));
	await frames();
	expect(document.activeElement).toBe(actionButton(rowByName('первый.txt'), 'cancel'));

	await userEvent.click(actionButton(rowByName('первый.txt'), 'cancel'));
	await frames();
	expect(document.activeElement).toBe(selectButton());
});

test('UP-16: после «Повторить» с клавиатуры фокус на «Отменить загрузку» этой строки', async () => {
	const firstRequest = deferred();
	const secondRequest = deferred();
	const requests = [firstRequest, secondRequest];
	let index = 0;
	const upload = vi.fn<TestUploadHandler>(() => {
		const request = requests[index];

		index += 1;

		if (!request) {
			throw new Error('Нет обещания загрузки');
		}

		return request.promise;
	});

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);
	firstRequest.reject(new Error('сбой'));
	await frames();

	actionButton(rowByName('отчёт.xlsx'), 'retry').focus();
	await userEvent.keyboard('{Enter}');
	await frames();

	const row = rowByName('отчёт.xlsx');

	expect(row.dataset.status).toBe('uploading');
	expect(document.activeElement).toBe(actionButton(row, 'cancel'));

	secondRequest.resolve('ok');
	await frames();
});

test('UP-16: после успеха фокус с «Отменить загрузку» переходит на «Удалить» этой строки', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);

	actionButton(rowByName('отчёт.xlsx'), 'cancel').focus();
	request.resolve('ok');
	await frames();

	const row = rowByName('отчёт.xlsx');

	expect(row.dataset.status).toBe('uploaded');
	expect(document.activeElement).toBe(actionButton(row, 'remove'));
});

test('UP-16: после отказа фокус с «Отменить загрузку» переходит на «Повторить» этой строки', async () => {
	const request = deferred();
	const upload = vi.fn<TestUploadHandler>(() => request.promise);

	await render(<Upload upload={upload}/>);
	await selectFiles([reportFile()]);

	actionButton(rowByName('отчёт.xlsx'), 'cancel').focus();
	request.reject(new Error('сбой'));
	await frames();

	const row = rowByName('отчёт.xlsx');

	expect(row.dataset.status).toBe('failed');
	expect(document.activeElement).toBe(actionButton(row, 'retry'));
});

test('UP-17: размонтирование во время загрузки прерывает сигнал и гасит события без ошибок консоли', async () => {
	const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const request = deferred<{ id: number }>();
	let signal: AbortSignal | undefined;
	const upload = vi.fn<TestUploadHandler<{ id: number }>>((_file, options) => {
		signal = options.signal;

		return request.promise;
	});
	const onSuccess = vi.fn<(file: TestUploadFile<{ id: number }>, response: { id: number }) => void>();
	const onError = vi.fn();
	const screen = await render(
		<Upload<{ id: number }> upload={upload} onSuccess={onSuccess} onError={onError}/>
	);

	await selectFiles([reportFile()]);
	expect(signal?.aborted).toBe(false);

	await screen.unmount();
	await frames();

	expect(signal?.aborted).toBe(true);

	request.resolve({ id: 7 });
	await frames();

	expect(onSuccess).not.toHaveBeenCalled();
	expect(onError).not.toHaveBeenCalled();
	expect(consoleError).not.toHaveBeenCalled();
});

test('UP-17: размонтирование освобождает blob-миниатюру', async () => {
	const revoke = vi.spyOn(URL, 'revokeObjectURL');
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const screen = await render(<Upload upload={upload} thumbnails/>);

	await selectFiles([makePngFile()]);

	const image = rowByName('фото.png').querySelector<HTMLImageElement>('img[data-upload-thumbnail]');
	const blobUrl = image?.getAttribute('src');

	expect(blobUrl?.startsWith('blob:')).toBe(true);

	if (!blobUrl) {
		throw new Error('Миниатюра не найдена');
	}

	await screen.unmount();
	await frames();

	expect(revoke).toHaveBeenCalledWith(blobUrl);
});

test('UP-19: внутри Field ошибка подсвечивает корень и снимается после выбора файла', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	function Page() {
		const [error, setError] = useState<string | undefined>('Прикрепите документ');

		return (
			<Field.Root
				error={error}
				onErrorClear={() => {
					setError(undefined);
				}}
			>
				<Field.Label>Документы</Field.Label>
				<Field.Control>
					<Upload upload={upload} style={{ transition: 'none' }}/>
				</Field.Control>
				<Field.Error/>
			</Field.Root>
		);
	}

	await render(<Page/>);

	expect(root().hasAttribute('data-invalid')).toBe(true);
	expect(getComputedStyle(root()).borderColor).toBe(errorColor);

	await selectFiles([reportFile()]);

	expect(root().hasAttribute('data-invalid')).toBe(false);
	expect(getComputedStyle(root()).borderColor).not.toBe(errorColor);
});

test('UP-19: invalid без Field подсвечивает корень и рамку', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(<Upload upload={upload} invalid style={{ transition: 'none' }}/>);

	expect(root().hasAttribute('data-invalid')).toBe(true);
	expect(getComputedStyle(root()).borderColor).toBe(errorColor);
});

test('UP-19: выбор и удаление файла сообщают Field о правке', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const onErrorClear = vi.fn();

	await render(
		<Field.Root error='Прикрепите документ' onErrorClear={onErrorClear}>
			<Field.Label>Документы</Field.Label>
			<Field.Control>
				<Upload upload={upload}/>
			</Field.Control>
			<Field.Error/>
		</Field.Root>
	);
	expect(onErrorClear).not.toHaveBeenCalled();

	await selectFiles([reportFile()]);
	expect(onErrorClear).toHaveBeenCalledOnce();

	await userEvent.click(actionButton(rowByName('отчёт.xlsx'), 'remove'));
	await frames();
	expect(onErrorClear).toHaveBeenCalledTimes(2);
});

test('UP-19: ошибка поля, появившаяся во время удаления, снимается после удаления', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));
	const removal = deferred();
	const remove = vi.fn(() => removal.promise);
	const onErrorClear = vi.fn();
	const view = (error: string) => (
		<Field.Root error={error} onErrorClear={onErrorClear}>
			<Field.Label>Документы</Field.Label>
			<Field.Control>
				<Upload upload={upload} remove={remove} defaultFiles={[{ name: 'лишнее.pdf' }]}/>
			</Field.Control>
			<Field.Error/>
		</Field.Root>
	);
	const { rerender } = await render(view(''));

	await userEvent.click(actionButton(rowByName('лишнее.pdf'), 'remove'));
	await rerender(view('Проверьте вложения'));
	removal.resolve(undefined);
	await frames();

	expect(rows()).toHaveLength(0);
	expect(onErrorClear).toHaveBeenCalledOnce();
});

test('UP-19: подпись Field называет кнопку выбора', async () => {
	const upload = vi.fn<TestUploadHandler>(() => Promise.resolve('ok'));

	await render(
		<Field.Root>
			<Field.Label data-testid='label'>Документы</Field.Label>
			<Field.Control>
				<Upload upload={upload}/>
			</Field.Control>
		</Field.Root>
	);

	const label = document.querySelector<HTMLElement>('[data-testid="label"]');
	const button = selectButton();

	expect(label?.id).toBeTruthy();
	expect(button.id).toBeTruthy();
	expect(button.getAttribute('aria-labelledby')).toBe(`${label?.id ?? ''} ${button.id}`);
	expect(page.getByRole('button', { name: /Документы/ }).element()).toBe(button);
});
