import {
    HIDE_SPOTTER_CODE_PARAM,
    IS_DARK_MODE_PARAM,
    IS_TOP_NAVBAR_PARAM,
} from '../configs/doc-configs';

export interface EmbedConfig {
    isDarkMode: boolean | null;
    isTopNavbar: boolean;
    hideSpotterCode: boolean;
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
    hideSpotterCode: {
        param: HIDE_SPOTTER_CODE_PARAM,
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

export const getEmbedConfig = (): EmbedConfig =>
    typeof window === 'undefined'
        ? DEFAULT_EMBED_CONFIG
        : getEmbedConfigFromUrl(window.location.search);
