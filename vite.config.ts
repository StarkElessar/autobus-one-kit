import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Общая настройка для Storybook и тестов. У потребителя должно быть такое же значение localsConvention.
export default defineConfig({
	plugins: [react()],
	css: {
		modules: { localsConvention: 'camelCase' }
	}
});
