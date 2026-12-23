import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, screen } from 'storybook/test';

import { Button, ButtonVariant } from '#components/button';
import { Checkbox } from '#components/checkbox';
import { Form, FormField, FormMessage, useForm } from '#components/form';
import { Input } from '#components/input';
import { Window } from '#components/window';
import { sparklesIcon } from '#icons';

import { basicEditorTools, Editor, EditorButton, useEditor } from './index';

const imageSource = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

const contentHtml = '<h2>План поездки</h2><ul><li>Собрать вещи</li><li>Проверить билеты</li></ul>'
	+ '<ol><li>Встреча у входа</li><li>Обзорная прогулка</li></ol>'
	+ '<table><tbody><tr><th>День</th><th>Место</th></tr><tr><td>Первый</td><td>Набережная</td></tr></tbody></table>'
	+ '<p><a href="https://example.test/route">Маршрут</a></p>'
	+ '<p><strong>Важно:</strong> <em>билеты</em> <u>без возврата</u>, <span style="color: #ed1c24">срочно</span></p>';

const delay = (time: number) => new Promise((resolve) => {
	setTimeout(resolve, time);
});

/** Свой набор кнопок и элемент страницы между ними. */
function OwnToolsEditor() {
	return (
		<Editor
			defaultValue='<p>Участники: Анна, Борис, Вера</p>'
			tools={[
				'bold',
				<Button key='helper'>Помощник</Button>,
				'foreColor',
				'link'
			]}
		/>
	);
}

interface TaskValues {
	note: string;
}

/** Обязательное поле формы: клик по «Сохранить» ведёт в текст редактора. */
function TaskForm() {
	const form = useForm<TaskValues>({
		initial: { note: '' },
		required: () => ['note'],
		onSave: () => undefined
	});

	return (
		<Form form={form} style={{ display: 'grid', gap: 8, inlineSize: 520, maxInlineSize: '100%' }}>
			<FormField form={form} name='note' label='Комментарий'>{(field) => <Editor {...field}/>}</FormField>
			<FormMessage form={form}/>
			<Button type='submit' variant={ButtonVariant.Primary}>Сохранить</Button>
		</Form>
	);
}

/** Ctrl+Enter отправляет комментарий, список отправленного ниже. */
function CommentFormView() {
	const [text, setText] = useState('');
	const [sent, setSent] = useState<string[]>([]);

	return (
		<div style={{ display: 'grid', gap: 12, inlineSize: 520, maxInlineSize: '100%' }}>
			<Editor
				value={text}
				onValueChange={setText}
				aria-label='Комментарий'
				placeholder='Комментарий'
				onKeyDown={(event) => {
					if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey)) {
						return;
					}

					event.preventDefault();

					if (text.trim() !== '') {
						setSent([...sent, text]);
						setText('');
					}
				}}
			/>
			{sent.length > 0 && (
				<ul>
					{sent.map((item, index) => (
						<li key={`${String(index)}:${item}`}>{item.replace(/<[^>]*>/g, '')}</li>
					))}
				</ul>
			)}
		</div>
	);
}

/** Так отвечал бы сервер: из заметки и просьбы получается готовый текст. */
const askAssistant = async (html: string, request: string) => {
	await delay(300);

	return `<h3>Задача</h3>${html}<h3>Что сделать</h3><ul><li>${request.replace(/[&<]/g, '')}</li><li>Проверить результат</li></ul>`;
};

/** Инструмент страницы: берёт текст редактора, даёт поправить его в окне и заменяет целиком. Черновик живёт, пока открыта страница. */
function AssistantTool() {
	const editor = useEditor();
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState('');
	const [request, setRequest] = useState('');
	const [isWaiting, setIsWaiting] = useState(false);

	const close = () => {
		setIsOpen(false);
	};

	const ask = async () => {
		setIsWaiting(true);
		setDraft(await askAssistant(draft, request));
		setRequest('');
		setIsWaiting(false);
	};

	return (
		<>
			<EditorButton
				icon={sparklesIcon}
				style={{ borderRadius: 15 }}
				onClick={() => {
					setDraft((last) => last || editor.getHtml());
					setIsOpen(true);
				}}
			>
				AI-ассистент
			</EditorButton>
			{isOpen && (
				<Window.Root modal title='AI-ассистент' width={560} onClose={close}>
					<Window.Content style={{ display: 'grid', gap: 12 }}>
						<Editor value={draft} onValueChange={setDraft} aria-label='Черновик' readOnly={isWaiting}/>
						<div style={{ display: 'flex', gap: 8 }}>
							<Input
								aria-label='Просьба'
								placeholder='Что сделать с текстом'
								value={request}
								onValueChange={setRequest}
								style={{ flex: 1 }}
							/>
							<Button disabled={isWaiting || request.trim() === ''} onClick={() => void ask()}>Спросить</Button>
						</div>
					</Window.Content>
					<Window.Actions>
						<Button
							variant={ButtonVariant.Primary}
							disabled={isWaiting || draft === ''}
							onClick={() => {
								editor.setHtml(draft);
								setDraft('');
								close();
							}}
						>
							Сохранить
						</Button>
						<Button onClick={close}>Отмена</Button>
					</Window.Actions>
				</Window.Root>
			)}
		</>
	);
}

/** Комментарий с помощником и флажком на панели. Флажок это обычное состояние страницы: он уходит вместе с текстом. */
function AgentCommentView() {
	const [text, setText] = useState('<p>Не сохраняется фильтр</p>');
	const [toAgent, setToAgent] = useState(false);
	const [sent, setSent] = useState<{ text: string; toAgent: boolean } | null>(null);

	return (
		<div style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
			<Editor
				value={text}
				onValueChange={setText}
				aria-label='Комментарий'
				style={{ inlineSize: '100%' }}
				tools={[
					...basicEditorTools,
					<AssistantTool key='assistant'/>,
					<Checkbox key='agent' checked={toAgent} onCheckedChange={setToAgent}>Отправить агенту</Checkbox>
				]}
			/>
			<Button
				variant={ButtonVariant.Primary}
				disabled={text === ''}
				onClick={() => {
					setSent({ text, toAgent });
					setText('');
					setToAgent(false);
				}}
			>
				Отправить
			</Button>
			{sent && <output>{`Ушло ${sent.toAgent ? 'агенту' : 'без агента'}: ${sent.text}`}</output>}
		</div>
	);
}

const uploadImage = async (_file: File) => {
	await delay(300);

	return imageSource;
};

const meta = {
	component: Editor,
	args: { onValueChange: fn() },
	decorators: [(Story) => <div style={{ inlineSize: 520, maxInlineSize: '100%' }}><Story/></div>]
} satisfies Meta<typeof Editor>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { defaultValue: '<p>Встретить группу у входа</p>' }
};

const programHtml = '<h2 style="text-align: center">Программа тура</h2>'
	+ '<p><span style="font-family: Georgia; font-size: 18px">Сбор в 8:00</span>, площадка <s>№ 1</s> № 2, 15 м<sup>2</sup></p>'
	+ '<table style="width: 100%"><tbody><tr><th>День</th><th>Место</th><th>Время</th></tr>'
	+ '<tr><td>Первый</td><td>Набережная</td><td>10:00</td></tr>'
	+ '<tr><td>Второй</td><td>Музей</td><td>12:00</td></tr></tbody></table>'
	+ '<blockquote>Билеты у водителя</blockquote>';

export const Full: Story = {
	args: { tools: 'full', height: 320, defaultValue: programHtml }
};

export const Quotes: Story = {
	args: {
		tools: 'full',
		height: 200,
		defaultValue: '<p>Пишет клиент:</p><blockquote>Автобус нужен к восьми утра, багажа много</blockquote>'
			+ '<blockquote>Обратно едем в воскресенье</blockquote><p>Подобрать другую машину</p>'
	}
};

export const NewTable: Story = {
	parameters: { screenshot: { play: true } },
	args: { tools: 'full', defaultValue: '<p>Расписание</p>' },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Таблица' }));
		await userEvent.hover(await screen.findByRole('gridcell', { name: '4 × 3' }));
		await expect(screen.getByText('4 × 3')).toBeVisible();
	}
};

export const TableMenu: Story = {
	parameters: { screenshot: { play: true } },
	args: { tools: 'full', height: 320, defaultValue: programHtml },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Музей'));
		await userEvent.click(canvas.getByRole('button', { name: 'Таблица' }));
		await expect(await screen.findByRole('menuitem', { name: 'Строка ниже' })).toBeVisible();
	}
};

export const FormatMenu: Story = {
	parameters: { screenshot: { play: true } },
	args: { tools: 'full', height: 320, defaultValue: programHtml },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByText('Программа тура'));
		await userEvent.click(canvas.getByRole('button', { name: 'Формат' }));
		await expect(await screen.findByRole('menuitem', { name: 'Заголовок 2' })).toHaveAttribute('aria-current', 'true');
	}
};

export const OwnTools: Story = {
	render: () => <OwnToolsEditor/>
};

export const AssistantAndAgent: Story = {
	render: () => <AgentCommentView/>,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'AI-ассистент' }));
		await userEvent.type(await screen.findByRole('textbox', { name: 'Просьба' }), 'Починить фильтр');
		await userEvent.click(screen.getByRole('button', { name: 'Спросить' }));
		await expect(await screen.findByText('Починить фильтр')).toBeVisible();
		await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
		await expect(canvas.getByRole('textbox', { name: 'Комментарий' })).toHaveTextContent('Проверить результат');
		await userEvent.click(canvas.getByRole('checkbox', { name: 'Отправить агенту' }));
	}
};

export const Content: Story = {
	args: { defaultValue: contentHtml }
};

export const Placeholder: Story = {
	args: { placeholder: 'Напишите заметку' }
};

export const ReadOnly: Story = {
	args: { readOnly: true, defaultValue: '<p>Текст для чтения со <a href="https://example.test/">ссылкой</a></p>' }
};

export const Disabled: Story = {
	args: { disabled: true, defaultValue: '<p>Недоступный текст</p>' }
};

export const Invalid: Story = {
	args: { invalid: true, defaultValue: '<p>Текст с ошибкой</p>' }
};

export const InField: Story = {
	render: () => <TaskForm/>,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Сохранить' }));
		await expect(await canvas.findByText('Заполните поле')).toBeVisible();
		await expect(canvas.getByRole('textbox', { name: 'Комментарий' })).toHaveFocus();
	}
};

export const HtmlMode: Story = {
	args: { defaultValue: '<p>Проверить текст</p>' },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'HTML' }));
		await expect(canvas.getByRole('textbox', { name: 'HTML' })).toHaveValue('<p>Проверить текст</p>');
		await expect(canvas.getByRole('button', { name: 'HTML' })).toHaveAttribute('aria-pressed', 'true');
	}
};

export const MarkdownMode: Story = {
	parameters: { screenshot: { play: true } },
	args: {
		height: 260,
		defaultValue: `<h2>План поездки</h2><p><strong>Сбор</strong> в 8:00, <span style="color: #ed1c24">не опаздывать</span></p>
<ul><li>Собрать вещи</li><li>Проверить билеты</li></ul>`
	},
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: 'Markdown' }));
		await expect(canvas.getByRole('textbox', { name: 'Markdown' })).toHaveValue([
			'## План поездки',
			'**Сбор** в 8:00, <span style="color: #ed1c24">не опаздывать</span>',
			'- Собрать вещи\n- Проверить билеты'
		].join('\n\n'));
	}
};

export const MarkdownValue: Story = {
	args: { valueFormat: 'markdown', defaultValue: '## План\n\n- [x] Билеты\n- [ ] Гостиница\n\nКоманда `pnpm test`, *срочно*' }
};

export const LinkWindow: Story = {
	args: { defaultValue: '<p>Открыть страницу</p>' },
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('textbox'));
		await userEvent.keyboard('{Control>}a{/Control}');
		await userEvent.click(canvas.getByRole('button', { name: 'Ссылка' }));
		await expect(await screen.findByLabelText('Адрес')).toBeVisible();
	}
};

export const CommentForm: Story = {
	render: () => <CommentFormView/>,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('textbox', { name: 'Комментарий' }));
		await userEvent.keyboard('Проверить список');
		await userEvent.keyboard('{Control>}{Enter}{/Control}');
		await expect(await canvas.findByText('Проверить список')).toBeVisible();
	}
};

export const UploadImage: Story = {
	args: { onUploadImage: uploadImage, defaultValue: '<p>Карточка товара</p>' }
};
