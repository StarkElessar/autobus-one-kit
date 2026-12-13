import { resolve } from 'node:path';

import { defineConfig, mergeConfig } from 'vite';

import viteConfig from '../vite.config.ts';

export default mergeConfig(viteConfig, defineConfig({
	root: import.meta.dirname,
	// исходники кита лежат выше папки стенда
	server: { fs: { allow: [resolve(import.meta.dirname, '..')] } }
}));
