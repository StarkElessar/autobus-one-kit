/** Дольше без передышки работать нельзя: страница перестаёт отвечать. */
const maxWork = 30;

/** Отдаёт браузеру управление. Таймер не подходит: в фоновой вкладке он срабатывает раз в секунду. */
const yieldToBrowser = () => new Promise<void>((resolve) => {
	const { port1, port2 } = new MessageChannel();

	port1.onmessage = () => {
		port1.close();
		resolve();
	};
	port2.postMessage(null);
});

/** Передышки для долгой работы: вызывайте как можно чаще, сама она случится только вовремя. */
export const createPause = () => {
	let start = performance.now();

	return async () => {
		if (performance.now() - start > maxWork) {
			await yieldToBrowser();
			start = performance.now();
		}
	};
};
