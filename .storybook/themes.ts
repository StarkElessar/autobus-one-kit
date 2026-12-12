import probe from './themes/probe.css?inline';
import classic from '#styles/themes/classic.css?inline';

const themes = { classic, probe };

export type ThemeName = keyof typeof themes;

export const themeNames: readonly ThemeName[] = ['classic', 'probe'];

const styleId = 'autobus-theme';

/** Включает тему на всей странице. Стиль каждый раз встаёт последним: тема должна идти после tokens.css. */
export const applyTheme = (name: ThemeName): void => {
	const style = document.getElementById(styleId) ?? document.createElement('style');

	style.id = styleId;
	style.textContent = themes[name];
	document.head.append(style);
};
