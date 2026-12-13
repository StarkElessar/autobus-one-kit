import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Список всех модулей сборки: по нему check.ts видит, что лишнего не попало. */
const modulesReport: Plugin = {
	name: 'modules-report',
	generateBundle(_, bundle) {
		const modules = Object.values(bundle).flatMap((file) => file.type === 'chunk' ? file.moduleIds : []);

		this.emitFile({ type: 'asset', fileName: 'modules.json', source: JSON.stringify(modules) });
	}
};

// optimizeDeps и dedupe не заданы намеренно: киту хватает одной настройки localsConvention
export default defineConfig({
	plugins: [react(), modulesReport],
	css: { modules: { localsConvention: 'camelCase' } }
});
