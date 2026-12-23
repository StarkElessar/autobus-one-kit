import styles from './editor.module.scss';

import { type ChangeEvent, type SubmitEvent, useRef, useState } from 'react';

import { Button, ButtonVariant } from '#components/button';
import { DropDownList } from '#components/drop-down-list';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { Window } from '#components/window';
import { useTranslate } from '#internal/kit-context';

import type { EditorImage } from './dom/apply-image';
import { type ImageSize, useImageSize } from './use-image-size';

const shares = [100, 75, 50, 25].map((id) => ({ id, text: `${String(id)}%` }));

const scale = ({ width, height }: ImageSize, share: number) => ({
	width: String(Math.round(width * share / 100)),
	height: String(Math.round(height * share / 100))
});

interface EditorImageWindowProps {
	initial: EditorImage;
	onUploadImage: ((file: File) => Promise<string>) | undefined;
	/** `false`: такой адрес не подходит. */
	onSave: (image: EditorImage) => boolean;
	onClose: () => void;
}

/** Окно картинки: адрес, подсказка, размеры и доля от исходного размера. */
export function EditorImageWindow({
	initial,
	onUploadImage,
	onSave,
	onClose
}: EditorImageWindowProps) {
	const translate = useTranslate();
	const [image, setImage] = useState(initial);
	const [error, setError] = useState<'requiredField' | 'editorInvalidAddress' | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const fileRef = useRef<HTMLInputElement>(null);
	const src = image.src.trim();
	const natural = useImageSize(src);
	const share = natural && shares.find(({ id }) => {
		const { width, height } = scale(natural, id);

		return width === image.width && height === image.height;
	});

	const change = (patch: Partial<EditorImage>) => {
		setImage((last) => ({ ...last, ...patch }));
	};

	const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();

		if (src === '') {
			setError('requiredField');
		}
		else if (!onSave({ ...image, src, hint: image.hint.trim() })) {
			setError('editorInvalidAddress');
		}
	};

	const handleFile = ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
		const [file] = currentTarget.files ?? [];
		currentTarget.value = '';

		if (!file || !onUploadImage) {
			return;
		}

		setIsLoading(true);
		onUploadImage(file)
			.then(
				(address) => {
					// размеры были от прежней картинки
					change({ src: address, width: '', height: '' });
					setError(null);
				},
				// об ошибке сообщает страница
				() => undefined
			)
			.finally(() => {
				setIsLoading(false);
			});
	};

	return (
		<Window.Root modal title={translate('editorImage')} width={420} onClose={onClose}>
			<form
				onSubmit={handleSubmit}
				onInput={(event) => {
					event.stopPropagation();
				}}
				onChange={(event) => {
					event.stopPropagation();
				}}
			>
				<Window.Content className={styles.windowFields}>
					<Field.Root error={error && translate(error)}>
						<Field.Label>{translate('editorAddress')}</Field.Label>
						<Field.Control>
							<Input
								autoFocus
								value={image.src}
								onValueChange={(next) => {
									change({ src: next });
									setError(null);
								}}
							/>
						</Field.Control>
						<Field.Error/>
					</Field.Root>
					{onUploadImage && (
						<div>
							<input ref={fileRef} type='file' accept='image/*' hidden onChange={handleFile}/>
							<Button
								disabled={isLoading}
								onClick={() => {
									fileRef.current?.click();
								}}
							>
								{translate('editorSelectFile')}
							</Button>
						</div>
					)}
					<Field.Root>
						<Field.Label>{translate('editorHint')}</Field.Label>
						<Field.Control>
							<Input
								value={image.hint}
								onValueChange={(hint) => {
									change({ hint });
								}}
							/>
						</Field.Control>
					</Field.Root>
					{(['width', 'height'] as const).map((side) => (
						<Field.Root key={side}>
							<Field.Label>{translate(side === 'width' ? 'editorWidth' : 'editorHeight')}</Field.Label>
							<Field.Control>
								<Input
									inputMode='numeric'
									allow={/\d/}
									value={image[side]}
									onValueChange={(next) => {
										change({ [side]: next });
									}}
								/>
							</Field.Control>
						</Field.Root>
					))}
					<Field.Root>
						<Field.Label>{translate('editorSize')}</Field.Label>
						<Field.Control>
							<DropDownList
								items={shares}
								value={share?.id ?? null}
								disabled={!natural}
								placeholder=''
								onValueChange={(id) => {
									if (natural) {
										change(scale(natural, id));
									}
								}}
							/>
						</Field.Control>
					</Field.Root>
				</Window.Content>
				<Window.Actions>
					<Button type='submit' variant={ButtonVariant.Primary} disabled={isLoading}>{translate('save')}</Button>
					<Button onClick={onClose}>{translate('cancel')}</Button>
				</Window.Actions>
			</form>
		</Window.Root>
	);
}
