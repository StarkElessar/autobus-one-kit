import styles from './upload.module.scss';

import cn from 'classnames';
import {
	type ChangeEvent,
	type ComponentPropsWithRef,
	type DragEvent,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState
} from 'react';

import { Button } from '#components/button';
import { Icon } from '#components/icon';
import { warningTriangleIcon } from '#icons';
import { FieldContext, useFieldControl } from '#internal/field-context';
import { useTranslate } from '#internal/kit-context';
import { useMergedRef } from '#internal/use-merged-ref';

import { UploadFileRow } from './upload-file-row';
import type {
	UploadDefaultFile,
	UploadFile,
	UploadHandler,
	UploadRequestOptions,
	UploadValidationError
} from './upload-types';
import { formatAccept, validateFile } from './validate-file';

type NativeProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange' | 'onSelect' | 'onError' | 'dangerouslySetInnerHTML'>;

export interface UploadProps<R = unknown> extends NativeProps {
	upload: UploadHandler<R>;
	remove?: ((file: UploadFile<R>) => Promise<unknown>) | undefined;
	multiple?: boolean | undefined;
	accept?: readonly string[] | undefined;
	maxFileSize?: number | undefined;
	disabled?: boolean | undefined;
	invalid?: boolean | undefined;
	dropZone?: boolean | undefined;
	showFileList?: boolean | undefined;
	thumbnails?: boolean | undefined;
	selectText?: string | undefined;
	defaultFiles?: readonly UploadDefaultFile[] | undefined;
	onSelect?: ((files: File[]) => boolean | void) | undefined;
	onSuccess?: ((file: UploadFile<R>, response: R) => void) | undefined;
	onError?: ((file: UploadFile<R>, error: unknown) => void) | undefined;
	onComplete?: (() => void) | undefined;
	onFilesChange?: ((files: UploadFile<R>[]) => void) | undefined;
}

interface FocusTarget {
	nextUid: string | undefined;
	prevUid: string | undefined;
}

let uidCounter = 0;

const createUid = () => `upload-${String((uidCounter += 1))}`;

function createDefaultFiles<R>(defaultFiles: readonly UploadDefaultFile[] | undefined): UploadFile<R>[] {
	return (defaultFiles ?? []).map((file) => ({
		uid: file.uid ?? createUid(),
		name: file.name,
		size: file.size,
		url: file.url,
		status: 'uploaded',
		progress: 100
	}));
}

export function Upload<R = unknown>({
	upload,
	remove,
	multiple = false,
	accept,
	maxFileSize,
	disabled = false,
	invalid: ownInvalid,
	dropZone = true,
	showFileList = true,
	thumbnails = false,
	selectText,
	defaultFiles,
	onSelect,
	onSuccess,
	onError,
	onComplete,
	onFilesChange,
	className,
	style,
	ref,
	onDragEnter: pageOnDragEnter,
	onDragOver: pageOnDragOver,
	onDragLeave: pageOnDragLeave,
	onDrop: pageOnDrop,
	...rest
}: UploadProps<R>) {
	const translate = useTranslate();
	const field = useContext(FieldContext);
	const selectId = useId();
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const mergedRef = useMergedRef(rootRef, ref);
	const [files, setFiles] = useState<UploadFile<R>[]>(() => createDefaultFiles<R>(defaultFiles));
	const [isDragging, setIsDragging] = useState(false);
	const [hasStarted, setHasStarted] = useState(false);
	const [removeFailedIds, setRemoveFailedIds] = useState<ReadonlySet<string>>(() => new Set());
	const [focusRequest, setFocusRequest] = useState(0);
	const [completeRequest, setCompleteRequest] = useState(0);
	const filesRef = useRef<UploadFile<R>[]>([]);
	const controllersRef = useRef<Map<string, AbortController>>(new Map());
	const pendingRemovesRef = useRef<Map<string, object>>(new Map());
	const focusTargetRef = useRef<FocusTarget | null>(null);
	const mountedRef = useRef(true);
	const previousFilesRef = useRef<UploadFile<R>[] | null>(null);
	const activeUploadsRef = useRef(0);
	const pageHandlersRef = useRef({ upload, onSuccess, onError, onComplete });
	const fieldRef = useRef(field);
	const { invalid, labelledBy } = useFieldControl({ ...rest, invalid: ownInvalid });

	// fieldset вокруг может выключить поле выбора, не меняя наш пропс disabled
	const isUploadDisabled = () => disabled || Boolean(inputRef.current?.matches(':disabled'));

	const finishActiveUpload = (count = 1) => {
		activeUploadsRef.current = Math.max(0, activeUploadsRef.current - count);

		// onComplete ждёт рендера: страница должна успеть применить то, что поменяла в onSuccess и onError
		if (activeUploadsRef.current === 0) {
			setCompleteRequest((value) => value + 1);
		}
	};

	const clearRemoveFailed = (uid: string) => {
		setRemoveFailedIds((previous) => {
			if (!previous.has(uid)) {
				return previous;
			}

			const next = new Set(previous);

			next.delete(uid);

			return next;
		});
	};

	const markRemoveFailed = (uid: string) => {
		setRemoveFailedIds((previous) => {
			if (previous.has(uid)) {
				return previous;
			}

			const next = new Set(previous);

			next.add(uid);

			return next;
		});
	};

	const rememberFocusTarget = (removedUid: string) => {
		const current = filesRef.current;
		const index = current.findIndex((item) => item.uid === removedUid);
		const next = index >= 0 ? current[index + 1] : undefined;
		const previous = index > 0 ? current[index - 1] : undefined;

		focusTargetRef.current = {
			nextUid: next?.uid,
			prevUid: previous?.uid
		};
		setFocusRequest((value) => value + 1);
	};

	const removeRowNow = (uid: string) => {
		const controller = controllersRef.current.get(uid);

		controllersRef.current.delete(uid);
		controller?.abort();
		pendingRemovesRef.current.delete(uid);
		rememberFocusTarget(uid);
		setFiles((previous) => previous.filter((item) => item.uid !== uid));
		clearRemoveFailed(uid);
		// удаление на сервере заканчивается позже, поле к этому времени могло получить новую ошибку
		fieldRef.current?.onEdit();

		if (controller) {
			finishActiveUpload();
		}
	};

	const startUpload = (row: UploadFile<R>, rawFile: File, counted = false) => {
		const controller = new AbortController();

		controllersRef.current.set(row.uid, controller);
		if (!counted) {
			activeUploadsRef.current += 1;
		}
		setHasStarted(true);

		let currentProgress = row.progress;

		const isActive = () => (
			mountedRef.current
			&& !controller.signal.aborted
			&& controllersRef.current.get(row.uid) === controller
		);

		const handleSuccess = (response: R) => {
			if (!isActive()) {
				return;
			}

			controllersRef.current.delete(row.uid);

			const updated: UploadFile<R> = {
				...row,
				status: 'uploaded',
				progress: 100,
				validationError: undefined,
				response
			};

			setFiles((previous) => previous.map((item) => item.uid === row.uid ? {
				...item,
				status: 'uploaded',
				progress: 100,
				validationError: undefined,
				response
			} : item));
			pageHandlersRef.current.onSuccess?.(updated, response);
			finishActiveUpload();
		};

		const handleError = (error: unknown) => {
			if (!isActive()) {
				return;
			}

			controllersRef.current.delete(row.uid);

			const failed: UploadFile<R> = {
				...row,
				status: 'failed',
				progress: currentProgress,
				response: undefined
			};

			setFiles((previous) => previous.map((item) => item.uid === row.uid ? {
				...item,
				status: 'failed',
				response: undefined
			} : item));
			pageHandlersRef.current.onError?.(failed, error);
			finishActiveUpload();
		};

		const options: UploadRequestOptions = {
			signal: controller.signal,
			onProgress: (percent) => {
				if (!isActive()) {
					return;
				}

				currentProgress = Math.min(100, Math.max(0, percent));
				setFiles((previous) => previous.map((item) => (
					item.uid === row.uid ? { ...item, progress: currentProgress } : item)));
			}
		};

		let promise: Promise<R>;

		try {
			promise = pageHandlersRef.current.upload(rawFile, options);
		}
		catch (error) {
			handleError(error);
			return;
		}

		void promise.then(handleSuccess, handleError);
	};

	const handleFiles = (incoming: File[]) => {
		if (isUploadDisabled()) {
			return;
		}

		const selected = multiple ? incoming : incoming.slice(0, 1);

		if (selected.length === 0 || onSelect?.(selected) === false) {
			return;
		}

		const newRows: UploadFile<R>[] = selected.map((file) => {
			const validationError: UploadValidationError | undefined = validateFile(file, accept, maxFileSize);

			return {
				uid: createUid(),
				name: file.name,
				size: file.size,
				rawFile: file,
				status: validationError === undefined ? 'uploading' : 'invalid',
				progress: 0,
				validationError
			};
		});

		let replacedActive = 0;

		if (!multiple) {
			for (const old of filesRef.current) {
				if (old.status === 'uploading') {
					const controller = controllersRef.current.get(old.uid);

					controllersRef.current.delete(old.uid);
					controller?.abort();

					if (controller) {
						replacedActive += 1;
					}
				}
				else if (old.status === 'uploaded' && remove) {
					try {
						const result = remove(old);

						void Promise.resolve(result).catch(() => undefined);
					}
					catch {
						// заменяющий файл важнее ответа удаления прежнего
					}
				}

				pendingRemovesRef.current.delete(old.uid);
			}
		}

		setFiles((previous) => (multiple ? [...previous, ...newRows] : newRows));
		field?.onEdit();

		const accepted = newRows.filter((row) => row.status === 'uploading');

		// весь пакет считается до запуска: синхронная ошибка первого файла не завершает загрузки
		activeUploadsRef.current += accepted.length;

		for (const row of accepted) {
			if (row.rawFile) {
				startUpload(row, row.rawFile, true);
			}
		}

		if (replacedActive > 0) {
			finishActiveUpload(replacedActive);
		}
	};

	const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const chosen = input.files ? Array.from(input.files) : [];

		handleFiles(chosen);
		input.value = '';
	};

	const openFileDialog = () => {
		if (!isUploadDisabled()) {
			inputRef.current?.click();
		}
	};

	const handleCancel = (uid: string) => {
		if (isUploadDisabled()) {
			return;
		}

		const row = filesRef.current.find((item) => item.uid === uid);

		if (!row || row.status !== 'uploading') {
			return;
		}

		removeRowNow(uid);
	};

	const handleRetry = (uid: string) => {
		if (isUploadDisabled()) {
			return;
		}

		const row = filesRef.current.find((item) => item.uid === uid);

		if (!row || row.status !== 'failed' || !row.rawFile) {
			return;
		}

		const retrying: UploadFile<R> = {
			...row,
			status: 'uploading',
			progress: 0,
			validationError: undefined,
			response: undefined
		};

		setFiles((previous) => previous.map((item) => (
			item.uid === uid ? { ...item, status: 'uploading', progress: 0, response: undefined } : item)));
		startUpload(retrying, row.rawFile);
	};

	const handleRemove = (uid: string) => {
		if (isUploadDisabled()) {
			return;
		}

		const row = filesRef.current.find((item) => item.uid === uid);

		if (!row || row.status === 'removing' || row.status === 'uploading') {
			return;
		}

		if (row.status === 'uploaded' && remove) {
			const token = {};

			pendingRemovesRef.current.set(uid, token);
			clearRemoveFailed(uid);
			setFiles((previous) => previous.map((item) => (
				item.uid === uid ? { ...item, status: 'removing' } : item)));

			const finish = () => {
				if (!mountedRef.current || pendingRemovesRef.current.get(uid) !== token) {
					return;
				}

				pendingRemovesRef.current.delete(uid);
				removeRowNow(uid);
			};

			const fail = () => {
				if (!mountedRef.current || pendingRemovesRef.current.get(uid) !== token) {
					return;
				}

				pendingRemovesRef.current.delete(uid);
				setFiles((previous) => previous.map((item) => (
					item.uid === uid && item.status === 'removing' ? { ...item, status: 'uploaded' } : item)));
				markRemoveFailed(uid);
			};

			try {
				const result = remove(row);

				void Promise.resolve(result).then(finish, fail);
			}
			catch {
				fail();
			}

			return;
		}

		removeRowNow(uid);
	};

	const isFileDrag = (event: DragEvent<HTMLDivElement>) => (
		Array.from(event.dataTransfer.types).includes('Files')
	);

	const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
		pageOnDragEnter?.(event);

		if (isUploadDisabled() || !dropZone || !isFileDrag(event)) {
			return;
		}

		event.preventDefault();
		setIsDragging(true);
	};

	const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
		pageOnDragOver?.(event);

		if (isUploadDisabled() || !dropZone || !isFileDrag(event)) {
			return;
		}

		event.preventDefault();
		setIsDragging(true);
	};

	const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
		pageOnDragLeave?.(event);

		const next = event.relatedTarget;

		if (next instanceof Node && event.currentTarget.contains(next)) {
			return;
		}

		setIsDragging(false);
	};

	const handleDrop = (event: DragEvent<HTMLDivElement>) => {
		pageOnDrop?.(event);
		event.preventDefault();
		setIsDragging(false);

		if (isUploadDisabled() || !dropZone) {
			return;
		}

		handleFiles(Array.from(event.dataTransfer.files));
	};

	const acceptAttribute = formatAccept(accept);
	const uploading = files.some((file) => file.status === 'uploading');
	const hasWarning = files.some((file) => file.status === 'failed' || file.status === 'invalid');
	const showStatus = showFileList && hasStarted && files.length > 0;

	useEffect(
		() => {
			filesRef.current = files;
		},
		[files]
	);

	useEffect(
		() => {
			pageHandlersRef.current = { upload, onSuccess, onError, onComplete };
			fieldRef.current = field;
		},
		[upload, onSuccess, onError, onComplete, field]
	);

	useEffect(
		() => {
			if (completeRequest > 0 && activeUploadsRef.current === 0) {
				pageHandlersRef.current.onComplete?.();
			}
		},
		[completeRequest]
	);

	useEffect(
		() => {
			if (previousFilesRef.current === null) {
				previousFilesRef.current = files;
				return;
			}

			if (previousFilesRef.current === files) {
				return;
			}

			previousFilesRef.current = files;
			onFilesChange?.(files);
		},
		[files, onFilesChange]
	);

	useEffect(
		() => {
			mountedRef.current = true;

			const controllers = controllersRef.current;
			const pendingRemoves = pendingRemovesRef.current;

			return () => {
				mountedRef.current = false;

				const active = [...controllers.values()];

				controllers.clear();
				pendingRemoves.clear();
				activeUploadsRef.current = 0;

				for (const controller of active) {
					controller.abort();
				}
			};
		},
		[]
	);

	useLayoutEffect(
		() => {
			if (focusRequest === 0) {
				return;
			}

			const target = focusTargetRef.current;

			focusTargetRef.current = null;

			const rootElement = rootRef.current;

			if (!rootElement) {
				return;
			}

			const focusRow = (uid: string | undefined) => {
				if (!uid) {
					return false;
				}

				const row = [...rootElement.querySelectorAll<HTMLElement>('[data-upload-file]')]
					.find((element) => element.dataset.uid === uid);
				const button = row?.querySelector<HTMLButtonElement>('[data-upload-action]:not(:disabled)');

				if (!button) {
					return false;
				}

				button.focus();

				return true;
			};

			if (focusRow(target?.nextUid)) {
				return;
			}

			if (focusRow(target?.prevUid)) {
				return;
			}

			rootElement.querySelector<HTMLButtonElement>('[data-upload-select]')?.focus();
		},
		[focusRequest]
	);

	return (
		<div
			{...rest}
			ref={mergedRef}
			className={cn(styles.root, className)}
			style={style}
			data-upload
			data-disabled={disabled || undefined}
			data-invalid={invalid || undefined}
			data-dragover={isDragging || undefined}
			onDragEnter={handleDragEnter}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
		>
			<div data-upload-header className={styles.header}>
				<Button
					id={selectId}
					data-upload-select
					className={styles.select}
					disabled={disabled}
					aria-labelledby={labelledBy === undefined ? undefined : `${labelledBy} ${selectId}`}
					onClick={openFileDialog}
				>
					{selectText ?? translate('uploadSelect')}
				</Button>
				<input
					ref={inputRef}
					data-upload-input
					className={styles.input}
					type='file'
					multiple={multiple}
					accept={acceptAttribute}
					disabled={disabled}
					tabIndex={-1}
					aria-hidden='true'
					onChange={handleInputChange}
				/>
				{dropZone && (
					<span data-upload-hint className={styles.hint}>
						{translate('uploadDropHint')}
					</span>
				)}
				{showStatus && (
					<div
						data-upload-status
						role='status'
						data-warning={hasWarning || undefined}
						className={styles.status}
					>
						{hasWarning && <Icon icon={warningTriangleIcon} className={styles.statusIcon}/>}
						{uploading ? translate('uploadUploading') : translate('uploadDone')}
					</div>
				)}
			</div>
			{showFileList && files.length > 0 && (
				<ul data-upload-list className={styles.list}>
					{files.map((file) => (
						<UploadFileRow
							key={file.uid}
							file={file}
							disabled={disabled}
							thumbnails={thumbnails}
							removeFailed={removeFailedIds.has(file.uid)}
							onCancel={handleCancel}
							onRemove={handleRemove}
							onRetry={handleRetry}
						/>
					))}
				</ul>
			)}
		</div>
	);
}
