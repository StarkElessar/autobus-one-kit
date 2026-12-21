import styles from './form.module.scss';

import { type ReactNode, useContext, useLayoutEffect } from 'react';

import { Field, type FieldRootProps } from '#components/field';
import { FieldContext } from '#internal/field-context';

import { formParts } from './form-parts';
import type { FormApi } from './use-form';

/** Что `FormField` даёт контролу. Флажку их передают как `checked` и `onCheckedChange`. */
export interface FieldValue<V> {
	value: V;
	onValueChange: (value: V) => void;
}

export interface FormFieldProps<T, K extends keyof T & string> {
	form: FormApi<T>;
	name: K;
	label?: ReactNode | undefined;
	labelColumns?: FieldRootProps['labelColumns'];
	className?: string | undefined;
	children: (field: FieldValue<T[K]>) => ReactNode;
}

interface ControlErrorProbeProps {
	name: string;
	report: (name: string, error: string) => void;
}

/** Передаёт форме ошибку, которую нашёл сам контрол: её знает только `Field.Root`. */
function ControlErrorProbe({ name, report }: ControlErrorProbeProps) {
	const error = useContext(FieldContext)?.controlError ?? '';

	useLayoutEffect(
		() => {
			report(name, error);
		},
		[report, name, error]
	);

	useLayoutEffect(
		() => () => {
			report(name, '');
		},
		[report, name]
	);

	return null;
}

/** Строка формы по имени поля: подпись, звёздочка обязательного и ошибка подключаются сами. */
export function FormField<T, K extends keyof T & string>({
	form,
	name,
	label,
	labelColumns,
	className,
	children
}: FormFieldProps<T, K>) {
	const parts = form[formParts];
	const { register } = parts;
	const error = parts.errorOf(name);

	const field: FieldValue<T[K]> = {
		value: form.values[name],
		onValueChange: (value) => {
			form.change({ [name]: value } as unknown as Partial<T>);
		}
	};

	useLayoutEffect(
		() => register(name),
		[register, name]
	);

	return (
		<Field.Root
			className={className}
			error={error}
			required={parts.isRequired(name)}
			labelColumns={labelColumns}
			data-form={parts.id}
			data-invalid={Boolean(error) || parts.hasControlError(name) || undefined}
		>
			{label !== undefined && <Field.Label>{label}</Field.Label>}
			<Field.Control>{children(field)}</Field.Control>
			<Field.Error className={styles.fieldError}/>
			<ControlErrorProbe name={name} report={parts.reportControlError}/>
		</Field.Root>
	);
}
