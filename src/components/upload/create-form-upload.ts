import { UploadRequestError } from './upload-request-error';
import type { UploadHandler } from './upload-types';

export interface FormUploadOptions {
	url: string;
	field?: string | undefined;
	data?: Record<string, string> | ((file: File) => Record<string, string>) | undefined;
	headers?: Record<string, string> | undefined;
}

export function createFormUpload<R = unknown>({
	url,
	field = 'file',
	data,
	headers
}: FormUploadOptions): UploadHandler<R> {
	return (file, { signal, onProgress }) => new Promise<R>((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason as Error);
			return;
		}

		const request = new XMLHttpRequest();
		const form = new FormData();
		const fields = typeof data === 'function' ? data(file) : data;

		if (fields) {
			for (const [name, value] of Object.entries(fields)) {
				form.append(name, value);
			}
		}

		form.append(field, file);
		request.open('POST', url);

		if (headers) {
			for (const [name, value] of Object.entries(headers)) {
				request.setRequestHeader(name, value);
			}
		}

		let settled = false;

		const handleAbort = () => {
			request.abort();

			if (settled) {
				return;
			}

			settled = true;
			reject(signal.reason as Error);
		};

		const finish = (action: () => void) => {
			if (settled) {
				return;
			}

			settled = true;
			signal.removeEventListener('abort', handleAbort);
			action();
		};

		const parseResponse = (): unknown => {
			const contentType = request.getResponseHeader('Content-Type') ?? '';

			if (contentType.toLowerCase().includes('json') && request.responseText !== '') {
				return JSON.parse(request.responseText) as unknown;
			}

			return request.responseText;
		};

		request.upload.onprogress = (event) => {
			if (event.lengthComputable) {
				onProgress(Math.round(event.loaded / event.total * 100));
			}
		};

		request.onload = () => {
			let body: unknown;

			try {
				body = parseResponse();
			}
			catch (error) {
				finish(() => {
					reject(error instanceof Error ? error : new Error(String(error)));
				});
				return;
			}

			if (request.status >= 200 && request.status < 300) {
				finish(() => {
					resolve(body as R);
				});
				return;
			}

			const message = typeof body === 'string' && body !== ''
				? body
				: `Upload failed with status ${String(request.status)}`;

			finish(() => {
				reject(new UploadRequestError(message, request.status, body));
			});
		};

		request.onerror = () => {
			finish(() => {
				reject(new UploadRequestError('Network error', 0, request.responseText));
			});
		};

		signal.addEventListener('abort', handleAbort, { once: true });
		request.send(form);
	});
}
