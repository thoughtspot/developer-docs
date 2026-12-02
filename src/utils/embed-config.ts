import { useState } from 'react';
import { DOC_HOST_EVENTS, IS_TOP_NAVBAR_PARAM } from '../configs/doc-configs';
import { useDocHostEventSubscription } from './doc-host-events';

export interface EmbedConfig {
    isTopNavbar: boolean;
}

export type EmbedConfigKey = keyof EmbedConfig;

export const parseBoolean = (value: string): boolean => value === 'true';

export const parseString = (value: string): string => value;

interface EmbedConfigParam<V> {
    param: string;
    parse: (value: string) => V;
    defaultValue: V;
}

type EmbedConfigSchema = {
    [K in EmbedConfigKey]: EmbedConfigParam<EmbedConfig[K]>;
};

export const EMBED_CONFIG_SCHEMA: EmbedConfigSchema = {
    isTopNavbar: {
        param: IS_TOP_NAVBAR_PARAM,
        parse: parseBoolean,
        defaultValue: false,
    },
};

const EMBED_CONFIG_KEYS = Object.keys(EMBED_CONFIG_SCHEMA) as EmbedConfigKey[];

export const DEFAULT_EMBED_CONFIG: EmbedConfig = EMBED_CONFIG_KEYS.reduce(
    (config, key) => ({
        ...config,
        [key]: EMBED_CONFIG_SCHEMA[key].defaultValue,
    }),
    {} as EmbedConfig,
);

export const getEmbedConfigFromUrl = (search: string): EmbedConfig => {
    if (typeof window === 'undefined') return DEFAULT_EMBED_CONFIG;
    const params = new URLSearchParams(search);
    return EMBED_CONFIG_KEYS.reduce((config, key) => {
        const { param, parse } = EMBED_CONFIG_SCHEMA[key];
        const value = params.get(param);
        return value === null ? config : { ...config, [key]: parse(value) };
    }, DEFAULT_EMBED_CONFIG);
};

export const useEmbedConfig = (
    search: string,
    isEmbedded: boolean,
): EmbedConfig => {
    const [config, setConfig] = useState<EmbedConfig>(() =>
        getEmbedConfigFromUrl(search),
    );

    useDocHostEventSubscription<EmbedConfig>(
        DOC_HOST_EVENTS.UPDATE_EMBED_CONFIG,
        (update) => setConfig((current) => ({ ...current, ...update })),
    );

    return isEmbedded ? config : DEFAULT_EMBED_CONFIG;
};
