/** Только для tsc: страница этот файл не подключает. Типы кита должны работать с настройками потребителя. */
import { Button, ButtonVariant } from '@stark/autobus-one-kit/button';
import { Icon } from '@stark/autobus-one-kit/icon';
import { trashIcon } from '@stark/autobus-one-kit/icons';
import { Input } from '@stark/autobus-one-kit/input';
import { type KitMessages, KitProvider } from '@stark/autobus-one-kit/kit-provider';
import { type ComponentProps, createRef } from 'react';

declare const Link: (props: ComponentProps<'a'> & { to: string }) => null;

const messages: KitMessages = { noData: { en: 'No data' } };
const anchorRef = createRef<HTMLAnchorElement>();

export const valid = (
	<KitProvider locale='en' messages={messages}>
		<Button variant={ButtonVariant.Primary} type='submit'>Сохранить</Button>
		<Button as='a' ref={anchorRef} href='/orders' icon={trashIcon}/>
		<Button as={Link} to='/orders'>Заказы</Button>
		<Icon icon={trashIcon}/>
		<Input allow={/\d/} maxLength={6}/>
	</KitProvider>
);

// @ts-expect-error нет такого ключа
export const wrongKey: KitMessages = { noDta: { en: 'No data' } };

// @ts-expect-error ссылке роутера нужен to
export const wrongProps = <Button as={Link}>Заказы</Button>;
