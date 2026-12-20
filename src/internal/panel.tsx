import { Activity, type ComponentPropsWithRef, type RefObject, useContext, useLayoutEffect, useRef, useState } from 'react';

import { HiddenContext } from './hidden-context';

const focusableSelector = [
	'a[href]',
	'button:not(:disabled)',
	'input:not(:disabled)',
	'select:not(:disabled)',
	'textarea:not(:disabled)',
	'[tabindex]'
].map((selector) => `${selector}:not([tabindex="-1"])`).join();

interface PanelBodyProps extends Omit<ComponentPropsWithRef<'div'>, 'ref'> {
	/** Панель, с которой вместе исчез фокус. */
	lostRef: RefObject<HTMLElement | null>;
	/** Принимать фокус самой, если внутри его принять некому. */
	focusWhenEmpty?: boolean | undefined;
}

function PanelBody({
	lostRef,
	focusWhenEmpty = false,
	onFocus,
	onBlur,
	...rest
}: PanelBodyProps) {
	const ref = useRef<HTMLDivElement>(null);
	/** Фокус внутри или в окне, открытом отсюда: события React доходят и из него. */
	const hasFocusRef = useRef(false);
	const [isEmpty, setIsEmpty] = useState(false);

	useLayoutEffect(
		() => {
			const panel = ref.current;

			return () => {
				// окно закроется следом и вернёт фокус сюда, а панели уже не будет
				if (hasFocusRef.current || panel?.contains(document.activeElement)) {
					lostRef.current = panel;
				}
			};
		},
		[lostRef]
	);

	useLayoutEffect(
		() => {
			const panel = ref.current;

			if (!panel || !focusWhenEmpty) {
				return;
			}

			const check = () => {
				setIsEmpty([...panel.querySelectorAll(focusableSelector)].every((element) => !element.checkVisibility()));
			};

			const observer = new MutationObserver(check);

			check();
			observer.observe(panel, { childList: true, subtree: true, attributeFilter: ['disabled', 'hidden'] });

			return () => {
				observer.disconnect();
			};
		},
		[focusWhenEmpty]
	);

	return (
		<div
			{...rest}
			ref={ref}
			tabIndex={isEmpty ? 0 : undefined}
			onFocus={(event) => {
				hasFocusRef.current = true;
				onFocus?.(event);
			}}
			onBlur={(event) => {
				hasFocusRef.current = false;
				onBlur?.(event);
			}}
		/>
	);
}

interface PanelProps extends Omit<PanelBodyProps, 'lostRef'> {
	isActive: boolean;
	/** Прятать закрытое содержимое, а не удалять. Создаётся оно всё равно при первом открытии. */
	keepMounted: boolean;
	/** Панель закрыла страница, а фокус был внутри. */
	onFocusLost: () => void;
}

/** Содержимое вкладки или сворачиваемого блока. Закрытое удалено или спрятано. */
export function Panel({
	isActive,
	keepMounted,
	onFocusLost,
	...rest
}: PanelProps) {
	const lostRef = useRef<HTMLElement>(null);
	const outerHiddenCount = useContext(HiddenContext);
	const [hiddenCount, setHiddenCount] = useState(0);
	const [wasActive, setWasActive] = useState(isActive);
	const [isCreated, setIsCreated] = useState(isActive);

	if (isActive !== wasActive) {
		setWasActive(isActive);
		setIsCreated(true);
		setHiddenCount(isActive ? hiddenCount : hiddenCount + 1);
	}

	const body = <PanelBody {...rest} lostRef={lostRef}/>;

	// StrictMode снимает эффекты и у открытой панели, поэтому решаем здесь, а не там
	useLayoutEffect(() => {
		const lost = lostRef.current;

		lostRef.current = null;

		// фокус мог уже уйти в поле с autoFocus на новом месте
		if (lost && !isActive && (document.activeElement === document.body || lost.contains(document.activeElement))) {
			onFocusLost();
		}
	});

	if (!keepMounted) {
		return isActive && body;
	}

	return isCreated && (
		<Activity mode={isActive ? 'visible' : 'hidden'}>
			<HiddenContext value={outerHiddenCount + hiddenCount}>{body}</HiddenContext>
		</Activity>
	);
}
