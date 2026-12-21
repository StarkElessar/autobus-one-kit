import styles from './editing.module.scss';

import { type ReactNode, useEffect, useState } from 'react';

import { Button, ButtonVariant } from '#components/button';
import { showConfirm } from '#components/dialog';
import { Form, type FormApi, FormMessage, useForm } from '#components/form';
import { Window } from '#components/window';
import { useTranslate } from '#internal/kit-context';

import { type GridRowForm, gridRowFormParts, type RowInfo, type RowSession } from './use-grid-row-form';

export interface GridRowWindowProps<R, F> {
	form: GridRowForm<R, F>;
	title: ReactNode | ((info: RowInfo<R>) => ReactNode);
	/**
	 * Ширина в пикселях.
	 * @default 600
	 */
	width?: number | undefined;
	/** Поля формы: `FormField` с этой формой. */
	children: (form: FormApi<F>, info: RowInfo<R>) => ReactNode;
}

interface SessionProps<R, F> extends GridRowWindowProps<R, F> {
	session: RowSession<R, F>;
}

type Loading<F> = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; values: F };

const messageOf = (error: unknown) => error instanceof Error ? error.message : '';

/** Окно с формой: значения уже есть. */
function RowFormWindow<R, F extends object>({
	form: rowForm,
	session: { info },
	initial,
	title,
	width,
	children
}: SessionProps<R, F> & { initial: F }) {
	const translate = useTranslate();
	const { options } = rowForm[gridRowFormParts];
	const form = useForm<F>({
		initial,
		required: options.required,
		validate: options.validate,
		onSave: async (values) => {
			await options.onSave(values, info);
			rowForm.close();
		}
	});

	const requestClose = async () => {
		if (form.isSaving) {
			return;
		}

		if (form.checkChanged() && !await showConfirm({ title: translate('closeWithoutSaving') })) {
			return;
		}

		rowForm.close();
	};

	return (
		<Window.Root
			modal
			title={typeof title === 'function' ? title(info) : title}
			width={width}
			onClose={() => {
				void requestClose();
			}}
		>
			<Form form={form}>
				<Window.Content className={styles.windowFields}>{children(form, info)}</Window.Content>
				<FormMessage form={form} className={styles.windowMessage}/>
				<Window.Actions>
					<Button type='submit' variant={ButtonVariant.Primary}>{translate('save')}</Button>
					<Button
						onClick={() => {
							void requestClose();
						}}
					>
						{translate('cancel')}
					</Button>
				</Window.Actions>
			</Form>
		</Window.Root>
	);
}

/** Одно открытие окна: загружает значения и показывает форму. */
function RowSessionWindow<R, F extends object>(props: SessionProps<R, F>) {
	const { form: rowForm, session: { info, source }, title, width } = props;
	const translate = useTranslate();
	const [loading, setLoading] = useState<Loading<F>>(() => {
		if ('values' in source) {
			return { status: 'ready', values: source.values };
		}

		return 'error' in source ? { status: 'failed', message: messageOf(source.error) } : { status: 'loading' };
	});

	// закрытое окно размонтировано: его запоздалый ответ ничего не поменяет
	useEffect(
		() => {
			if ('promise' in source) {
				source.promise.then(
					(values) => {
						setLoading({ status: 'ready', values });
					},
					(error: unknown) => {
						setLoading({ status: 'failed', message: messageOf(error) });
					}
				);
			}
		},
		[source]
	);

	if (loading.status === 'ready') {
		return <RowFormWindow {...props} initial={loading.values}/>;
	}

	return (
		<Window.Root
			modal
			title={typeof title === 'function' ? title(info) : title}
			width={width}
			onClose={rowForm.close}
		>
			<Window.Content className={styles.windowState}>
				{loading.status === 'loading'
					? <span role='status' aria-label={translate('loading')} className={styles.windowLoader}/>
					: <div>{loading.message || translate('loadFailed')}</div>}
			</Window.Content>
			<Window.Actions>
				{loading.status === 'failed' && (
					<Button
						onClick={() => {
							if (!info.isNew) {
								rowForm.open(info.row);
							}
						}}
					>
						{translate('retry')}
					</Button>
				)}
				<Button variant={ButtonVariant.Primary} disabled>{translate('save')}</Button>
				<Button onClick={rowForm.close}>{translate('cancel')}</Button>
			</Window.Actions>
		</Window.Root>
	);
}

/** Модальное окно правки строки из `useGridRowForm`. Есть на странице, только пока открыто. */
export function GridRowWindow<R, F extends object>(props: GridRowWindowProps<R, F>) {
	const { session } = props.form[gridRowFormParts];

	return session && <RowSessionWindow key={session.key} {...props} session={session}/>;
}
