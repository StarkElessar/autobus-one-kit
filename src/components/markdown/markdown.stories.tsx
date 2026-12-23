import type { Meta, StoryObj } from '@storybook/react-vite';

import { Markdown } from './index';

const fileText = `# Перенос расписания

Скрипт переносит рейсы из **старой** таблицы в *новую*. Подробности в [описании](https://example.test/docs).

## Порядок

1. Остановить приём заявок
2. Запустить перенос:
   - сначала рейсы
   - потом остановки
3. Проверить \`report.json\`

- [x] Копия базы
- [ ] Письмо водителям

> Повторный запуск ничего не портит.
>
> Уже перенесённое пропускается.

\`\`\`ts
const result = await moveSchedule({ from: 'old', to: 'new', dryRun: true, onProgress: (count) => console.log(count) });

report(result);
\`\`\`

| Рейс | Остановок | Готово |
| :--- | ---: | :---: |
| Минск, Гродно | 12 | да |
| Минск, Брест | 9 | нет |

---

### Если что-то пошло не так

Написать дежурному.`;

const meta = {
	component: Markdown,
	decorators: [(Story) => <div style={{ inlineSize: 520, maxInlineSize: '100%' }}><Story/></div>]
} satisfies Meta<typeof Markdown>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Base: Story = {
	args: { value: fileText }
};
