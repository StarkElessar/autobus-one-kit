import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { createFormUpload, UploadRequestError } from '.';

interface TestFormUploadOptions {
	url: string;
	field?: string | undefined;
	data?: Record<string, string> | ((file: File) => Record<string, string>) | undefined;
	headers?: Record<string, string> | undefined;
}

type ProgressListener = (event: {
	lengthComputable: boolean;
	loaded: number;
	total: number;
}) => void;

class FakeXMLHttpRequest {
	static instances: FakeXMLHttpRequest[] = [];
	method = '';
	url = '';
	headers = new Map<string, string>();
	body: FormData | null = null;
	sent = false;
	aborted = false;
	status = 0;
	responseText = '';
	response: unknown = '';
	responseType = '';
	onload: (() => void) | null = null;
	onerror: (() => void) | null = null;
	onabort: (() => void) | null = null;
	upload: { onprogress: ProgressListener | null } = { onprogress: null };
	private responseHeaders = new Map<string, string>();

	constructor() {
		FakeXMLHttpRequest.instances.push(this);
	}

	open(method: string, url: string) {
		this.method = method;
		this.url = url;
	}

	setRequestHeader(name: string, value: string) {
		this.headers.set(name, value);
	}

	send(body: FormData) {
		this.sent = true;
		this.body = body;
	}

	abort() {
		this.aborted = true;
		this.onabort?.();
	}

	getResponseHeader(name: string) {
		return this.responseHeaders.get(name.toLowerCase()) ?? null;
	}

	respond({
		status,
		body,
		contentType
	}: {
		status: number;
		body: string;
		contentType?: string | undefined;
	}) {
		this.status = status;
		this.responseText = body;
		this.response = body;

		if (contentType !== undefined) {
			this.responseHeaders.set('content-type', contentType);
		}

		this.onload?.();
	}

	fail() {
		this.onerror?.();
	}
}

const reportFile = () => new File(['содержимое'], 'отчёт.xlsx', {
	type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
});

const lastRequest = () => {
	const request = FakeXMLHttpRequest.instances[FakeXMLHttpRequest.instances.length - 1];

	if (!request) {
		throw new Error('Запрос не создан');
	}

	return request;
};

const rejectReason = (promise: Promise<unknown>) => promise.then(
	() => {
		throw new Error('Ожидался отказ загрузки');
	},
	(error: unknown) => error
);

const formBody = (request: FakeXMLHttpRequest) => {
	if (!(request.body instanceof FormData)) {
		throw new Error('Форма не отправлена');
	}

	return request.body;
};

const formFile = (body: FormData, field: string) => {
	const value = body.get(field);

	if (!(value instanceof File)) {
		throw new Error(`Файл в поле ${field} не найден`);
	}

	return value;
};

const startUpload = (options: TestFormUploadOptions = { url: '/api/upload' }) => {
	const controller = new AbortController();
	const onProgress = vi.fn<(percent: number) => void>();
	const file = reportFile();
	const handler = createFormUpload(options);
	const promise = handler(file, { signal: controller.signal, onProgress });
	const request = lastRequest();

	return { controller, file, handler, onProgress, promise, request };
};

beforeEach(() => {
	FakeXMLHttpRequest.instances = [];
	vi.stubGlobal('XMLHttpRequest', FakeXMLHttpRequest);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test('UP-18: отправляет файл методом POST на url формой с полем file по умолчанию', async () => {
	const { file, promise, request } = startUpload({ url: '/api/files' });

	expect(request.method).toBe('POST');
	expect(request.url).toBe('/api/files');
	expect(request.sent).toBe(true);
	expect(formFile(formBody(request), 'file').name).toBe(file.name);

	request.respond({ status: 200, body: 'ok' });
	await expect(promise).resolves.toBe('ok');
});

test('UP-18: поле file заменяется на field', () => {
	const { file, request } = startUpload({ url: '/api/upload', field: 'fileUpload' });
	const body = formBody(request);

	expect(formFile(body, 'fileUpload').name).toBe(file.name);
	expect(body.has('file')).toBe(false);
});

test('UP-18: поля data из объекта попадают в форму перед файлом', () => {
	const { request } = startUpload({
		url: '/api/upload',
		data: { site: 'main', category: 'docs' }
	});
	const body = formBody(request);

	expect([...body.keys()]).toEqual(['site', 'category', 'file']);
	expect(body.get('site')).toBe('main');
	expect(body.get('category')).toBe('docs');
});

test('UP-18: data-функция вызывается с файлом и её поля попадают в форму', () => {
	const data = vi.fn((file: File) => ({
		title: file.name,
		kind: 'report'
	}));
	const { file, request } = startUpload({ url: '/api/upload', data });
	const body = formBody(request);

	expect(data).toHaveBeenCalledWith(file);
	expect(body.get('title')).toBe(file.name);
	expect(body.get('kind')).toBe('report');
	expect(formFile(body, 'file').name).toBe(file.name);
});

test('UP-18: headers передаются через setRequestHeader', () => {
	const { request } = startUpload({
		url: '/api/upload',
		headers: {
			Authorization: 'Bearer token',
			'X-Test': '1'
		}
	});

	expect(request.headers.get('Authorization')).toBe('Bearer token');
	expect(request.headers.get('X-Test')).toBe('1');
});

test('UP-18: прогресс загрузки пересчитывается в проценты', () => {
	const { onProgress, request } = startUpload();

	request.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 200 });

	expect(onProgress).toHaveBeenCalledWith(25);
});

test('UP-18: JSON-ответ разбирается в объект', async () => {
	const { promise, request } = startUpload();

	request.respond({
		status: 200,
		contentType: 'application/json',
		body: '{"Url":"/a.png"}'
	});

	await expect(promise).resolves.toEqual({ Url: '/a.png' });
});

test('UP-18: текстовый ответ отдаётся как есть', async () => {
	const { promise, request } = startUpload();

	request.respond({
		status: 200,
		contentType: 'text/plain',
		body: 'ok'
	});

	await expect(promise).resolves.toBe('ok');
});

test('UP-18: пустое тело JSON-ответа даёт пустую строку', async () => {
	const { promise, request } = startUpload();

	request.respond({
		status: 200,
		contentType: 'application/json',
		body: ''
	});

	await expect(promise).resolves.toBe('');
});

test('UP-18: ответ 500 завершается UploadRequestError со status и response', async () => {
	const { promise, request } = startUpload();
	const failed = rejectReason(promise);

	request.respond({
		status: 500,
		contentType: 'application/json',
		body: '{"error":"сбой"}'
	});

	const error = await failed;

	expect(error).toBeInstanceOf(UploadRequestError);
	expect(error).toMatchObject({ status: 500, response: { error: 'сбой' } });
});

test('UP-18: сетевая ошибка завершается UploadRequestError со status 0', async () => {
	const { promise, request } = startUpload();
	const failed = rejectReason(promise);

	request.fail();

	const error = await failed;

	expect(error).toBeInstanceOf(UploadRequestError);
	expect(error).toMatchObject({ status: 0 });
});

test('UP-18: abort по signal вызывает xhr.abort и отказ с именем AbortError', async () => {
	const { controller, promise, request } = startUpload();
	const failed = rejectReason(promise);

	controller.abort();

	expect(request.aborted).toBe(true);

	const error = await failed;

	expect(error).toHaveProperty('name', 'AbortError');
});

test('UP-18: уже прерванный signal даёт отказ без send', async () => {
	const controller = new AbortController();

	controller.abort();

	const handler = createFormUpload({ url: '/api/upload' });
	const onProgress = vi.fn<(percent: number) => void>();
	const promise = handler(reportFile(), { signal: controller.signal, onProgress });
	const error = await rejectReason(promise);

	expect(FakeXMLHttpRequest.instances.every((request) => !request.sent)).toBe(true);
	expect(error).toHaveProperty('name', 'AbortError');
});
