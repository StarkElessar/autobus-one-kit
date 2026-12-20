import styles from './tabs.module.scss';

import cn from 'classnames';
import {
	type ComponentProps,
	type ComponentPropsWithRef,
	createContext,
	type KeyboardEvent,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState
} from 'react';

import { Panel, ScrollStrip } from '#internal';
import { useControllableState } from '#internal/use-controllable-value';

type TabValue = string | number;

interface TabsContextValue {
	value: TabValue | null;
	onSelect: (value: TabValue) => void;
	/** Вкладку выбрали с клавиатуры, фокус должен остаться на ней. */
	keepFocus: (tab: HTMLElement) => void;
	getTabId: (value: TabValue | null) => string;
	getPanelId: (value: TabValue) => string;
	/** Вкладка, на которую заходит Tab, когда выбранная его принять не может. */
	entryId: string | null;
	/** Вкладка появилась, исчезла или сменила состояние: вход мог измениться. */
	updateEntry: (list: Element) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

const useTabs = (name: string) => {
	const tabs = useContext(TabsContext);

	if (!tabs) {
		throw new Error(`${name} работает только внутри Tabs.Root`);
	}

	return tabs;
};

const listSelector = '[role="tablist"]';

/** Доступные вкладки в том порядке, в каком их видит пользователь. */
const getTabs = (list: Element) => [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)')];

export interface TabsRootProps<T extends TabValue> extends Omit<ComponentPropsWithRef<'div'>, 'defaultValue' | 'dangerouslySetInnerHTML'> {
	/** Выбранная вкладка, `null` значит «никакая». Вместе с `onValueChange` выбором управляет страница. */
	value?: T | null | undefined;
	/** Начальная вкладка, если выбором управляет сам компонент. Сама первая не выбирается. */
	defaultValue?: T | null | undefined;
	/** Срабатывает, когда пользователь выбрал другую вкладку. */
	// NoInfer: без strictFunctionTypes TypeScript взял бы тип ещё и из setState
	onValueChange?: ((value: NoInfer<T>) => void) | undefined;
	/** `Tabs.List` и `Tabs.Panel`. */
	children?: ReactNode;
}

function TabsRoot<T extends TabValue>({
	value: ownValue,
	defaultValue = null,
	onValueChange,
	onBlur,
	className,
	children,
	...rest
}: TabsRootProps<T>) {
	const id = useId();
	const [entryId, setEntryId] = useState<string | null>(null);
	const keptRef = useRef<HTMLElement | null>(null);
	const [value, setValue] = useControllableState<T | null>({
		value: ownValue,
		defaultValue,
		// null ставит только страница, выбрать его нельзя
		onValueChange: onValueChange as ((value: T | null) => void) | undefined
	});

	const getKeptPanel = () => document.getElementById(keptRef.current?.getAttribute('aria-controls') ?? '');

	// поле с autoFocus в новой панели забирает фокус при отрисовке. Когда она случится, решает страница
	useLayoutEffect(
		() => {
			const tab = keptRef.current;

			keptRef.current = null;

			const panel = document.getElementById(tab?.getAttribute('aria-controls') ?? '');

			if (panel?.contains(document.activeElement)) {
				tab?.focus();
			}
		},
		[value]
	);

	return (
		<div
			{...rest}
			className={cn(styles.root, className)}
			onBlur={(event) => {
				// пока страница решала, человек ушёл в другое место: возвращать фокус уже не нужно
				if (event.target === keptRef.current && !getKeptPanel()?.contains(event.relatedTarget)) {
					keptRef.current = null;
				}

				onBlur?.(event);
			}}
		>
			<TabsContext
				value={{
					value,
					// значения вкладок страница пишет того же типа, что и value, контекст об этом не знает
					onSelect: (tab) => {
						keptRef.current = null;
						(setValue as (value: TabValue) => void)(tab);
					},
					keepFocus: (tab) => {
						keptRef.current = tab;
					},
					// в списке id пробел разделяет имена
					getTabId: (tab: TabValue | null) => `${id}-tab-${encodeURIComponent(String(tab))}`,
					getPanelId: (tab) => `${id}-panel-${encodeURIComponent(String(tab))}`,
					entryId,
					updateEntry: (list) => {
						const tabs = getTabs(list);

						setEntryId((tabs.find((tab) => tab.ariaSelected === 'true') ?? tabs[0])?.id ?? null);
					}
				}}
			>
				{children}
			</TabsContext>
		</div>
	);
}

export type TabsListProps = Omit<ComponentProps<'div'>, 'ref' | 'role'>;

/** Полоса с вкладками. */
function TabsList({ className, onKeyDown, ...rest }: TabsListProps) {
	const { keepFocus } = useTabs('Tabs.List');

	const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
		// с Alt и Ctrl стрелки листают историю и рабочие столы
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}

		const tabs = getTabs(event.currentTarget);
		const index = tabs.indexOf(event.target as HTMLButtonElement);
		const next = tabs[{
			ArrowLeft: (index <= 0 ? tabs.length : index) - 1,
			ArrowRight: (index + 1) % tabs.length,
			Home: 0,
			End: tabs.length - 1
		}[event.key] ?? -1];

		// фокус на чём-то другом, что страница положила в полосу
		if (index === -1 || !next) {
			return;
		}

		event.preventDefault();
		next.click();
		next.focus();
		keepFocus(next);
	};

	return (
		<ScrollStrip
			{...rest}
			role='tablist'
			className={cn(styles.list, className)}
			onKeyDown={(event) => {
				moveFocus(event);
				onKeyDown?.(event);
			}}
		/>
	);
}

export interface TabsTabProps extends Omit<ComponentProps<'button'>, 'ref' | 'type' | 'role' | 'value' | 'id'> {
	value: TabValue;
}

function TabsTab({
	value,
	disabled = false,
	className,
	onClick,
	...rest
}: TabsTabProps) {
	const ref = useRef<HTMLButtonElement>(null);
	const tabs = useTabs('Tabs.Tab');
	const { updateEntry } = tabs;
	const updateEntryRef = useRef(updateEntry);
	const isSelected = value === tabs.value;
	const id = tabs.getTabId(value);

	useEffect(() => {
		updateEntryRef.current = updateEntry;
	});

	useEffect(
		() => {
			const list = ref.current?.closest(listSelector);

			if (list) {
				updateEntryRef.current(list);
			}

			return () => {
				if (list) {
					updateEntryRef.current(list);
				}
			};
		},
		[id, isSelected, disabled]
	);

	return (
		<button
			{...rest}
			ref={ref}
			id={id}
			type='button'
			role='tab'
			disabled={disabled}
			aria-selected={isSelected}
			aria-controls={isSelected ? tabs.getPanelId(value) : undefined}
			tabIndex={(tabs.entryId ?? tabs.getTabId(tabs.value)) === id ? 0 : -1}
			className={cn(styles.tab, className)}
			onClick={(event) => {
				onClick?.(event);

				if (!event.defaultPrevented) {
					tabs.onSelect(value);
				}
			}}
		/>
	);
}

export interface TabsPanelProps extends Omit<ComponentProps<'div'>, 'ref' | 'role' | 'id' | 'tabIndex'> {
	/** Вкладка, чьё это содержимое. */
	value: TabValue;
	/**
	 * Прятать содержимое при уходе с вкладки, а не удалять. Для того, что дорого создавать заново:
	 * просмотр файла, таблица с прокруткой. Создаётся оно при первом открытии.
	 * @default false
	 */
	keepMounted?: boolean | undefined;
}

function TabsPanel({
	value,
	keepMounted = false,
	className,
	...rest
}: TabsPanelProps) {
	const tabs = useTabs('Tabs.Panel');

	return (
		<Panel
			{...rest}
			id={tabs.getPanelId(value)}
			role='tabpanel'
			aria-labelledby={tabs.getTabId(value)}
			className={cn(styles.panel, className)}
			isActive={value === tabs.value}
			keepMounted={keepMounted}
			focusWhenEmpty
			onFocusLost={() => {
				document.getElementById(tabs.getTabId(tabs.value))?.focus({ preventScroll: true });
			}}
		/>
	);
}

/** Вкладки. `Root` хранит выбор, `List` это полоса, `Tab` вкладка, `Panel` её содержимое. */
export const Tabs = {
	Root: TabsRoot,
	List: TabsList,
	Tab: TabsTab,
	Panel: TabsPanel
};
