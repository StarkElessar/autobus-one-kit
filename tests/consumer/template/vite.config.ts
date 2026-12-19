import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Список всех модулей сборки и файлов, в которые они попали: по нему check.ts видит, что лишнего нет. */
const modulesReport: Plugin = {
	name: 'modules-report',
	generateBundle(_, bundle) {
		const modules = Object.values(bundle).flatMap((file) =>
			file.type === 'chunk' ? file.moduleIds.map((id) => ({ id, file: file.name })) : []);

		this.emitFile({ type: 'asset', fileName: 'modules.json', source: JSON.stringify(modules) });
	}
};

// optimizeDeps и dedupe не заданы намеренно: киту хватает одной настройки localsConvention
export default defineConfig({
	plugins: [react(), modulesReport],
	css: { modules: { localsConvention: 'camelCase' } }
});
