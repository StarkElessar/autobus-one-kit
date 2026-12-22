import styles from './upload.module.scss';

import cn from 'classnames';
import { useLayoutEffect, useRef, useState } from 'react';

import { Icon } from '#components/icon';
import { arrowRotateCwIcon, xIcon } from '#icons';
import { useLocale, useTranslate } from '#internal/kit-context';

import { formatFileSize } from './format-file-size';
import { getFileIcon } from './get-file-icon';
import { isImageFile } from './is-image-file';
import type { UploadFile } from './upload-types';
import { useObjectUrl } from './use-object-url';

interface UploadFileRowProps {
	file: UploadFile;
	disabled: boolean;
	thumbnails: boolean;
	removeFailed: boolean;
	onCancel: (uid: string) => void;
	onRemove: (uid: string) => void;
	onRetry: (uid: string) => void;
}

export function UploadFileRow({
	file,
	disabled,
	thumbnails,
	removeFailed,
	onCancel,
	onRemove,
	onRetry
}: UploadFileRowProps) {
	const translate = useTranslate();
	const locale = useLocale();
	const rowRef = useRef<HTMLLIElement>(null);
	const previousStatusRef = useRef(file.status);
	const pendingFocusRef = useRef<'cancel' | 'retry' | undefined>(undefined);
	const [imageFailed, setImageFailed] = useState(false);
	const isImage = thumbnails && isImageFile(file);
	const hasRawThumbnail = isImage && file.rawFile !== undefined;
	const showImage = isImage && !imageFailed && (hasRawThumbnail || file.url !== undefined);
	const objectUrlRef = useObjectUrl(file.rawFile, hasRawThumbnail && !imageFailed);
	const message = file.status === 'invalid'
		? file.validationError === 'maxSize' ? translate('uploadInvalidMaxSize') : translate('uploadInvalidExtension')
		: file.status === 'failed'
			? translate('uploadStatusFailed')
			: file.status === 'uploading'
				? translate('uploadStatusUploading')
				: file.status === 'uploaded' && removeFailed
					? translate('uploadRemoveFailed')
					: translate('uploadStatusUploaded');
	const isError = file.status === 'failed'
		|| file.status === 'invalid'
		|| (file.status === 'uploaded' && removeFailed);
	const size = file.size === undefined
		? undefined
		: formatFileSize(file.size, locale, {
			kb: translate('uploadSizeKb'),
			mb: translate('uploadSizeMb')
		});
	const isUploading = file.status === 'uploading';

	useLayoutEffect(
		() => {
			const row = rowRef.current;
			const previousStatus = previousStatusRef.current;

			previousStatusRef.current = file.status;

			if (!row) {
				return;
			}

			const pendingFocus = pendingFocusRef.current;

			if (pendingFocus !== undefined) {
				pendingFocusRef.current = undefined;
				row.querySelector<HTMLButtonElement>(`[data-upload-action="${pendingFocus}"]`)?.focus();
				return;
			}

			if (previousStatus === 'uploading' && file.status === 'failed' && row.contains(document.activeElement)) {
				row.querySelector<HTMLButtonElement>('[data-upload-action="retry"]')?.focus();
			}
		},
		[file.status]
	);

	return (
		<li ref={rowRef} data-upload-file data-uid={file.uid} data-status={file.status} className={styles.file}>
			<span className={styles.media}>
				{showImage && hasRawThumbnail && (
					<img
						ref={objectUrlRef}
						data-upload-thumbnail
						alt=''
						className={styles.thumbnail}
						onError={() => {
							setImageFailed(true);
						}}
					/>
				)}
				{showImage && !hasRawThumbnail && (
					<img
						src={file.url}
						data-upload-thumbnail
						alt=''
						className={styles.thumbnail}
						onError={() => {
							setImageFailed(true);
						}}
					/>
				)}
				{!showImage && <Icon icon={getFileIcon(file.name)} className={styles.mediaIcon}/>}
			</span>
			<span className={styles.info}>
				<span data-upload-file-name title={file.name} className={styles.name}>{file.name}</span>
				<span className={styles.meta}>
					{size !== undefined && <span data-upload-file-size className={styles.size}>{size}</span>}
					<span data-upload-file-message className={cn(styles.message, isError && styles.messageError)}>
						{message}
					</span>
				</span>
			</span>
			<span className={styles.actions}>
				{file.status === 'failed' && (
					<button
						type='button'
						className={styles.action}
						data-upload-action='retry'
						aria-label={translate('uploadRetry')}
						disabled={disabled}
						onClick={() => {
							if (rowRef.current?.contains(document.activeElement)) {
								pendingFocusRef.current = 'cancel';
							}

							onRetry(file.uid);
						}}
					>
						<Icon icon={arrowRotateCwIcon}/>
					</button>
				)}
				<button
					type='button'
					className={styles.action}
					data-upload-action={isUploading ? 'cancel' : 'remove'}
					aria-label={isUploading ? translate('uploadCancel') : translate('uploadRemove')}
					disabled={disabled || file.status === 'removing'}
					onClick={() => {
						if (isUploading) {
							onCancel(file.uid);
						}
						else {
							onRemove(file.uid);
						}
					}}
				>
					<Icon icon={xIcon}/>
				</button>
			</span>
			{file.status === 'uploading' && (
				<div
					role='progressbar'
					aria-valuenow={file.progress}
					aria-valuemin={0}
					aria-valuemax={100}
					className={styles.progress}
				>
					<span className={styles.progressBar} style={{ inlineSize: `${String(file.progress)}%` }}/>
				</div>
			)}
		</li>
	);
}
