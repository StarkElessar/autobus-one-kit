export type UploadFileStatus = 'invalid' | 'uploading' | 'uploaded' | 'failed' | 'removing';

export type UploadValidationError = 'extension' | 'maxSize';

export interface UploadFile<R = unknown> {
	uid: string;
	name: string;
	size?: number | undefined;
	url?: string | undefined;
	rawFile?: File | undefined;
	status: UploadFileStatus;
	progress: number;
	validationError?: UploadValidationError | undefined;
	response?: R | undefined;
}

export interface UploadDefaultFile {
	name: string;
	size?: number | undefined;
	url?: string | undefined;
	uid?: string | undefined;
}

export interface UploadRequestOptions {
	signal: AbortSignal;
	onProgress: (percent: number) => void;
}

export type UploadHandler<R = unknown> = (file: File, options: UploadRequestOptions) => Promise<R>;
