import { useEffect, useState } from 'react';
import {
    DOC_HOST_EVENTS,
    IS_DARK_MODE_PARAM,
    IS_TOP_NAVBAR_PARAM,
} from '../configs/doc-configs';
import { subscribeToDocHostEvent } from './doc-host-events';

export interface EmbedConfig {
    isDarkMode: boolean | null;
    isTopNavbar: boolean;
}

type EmbedConfigKey = keyof EmbedConfig;

const parseBoolean = (value: string): boolean => value === 'true';

interface EmbedConfigParam<V> {
    param: string;
    parse: (value: string) => V;
    defaultValue: V;
}

type EmbedConfigSchema = {
    [K in EmbedConfigKey]: EmbedConfigParam<EmbedConfig[K]>;
};

const EMBED_CONFIG_SCHEMA: EmbedConfigSchema = {
    isDarkMode: {
        param: IS_DARK_MODE_PARAM,
        parse: parseBoolean,
        defaultValue: null,
    },
    isTopNavbar: {
        param: IS_TOP_NAVBAR_PARAM,
        parse: parseBoolean,
        defaultValue: false,
    },
};

const EMBED_CONFIG_KEYS = Object.keys(EMBED_CONFIG_SCHEMA) as EmbedConfigKey[];

const DEFAULT_EMBED_CONFIG: EmbedConfig = EMBED_CONFIG_KEYS.reduce(
    (config, key) => ({
        ...config,
        [key]: EMBED_CONFIG_SCHEMA[key].defaultValue,
    }),
    {} as EmbedConfig,
);

const getEmbedConfigFromUrl = (search: string): EmbedConfig =>
    EMBED_CONFIG_KEYS.reduce((config, key) => {
        const { param, parse } = EMBED_CONFIG_SCHEMA[key];
        const value = new URLSearchParams(search).get(param);
        return value === null ? config : { ...config, [key]: parse(value) };
    }, DEFAULT_EMBED_CONFIG);

let embedConfig: EmbedConfig | null = null;
const listeners = new Set<() => void>();

export const getEmbedConfig = (): EmbedConfig => {
    if (typeof window === 'undefined') return DEFAULT_EMBED_CONFIG;
    if (!embedConfig) {
        embedConfig = getEmbedConfigFromUrl(window.location.search);
    }
    return embedConfig;
};

const setEmbedConfig = (update: Partial<EmbedConfig>): void => {
    const current = getEmbedConfig();
    const next = { ...current, ...update };
    if (EMBED_CONFIG_KEYS.every((key) => next[key] === current[key])) return;
    embedConfig = next;
    listeners.forEach((listener) => listener());
};

if (typeof window !== 'undefined') {
    subscribeToDocHostEvent<EmbedConfig>(
        DOC_HOST_EVENTS.UPDATE_EMBED_CONFIG,
        setEmbedConfig,
    );
}

export const useEmbedConfig = (isEmbedded: boolean): EmbedConfig => {
    const [config, setConfig] = useState<EmbedConfig>(getEmbedConfig);

    useEffect(() => {
        const listener = () => setConfig(getEmbedConfig());
        listener();
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }, []);

    return isEmbedded ? config : DEFAULT_EMBED_CONFIG;
};
