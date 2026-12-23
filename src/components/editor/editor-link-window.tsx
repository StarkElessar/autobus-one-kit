import styles from './editor.module.scss';

import { type SubmitEvent, useState } from 'react';

import { Button, ButtonVariant } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { Field } from '#components/field';
import { Input } from '#components/input';
import { Window } from '#components/window';
import { useTranslate } from '#internal/kit-context';

import type { EditorLink } from './dom/set-link';

interface EditorLinkWindowProps {
	/** Без текста, если внутри картинка или оформление: заменить их текстом нельзя. */
	initial: EditorLink;
	/** `false`: такой адрес не подходит. */
	onSave: (link: EditorLink) => boolean;
	onClose: () => void;
}

/** Окно ссылки: адрес, текст, подсказка и новая вкладка. */
export function EditorLinkWindow({
	initial,
	onSave,
	onClose
}: EditorLinkWindowProps) {
	const translate = useTranslate();
	const [address, setAddress] = useState(initial.href);
	const [text, setText] = useState(initial.text ?? '');
	const [title, setTitle] = useState(initial.title);
	const [blank, setBlank] = useState(initial.blank);
	const [hasError, setHasError] = useState(false);

	const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();

		setHasError(!onSave({ href: address, text: initial.text === null ? null : text, title, blank }));
	};

	return (
		<Window.Root modal title={translate('editorLink')} width={420} onClose={onClose}>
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
					<Field.Root error={hasError ? translate('editorInvalidAddress') : ''}>
						<Field.Label>{translate('editorAddress')}</Field.Label>
						<Field.Control>
							<Input
								autoFocus
								value={address}
								onValueChange={(next) => {
									setAddress(next);
									setHasError(false);
								}}
							/>
						</Field.Control>
						<Field.Error/>
					</Field.Root>
					{initial.text !== null && (
						<Field.Root>
							<Field.Label>{translate('editorText')}</Field.Label>
							<Field.Control>
								<Input value={text} onValueChange={setText}/>
							</Field.Control>
						</Field.Root>
					)}
					<Field.Root>
						<Field.Label>{translate('editorHint')}</Field.Label>
						<Field.Control>
							<Input value={title} onValueChange={setTitle}/>
						</Field.Control>
					</Field.Root>
					<Checkbox checked={blank} onCheckedChange={setBlank}>
						{translate('editorOpenInNewTab')}
					</Checkbox>
				</Window.Content>
				<Window.Actions>
					<Button type='submit' variant={ButtonVariant.Primary}>{translate('save')}</Button>
					<Button onClick={onClose}>{translate('cancel')}</Button>
				</Window.Actions>
			</form>
		</Window.Root>
	);
}
