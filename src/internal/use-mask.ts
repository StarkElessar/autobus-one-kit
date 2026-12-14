import type { MaskitoOptions } from '@maskito/core';
import { useMaskito } from '@maskito/react';
import type { RefCallback } from 'react';

export type Mask = MaskitoOptions;

/**
 * Единственное место, где подключён Maskito. Ref ставится на рамку, поле внутри Maskito находит сам.
 * Объект маски держать стабильным: новый подключает Maskito заново, и отмена забывает прошлое.
 */
export function useMask(mask: Mask | null): RefCallback<HTMLElement> | null {
	const ref = useMaskito({ options: mask });

	// с ref поле рисуется ещё раз после появления, без маски это лишнее
	return mask && ref;
}
