import { useEffect, useRef } from 'react';
import { DOC_HOST_EVENTS } from '../configs/doc-configs';

export type DocHostEventType = typeof DOC_HOST_EVENTS[keyof typeof DOC_HOST_EVENTS];

export const useDocHostEventSubscription = <T>(
    type: DocHostEventType,
    handler: (data: Partial<T>) => void,
): void => {
    const handlerRef = useRef(handler);
    handlerRef.current = handler;

    useEffect(() => {
        const listener = (e: MessageEvent) => {
            if (e.data?.type !== type) return;
            handlerRef.current((e.data?.data || {}) as Partial<T>);
        };
        window.addEventListener('message', listener);
        return () => window.removeEventListener('message', listener);
    }, [type]);
};
