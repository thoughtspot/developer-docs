import React, { useState, useEffect, FC } from 'react';
// eslint-disable-next-line import/no-extraneous-dependencies
import Modal from 'react-modal';
// eslint-disable-next-line import/no-extraneous-dependencies
import { graphql, navigate } from 'gatsby';
// eslint-disable-next-line import/no-extraneous-dependencies
import { useResizeDetector } from 'react-resize-detector';
import algoliasearch from 'algoliasearch';
import _ from 'lodash';
// eslint-disable-next-line import/no-extraneous-dependencies
import { BiSearch } from '@react-icons/all-files/bi/BiSearch';
import { Analytics } from '@vercel/analytics/react';
import { Seo } from '../Seo';
import { queryStringParser, isPublicSite } from '../../utils/app-utils';
import { useRadianceTheme } from '../../utils/radiance';
import { EmbedConfig, getEmbedConfig } from '../../utils/embed-config';
import { passThroughHandler, fetchChild, getPageIdFromHref } from '../../utils/doc-utils';
import Header from '../Header';
import SecondaryHeader, { DocCategory, CATEGORY_PAGEIDS, CATEGORY_NAV_ID } from '../SecondaryHeader';
import LeftSidebar from '../LeftSidebar';
import Docmap from '../Docmap';
import Document from '../Document';
import Search from '../Search';
import '../../assets/styles/index.scss';
import '../../assets/styles/radiance-home.css';
import '../../assets/styles/top-navbar.scss';
import { getAlgoliaIndex } from '../../configs/algolia-search-config';
import RenderPlayGround from './playGround/RESTAPI';
import GraphQLPlayGround from './playGround/GraphQL';
import { AskDocs } from './askDocs';
import AnnouncementBanner from '../AnnouncementBanner';
import {
    TS_HOST_PARAM,
    TS_ORIGIN_PARAM,
    TS_PAGE_ID_PARAM,
    NAV_PREFIX,
    PREVIEW_PREFIX,
    NOT_FOUND_PAGE_ID,
    DEFAULT_HOST,
    DEFAULT_PREVIEW_HOST,
    DEFAULT_APP_ROOT,
    HOME_PAGE_ID,
    HOME_ANNOUNCEMENT_BANNER,
    CUSTOM_PAGE_ID,
    BUILD_ENVS,
    VERSION_DROPDOWN,
    DOC_HOST_EVENTS,
} from '../../configs/doc-configs';
import {
    LEFT_NAV_WIDTH_DESKTOP,
    MAX_TABLET_RESOLUTION,
    LEFT_NAV_WIDTH_TABLET,
    MAX_MOBILE_RESOLUTION,
    MAX_CONTENT_WIDTH_DESKTOP,
    MAIN_HEIGHT_WITHOUT_DOC_CONTENT,
} from '../../constants/uiConstants';
import t from '../../utils/lang-utils';
import { getHTMLFromComponent } from '../../utils/react-utils';
import VersionIframe from '../VersionIframe';

// Key of the merged nav-in-product-help.adoc entry in processedNavMap (pageid minus 'nav-' prefix).
// Not a real DocCategory/tab — used only to pick the left sidebar content when embedded in-product.
const IN_PRODUCT_NAV_KEY = 'in-product-help';
// Key of nav-sdk-reference.adoc in processedNavMap; also the 'sdk-reference' DocCategory.
const SDK_REFERENCE_NAV_KEY = 'sdk-reference';

// Session key remembering which sidebar category the visitor was last in. Pages like the
// changelogs are listed in several category navs, and every in-site navigation is a full page
// reload, so this is how the next page knows which sidebar the link was clicked from.
const ACTIVE_CATEGORY_STORAGE_KEY = 'docsActiveCategory';

/* The sidebar category the visitor was in on the page they just came from, or null when the
 * page was opened directly (typed URL, bookmark, search engine, other site). Only trusted for a
 * same-origin referrer, so a direct visit keeps the default category for the page. */
const readPreviousCategory = (): DocCategory | null => {
    if (typeof window === 'undefined') return null;
    try {
        if (!document.referrer) return null;
        if (new URL(document.referrer).origin !== window.location.origin) return null;
        return window.sessionStorage.getItem(ACTIVE_CATEGORY_STORAGE_KEY) as DocCategory | null;
    } catch (e) {
        return null;
    }
};

const DevDocTemplate: FC<DevDocTemplateProps> = (props) => {
    const {
        data,
        location,
        pageContext: { namePageIdMap, navMap = {} },
    } = props;
    const isBrowser = () => typeof window !== 'undefined';

    const { curPageNode, navNode } = data;

    const isHomePage = curPageNode?.pageAttributes?.pageid === HOME_PAGE_ID;

    const { width, ref } = useResizeDetector();
    const [params, setParams] = useState({
        [TS_HOST_PARAM]: DEFAULT_HOST,
        [TS_ORIGIN_PARAM]: '',
        [TS_PAGE_ID_PARAM]: curPageNode.pageAttributes.pageid,
        [NAV_PREFIX]: process.env.BUILD_ENV === BUILD_ENVS.LOCAL ? '' : '/docs',
        [PREVIEW_PREFIX]: `${DEFAULT_PREVIEW_HOST}/#${DEFAULT_APP_ROOT}`,
    });
    const [docTitle, setDocTitle] = useState(
        curPageNode.document.title || curPageNode.pageAttributes.title || '',
    );
    const [docContent, setDocContent] = useState(
        passThroughHandler(curPageNode.html, { ...params, ...namePageIdMap }) ||
            '',
    );
    const [navTitle, setNavTitle] = useState(
        navNode.pageAttributes.title || '',
    );
    const [docDescription, setDocDescription] = useState(
        curPageNode.document.description ||
            curPageNode.pageAttributes.description ||
            '',
    );

    const initialNavContentData = passThroughHandler(navNode.html, params);
    const [navContent, setNavContent] = useState(initialNavContentData || '');
    // breadcrumsData is derived after processedNavMap is built (see useMemo below)
    const [activeCategory, setActiveCategory] = useState<DocCategory>('guides');
    // Read once on mount, before the persistence effect below overwrites the stored value.
    const [previousCategory] = useState<DocCategory | null>(readPreviousCategory);
    useEffect(() => {
        try {
            window.sessionStorage.setItem(ACTIVE_CATEGORY_STORAGE_KEY, activeCategory);
        } catch (e) {
            // storage unavailable (private mode etc.): the default category is used next time
        }
    }, [activeCategory]);
    const [showSearch, setShowSearch] = useState(false);
    const [leftNavOpen, setLeftNavOpen] = useState(false);
    const [keyword, updateKeyword] = useState('');
    const [isPublicSiteOpen, setIsPublicSiteOpen] = useState(() => {
        if (typeof window !== 'undefined') return isPublicSite(location.search);
        return true;
    });
    const [isDarkMode, setDarkMode] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        if (!isPublicSite(location.search)) {
            const { isDarkMode: hostDarkMode } = getEmbedConfig();
            if (hostDarkMode !== null) return hostDarkMode;
            const storedChoice = localStorage.getItem('themeMode');
            if (storedChoice) return storedChoice === 'dark';
            return false;
        }
        // URL param takes highest priority (set by embedding product to pass its theme).
        const urlParams = new URLSearchParams(window.location.search);
        const darkModeParam = urlParams.get('isDarkMode');
        if (darkModeParam !== null) {
            const isDark = darkModeParam === 'true';
            localStorage.setItem('themeMode', isDark ? 'dark' : 'light');
            return isDark;
        }
        /* themeMode is only written when the user explicitly clicks the toggle.
           If absent, follow OS preference fresh every load. */
        const explicitChoice = localStorage.getItem('themeMode');
        if (explicitChoice) return explicitChoice === 'dark';
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
        localStorage.setItem('theme', prefersDark ? 'dark' : 'light');
        return prefersDark;
    });
    const [key, setKey] = useState('');

    // Keeps the Radiance hero surface (home.adoc) in the site's current theme.
    useRadianceTheme(isDarkMode);

    // Pre-process all category nav HTMLs once ({{navprefix}} substitution applied to each)
    const processedNavMap = React.useMemo(() =>
        Object.fromEntries(
            Object.entries(navMap as Record<string, string>).map(([cat, html]) => [
                cat,
                passThroughHandler(html, params) || '',
            ]),
        ),
    // navMap is static (from pageContext); params is stable after mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);

    // Breadcrumb data built from master nav + all category navs for full coverage
    // (excludes the merged in-product nav, which duplicates the category navs)
    const breadcrumsData = React.useMemo(() => {
        if (typeof window === 'undefined') return [];
        const allHtmls = [
            initialNavContentData,
            ...Object.entries(processedNavMap as Record<string, string>)
                .filter(([cat]) => cat !== IN_PRODUCT_NAV_KEY)
                .map(([, html]) => html),
        ];
        return allHtmls.flatMap((html) => fetchChild(html));
    }, [processedNavMap]);

    // True when loaded inside a VersionIframe's nested <iframe> (its src carries ?_iframe=1).
    // This is body content only — the outer wrapper page owns the chrome (Header/SecondaryHeader),
    // so the nested content must never render its own copy.
    const isIframeMode =
        typeof window !== 'undefined' &&
        new URLSearchParams(location.search).get('_iframe') === '1';

    // A versioned page nested in the standalone site's VersionIframe is always the standalone
    // presentation, but window.self !== window.top makes isPublicSite() report false there. Without
    // this, the nested page would fall back to the in-product nav (no Quickstarts, different groups).
    const useStandaloneNav = isPublicSiteOpen || isIframeMode;

    // Pick the right sidebar content for the active category.
    // In-product (embedded) presentation has no category tabs — always show the merged nav.
    const activeNavContent = React.useMemo(() => {
        if (!useStandaloneNav) {
            return processedNavMap[IN_PRODUCT_NAV_KEY] || navContent;
        }
        const navId = CATEGORY_NAV_ID[activeCategory];
        const mapKey = navId.startsWith('nav-') ? navId.slice(4) : null;
        return (mapKey && processedNavMap[mapKey]) || navContent;
    }, [activeCategory, processedNavMap, navContent, useStandaloneNav]);

    const isCustomPage = _.values(CUSTOM_PAGE_ID).some(
        (pageId: string) => pageId === params[TS_PAGE_ID_PARAM],
    );
    const isApiPlayground =
        params[TS_PAGE_ID_PARAM] === CUSTOM_PAGE_ID.API_PLAYGROUND;

const isVersionedIframe = VERSION_DROPDOWN.some(
        (version) =>
            props?.pageContext?.iframeUrl &&
            version.iframeUrl === props?.pageContext?.iframeUrl,
    );

    const [embedConfig, setEmbedConfig] = useState<EmbedConfig>(getEmbedConfig);
    const isTopNavbar = !isPublicSiteOpen && embedConfig.isTopNavbar;
    const hideSpotterCode = !isPublicSiteOpen && embedConfig.hideSpotterCode;

    useEffect(() => {
        if (isPublicSiteOpen || embedConfig.isDarkMode === null) return;
        setDarkMode(embedConfig.isDarkMode);
    }, [embedConfig.isDarkMode, isPublicSiteOpen]);

    // The walkthroughs overview is a card-grid landing page (like home) — no
    // in-page nav to browse, so skip the left sidebar entirely and let the
    // cards use the full width. tutorials-overview is presented like any other
    // tutorial content page (left nav + right TOC), same as its own lessons.
    const hideLeftNav = curPageNode.pageAttributes.pageid === 'quickstarts';

    const isGQPlayGround =
        params[TS_PAGE_ID_PARAM] === CUSTOM_PAGE_ID.GQ_PLAYGROUND;
    const isPlayGround =
        isGQPlayGround ||
        isApiPlayground ||
        isVersionedIframe;

    const isAskDocsPage = params[TS_PAGE_ID_PARAM] === CUSTOM_PAGE_ID.ASK_DOCS;

    /* Build pageId → categories map by parsing hrefs from each category's nav HTML.
     * This means writers only need to update nav-*.adoc — no TypeScript changes needed.
     * A page can be listed in more than one nav (e.g. the changelogs are in both
     * nav-release-notes.adoc and their product's nav), so each page maps to a list.
     * Nav keys are resolved to categories through CATEGORY_NAV_ID (nav-release-notes.adoc
     * belongs to 'whats-new'). Anything that isn't a real tab/category (e.g. the in-product
     * nav) is skipped — otherwise `cat` ends up as a bogus DocCategory and
     * CATEGORY_NAV_ID[activeCategory] later resolves to undefined, crashing on the
     * `.startsWith` call in activeNavContent above. */
    const pageIdToCategories = React.useMemo(() => {
        if (typeof window === 'undefined') return {};
        // nav-*.adoc key (pageid minus 'nav-') -> category, e.g. 'release-notes' -> 'whats-new'
        const navKeyToCategory: Record<string, DocCategory> = {};
        (Object.entries(CATEGORY_NAV_ID) as [DocCategory, string][]).forEach(([cat, navId]) => {
            if (cat !== 'all' && navId.startsWith('nav-')) {
                navKeyToCategory[navId.slice(4)] = cat;
            }
        });
        const map: Record<string, DocCategory[]> = {};
        // The navs are applied in order, so the SDK reference nav goes last: it claims the pages
        // (e.g. VisualEmbedSdk) that the Embedding nav also links to.
        const orderedNavs = Object.entries(processedNavMap).sort(
            ([a], [b]) => Number(a === SDK_REFERENCE_NAV_KEY) - Number(b === SDK_REFERENCE_NAV_KEY),
        );
        orderedNavs.forEach(([navKey, html]) => {
            const cat = navKeyToCategory[navKey];
            if (navKey === IN_PRODUCT_NAV_KEY || !cat) return;
            const doc = new DOMParser().parseFromString(html as string, 'text/html');
            doc.querySelectorAll('a[href]').forEach((a) => {
                const pageId = getPageIdFromHref(a.getAttribute('href'));
                if (!pageId) return;
                if (!map[pageId]) map[pageId] = [];
                if (!map[pageId].includes(cat)) map[pageId].push(cat);
            });
        });
        return map;
    }, [processedNavMap]);

    /* Detect active category from current page ID.
     * Version-wrapper pages always build with curPageNode pinned to the default 'introduction'
     * page (gatsby-node.js doesn't vary $pageId per version-wrapper page), so the real page
     * being shown in the nested iframe is tracked via the ?pageid= query param instead. */
    useEffect(() => {
        const currentPageId = isVersionedIframe
            ? new URLSearchParams(location.search).get('pageid') || 'introduction'
            : curPageNode.pageAttributes.pageid;
        // tutorials-overview is also linked from nav.adoc's own "Tutorials" section
        // (so it has a real breadcrumb entry), which would otherwise dynamically
        // claim it under 'guides' and show the wrong sidebar. Force it under
        // 'tutorials' so it gets nav-tutorials.adoc's sidebar like its own lessons.
        if (currentPageId === 'tutorials-overview') {
            setActiveCategory('tutorials');
            return;
        }
        // First try the auto-derived map from nav files
        const categories = pageIdToCategories[currentPageId];
        if (categories?.length) {
            // The SDK reference nav always claims its pages, wherever the visitor came from.
            if (categories.includes(SDK_REFERENCE_NAV_KEY)) {
                setActiveCategory(SDK_REFERENCE_NAV_KEY);
                return;
            }
            // A page listed in several category navs (e.g. the changelogs, which sit in both
            // "What's new" and their product's nav) stays in the sidebar the visitor came from.
            // A direct visit has no previous category and gets the product nav, not "What's new".
            const cameFrom = previousCategory && categories.includes(previousCategory)
                ? previousCategory
                : undefined;
            const productNav = categories.filter((cat) => cat !== 'whats-new');
            setActiveCategory(
                cameFrom || productNav[productNav.length - 1] || categories[0],
            );
            return;
        }
        // Fall back to the static CATEGORY_PAGEIDS for any pages not yet in a nav file
        const found = (Object.entries(CATEGORY_PAGEIDS) as [DocCategory, string[]][]).find(
            ([, pageIds]) => pageIds.includes(currentPageId),
        );
        if (found) setActiveCategory(found[0]);
    }, [curPageNode.pageAttributes.pageid, pageIdToCategories, previousCategory, isVersionedIframe, location.search]);

    useEffect(() => {
        // based on query params set if public site is open or not
        setIsPublicSiteOpen(isPublicSite(location.search));

        const paramObj = queryStringParser(location.search);
        if (paramObj?.origin && paramObj?.origin !== '')
            localStorage.setItem('origin', paramObj?.origin);

        setParams({ ...paramObj, ...params });
        const { pathname } = location;

        if (isBrowser() && !isPlayGround) {
            localStorage.setItem('prevPath', pathname?.replace('/docs', ''));
        }
    }, [location.search]);

    useEffect(() => {
        if (isBrowser()) {
            // In-product (embedded) presentation always uses light mode.
            if (!isPublicSiteOpen) {
                const explicitChoice = localStorage.getItem('themeMode');
                if (explicitChoice) {
                    const isDark = explicitChoice === 'dark';
                    setDarkMode(isDark);
                    return;
                }
                setDarkMode(false);
                setKey('dark');
                return;
            }
            /* Correct SSR mismatch on first hydration */
            const explicitChoice = localStorage.getItem('themeMode');
            let isDark: boolean;
            if (explicitChoice) {
                isDark = explicitChoice === 'dark';
            } else {
                isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
                localStorage.setItem('theme', isDark ? 'dark' : 'light');
            }
            setDarkMode(isDark);
            setKey('dark');
        }
    }, []);

    // Effect to handle URL parameters for dark mode
    useEffect(() => {
        if (isBrowser()) {
            // Check URL for isDarkMode parameter
            const urlParams = new URLSearchParams(window.location.search);
            const darkModeParam = urlParams.get('isDarkMode');

            if (darkModeParam !== null) {
                // Update dark mode state from URL parameter
                const newDarkMode = darkModeParam === 'true';
                setDarkMode(newDarkMode);
                localStorage.setItem('theme', newDarkMode ? 'dark' : 'light');
                localStorage.setItem('themeMode', newDarkMode ? 'dark' : 'light');
            }
        }
    }, [location.search]);

    const getSearch = () => {
        const SearchIconHTML = getHTMLFromComponent(<BiSearch />, 'searchIcon');

        const template = `<div class="searchInputBanner">
            <div class="searchInputWrapper">
                <div class="searchInputContainer">
                    ${SearchIconHTML}
                    <div id="search-input-banner" class="search-input-banner" >${t(
                        'SEARCH_PLACEHOLDER',
                    )}</div>
                </div>
            </div>
        </div>`;
        return template;
    };

    useEffect(() => {
        setTimeout(() => {
            const el = document.querySelector('#homePageSearchBar');

            if (el !== null) {
                el.innerHTML = getSearch();

                const searchEl = document.querySelector('#search-input-banner');
                searchEl.addEventListener('click', () => {
                    setShowSearch(true);
                });
            }
        }, 200);
    }, []);

    useEffect(() => {
        // This is to send navigation events to the parent app (if in Iframe)
        // So that the parent can sync the url
        window.parent.postMessage(
            {
                params: {
                    [TS_HOST_PARAM]: DEFAULT_HOST,
                    [TS_ORIGIN_PARAM]: '',
                    [TS_PAGE_ID_PARAM]: curPageNode.pageAttributes.pageid,
                    [NAV_PREFIX]:
                        process.env.NODE_ENV === BUILD_ENVS.LOCAL
                            ? ''
                            : '/docs',
                    [PREVIEW_PREFIX]: `${DEFAULT_PREVIEW_HOST}/#${DEFAULT_APP_ROOT}`,
                },
                subsection: location.hash.split('#')[1] || '',
            },
            '*',
        );
    }, [location.search, location.hash]);

    // Listen for messages from the iframe
    useEffect(() => {
        const handleMessage = (e) => {
            if (
                e.data?.type === DOC_HOST_EVENTS.UPDATE_EMBED_CONFIG &&
                e.data?.data
            ) {
                setEmbedConfig(e.data.data);
                return;
            }
            if (e.data?.params || e.data?.subsection) {
                console.log('Iframe message:', e.data);

                if (e.data?.params?.pageid && typeof window !== 'undefined') {
                    const isVersionedIframeMessage =
                        e.origin &&
                        VERSION_DROPDOWN.some(
                            (version) =>
                                version.iframeUrl &&
                                e.origin.includes(
                                    new URL(version.iframeUrl).hostname,
                                ),
                        );

                    if (!isVersionedIframeMessage) {
                        return;
                    }

                    const url = new URL(window.location.href);

                    // Check if URL has _iframe flag - prevents infinite loops
                    if (url.searchParams.get('_iframe')) {
                        return;
                    }

                    url.searchParams.set('pageid', e.data.params.pageid);
                    const hash = e.data.subsection;
                    if (hash) {
                        url.hash = hash;
                    }
                    // Deliberately bypasses navigate()/React state: this only syncs the address
                    // bar for shareable links/back-button. Routing it through navigate() would
                    // update the `location` prop and re-trigger VersionIframe's src memo, causing
                    // the iframe to reload the page it just navigated to internally.
                    window.history.replaceState({}, '', url.toString());

                    // Keep the outer tab bar's active-category highlight in sync with content
                    // navigated to via in-page links inside the iframe (not just outer tab
                    // clicks), without relying on the location update suppressed above.
                    const found = (Object.entries(CATEGORY_PAGEIDS) as [DocCategory, string[]][]).find(
                        ([, pageIds]) => pageIds.includes(e.data.params.pageid),
                    );
                    // Keep the current tab when it already lists the page (e.g. a changelog opened
                    // from "What's new"), instead of jumping to the first category that does.
                    if (found) {
                        setActiveCategory((current) =>
                            CATEGORY_PAGEIDS[current]?.includes(e.data.params.pageid)
                                ? current
                                : found[0],
                        );
                    }
                }
            }
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    // fetch adoc translated doc edges using graphql

    const [results, setResults] = useState([]);
    const searchClient = React.useMemo(
        () =>
            algoliasearch(
                process.env.GATSBY_ALGOLIA_APP_ID,
                process.env.GATSBY_ALGOLIA_SEARCH_KEY,
            ),
        [],
    );
    const searchIndex = searchClient.initIndex(getAlgoliaIndex());

    useEffect(() => {
        if (keyword) {
            searchIndex
                .search(keyword, {
                    highlightPreTag: '<em class="searchResultHighlightColor">',
                    highlightPostTag: '</em>',
                })
                .then(({ hits }) => {
                    const t = hits.reduce((acc, cur: any) => {
                        if (cur.typedoc) {
                            acc.push(cur);
                        } else if (cur.pageid) {
                            if (
                                !acc.some((data) => data.pageid === cur.pageid)
                            ) {
                                acc.push(cur);
                            }
                        }
                        return acc;
                    }, []);
                    setResults(t);
                })
                .catch((err) => {
                    console.log(err);
                });
        }
    }, [keyword]);

    const optionSelected = (link: string, sectionId: string) => {
        updateKeyword('');

        let linkToNavigate = `${link}`;

        if (linkToNavigate.startsWith('/docs')) {
            linkToNavigate = linkToNavigate.replace('/docs', '');
        }
        if (sectionId) {
            linkToNavigate = `${linkToNavigate}#${sectionId}`;
        }
        navigate(linkToNavigate);
    };

    const isMaxMobileResolution = !(width < MAX_MOBILE_RESOLUTION);

    if (keyword && !results.length) {
        results.push({
            link: '',
            pageid: 'stringnotfound',
            title: `${t('KEYWORD_NOT_FOUND_MSG')} "${keyword}".`,
            type: 'text',
        });
    }

    // The walkthroughs overview is a card-grid landing page like home — it has
    // no in-page headings worth a right-nav TOC, and the extra 260px it reserves
    // squashes the cards. tutorials-overview gets the normal right nav, same as
    // any other tutorial content page.
    const shouldShowRightNav =
        params[TS_PAGE_ID_PARAM] !== HOME_PAGE_ID &&
        params[TS_PAGE_ID_PARAM] !== 'quickstarts';
    Modal.setAppElement('#___gatsby');
    const renderSearch = () => {
        const customStyles = {
            overlay: {
                background: 'rgba(50,57,70, 0.9)',
                zIndex: 1100,
            },
            content: {
                top: '50px',
                left: 0,
                right: 0,
                bottom: 'auto',
                width: isMaxMobileResolution ? '40%' : 'calc(100% - 32px)',
                margin: 'auto',
                transform: 'translate(0, 70px)',
                border: 'none',
                height: isMaxMobileResolution ? '400px' : '300px',
                boxShadow: 'none',
                background: isDarkMode ? '#21252c' : '#fff',
                padding: 0,
            },
        };
        return (
            <Modal
                isOpen={showSearch}
                onRequestClose={() => setShowSearch(false)}
                style={customStyles}
                portalClassName="DocsSearchModalPortal"
            >
                <div
                    id="docsModal"
                    data-theme={isDarkMode ? 'dark' : 'light'}
                    style={{ height: '100%' }}
                >
                    <Search
                        keyword={keyword}
                        onChange={(e: React.FormEvent<HTMLInputElement>) =>
                            updateKeyword((e.target as HTMLInputElement).value)
                        }
                        options={results}
                        optionSelected={optionSelected}
                        leftNavOpen={leftNavOpen}
                        updateKeyword={updateKeyword}
                        isMaxMobileResolution={isMaxMobileResolution}
                        setDarkMode={setDarkMode}
                        isDarkMode={isDarkMode}
                        isPublicSiteOpen={isPublicSiteOpen}
                    />
                </div>
            </Modal>
        );
    };
    const getParentBackButtonLink = () => {
        let path = '';
        if (isBrowser() && !isPublicSiteOpen)
            path = localStorage.getItem('origin') || '';
        return path;
    };
    const renderDocTemplate = () => (
        <>
            {renderSearch()}
            {!hideLeftNav && (
                <div className="leftNavContainer">
                    <LeftSidebar
                        backLink={getParentBackButtonLink()}
                        navTitle={isTopNavbar ? docTitle : navTitle}
                        navContent={activeNavContent}
                        docWidth={width}
                        location={location}
                        setLeftNavOpen={setLeftNavOpen}
                        leftNavOpen={leftNavOpen}
                        isPublicSiteOpen={isPublicSiteOpen}
                        isMaxMobileResolution={isMaxMobileResolution}
                        setDarkMode={setDarkMode}
                        isDarkMode={isDarkMode}
                        curPageid={curPageNode.pageAttributes.pageid}
                        isTutorialsNav={activeCategory === 'tutorials' || activeCategory === 'walkthroughs'}
                        searchClickHandler={() => {
                            setShowSearch(true);
                            if (!isMaxMobileResolution) setLeftNavOpen(false);
                        }}
                    />
                </div>
            )}
            {isAskDocsPage ? (
                <div className="documentBody">
                    <AskDocs />
                </div>
            ) : (
                <div
                    className={`documentBody ${
                        isHomePage ? 'doc-home' : 'doc-wrapper-detail'
                    }${
                        params[TS_PAGE_ID_PARAM] === 'quickstarts'
                            ? ' doc-walkthroughs'
                            : ''
                    }`}
                >
                    <div className="introWrapper">
                        <div className="documentWrapperContainer">
                            <Document
                                shouldShowRightNav={shouldShowRightNav}
                                pageid={params[TS_PAGE_ID_PARAM]}
                                docTitle={docTitle}
                                docContent={docContent}
                                breadcrumsData={breadcrumsData}
                                showWalkthroughsCrumb={activeCategory === 'walkthroughs'}
                                isPublicSiteOpen={isPublicSiteOpen}
                                markdownBody={curPageNode.fields?.markdownBody}
                            />
                        </div>
                        {shouldShowRightNav && (
                            <div className="docmapWrapper">
                                <Docmap
                                    docContent={docContent}
                                    location={location}
                                    options={results}
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );

    const renderPlayGround = () => {
        const backLink = isBrowser()
            ? localStorage.getItem('prevPath')
            : '/introduction';
        if (isApiPlayground)
            return (
                <RenderPlayGround
                    location={location}
                    backLink={backLink}
                    isPublisSiteOpen={isPublicSiteOpen}
                    params={params}
                    isDarkMode={isDarkMode}
                />
            );

if (isVersionedIframe) {
            return (
                <VersionIframe
                    iframeUrl={props.pageContext.iframeUrl}
                    isDarkMode={isDarkMode}
                    location={location}
                />
            );
        }

        return (
            <GraphQLPlayGround
                location={location}
                backLink={backLink}
                isPublisSiteOpen={isPublicSiteOpen}
            />
        );
    };

    const isEmbeddedContext = () => {
        if (!isBrowser()) return false;
        const urlParams = new URLSearchParams(location.search);
        return urlParams.get('context') === 'embedded' || !isPublicSiteOpen;
    };

    const getClassName = () => {
        let cName = isDarkMode ? 'dark ' : '';
        if (isPublicSiteOpen) cName += 'withHeaderFooter';
        if (isCustomPage) cName += ' pgHeader';
        return cName;
    };

    const getWrapperClassName = () => {
        const classNames: string[] = [];
        if (isEmbeddedContext()) classNames.push('embedded-mode');
        if (isTopNavbar) classNames.push('top-navbar-mode');
        if (hideSpotterCode) classNames.push('hide-spotter-code');
        return classNames.join(' ');
    };

    const getCloudLatestVersion = () => {
        const cloudLatest = VERSION_DROPDOWN?.find(
            (v) => v?.subLabel && v.subLabel.toLowerCase().includes('cloud (latest)'),
        );
        return cloudLatest?.label;
    };

    const extractVersionString = (text: string | undefined | null) => {
        if (!text) return undefined;
        // Matches versions like 26.2.0.cl or 10.15.0.cl / 10.10.0.sw
        const match = text.match(/\b\d+\.\d+\.\d+\.(?:cl|sw)\b/i);
        return match?.[0]?.toLowerCase();
    };

    const getVersionFromPath = (pathname?: string) => {
        if (!pathname) return undefined;
        const normalizedPath = pathname.toLowerCase();

        const versionFromOptions = VERSION_DROPDOWN?.find((option) => {
            const link = option?.link?.trim();
            if (!link || link === '') return false;

            const linkPath = link.startsWith('/') ? link : `/${link}`;
            const hyphenPath = link.replace(/\./g, '-');
            const hyphenPathWithSlash = hyphenPath.startsWith('/')
                ? hyphenPath
                : `/${hyphenPath}`;

            return (
                normalizedPath.includes(linkPath.toLowerCase()) ||
                normalizedPath.includes(hyphenPathWithSlash.toLowerCase())
            );
        });

        const optionVersion =
            extractVersionString(versionFromOptions?.label) ||
            extractVersionString(versionFromOptions?.link);
        if (optionVersion) return optionVersion;

        return extractVersionString(normalizedPath.replace(/-/g, '.'));
    };

    const getVersionFromHost = (hostname?: string) => {
        if (!hostname) return undefined;
        return extractVersionString(hostname.replace(/-/g, '.').toLowerCase());
    };

    const getCurrentDocVersion = () =>
        getVersionFromPath(location?.pathname) || getVersionFromHost(location?.hostname);

    const shouldShowAnnouncementBanner = () => {
        if (!isPublicSiteOpen) return false;
        if (!HOME_ANNOUNCEMENT_BANNER?.enabled) return false;

        const cloudLatest = extractVersionString(getCloudLatestVersion());
        const bannerVersion =
            extractVersionString(HOME_ANNOUNCEMENT_BANNER?.linkText) ||
            extractVersionString(HOME_ANNOUNCEMENT_BANNER?.message) ||
            extractVersionString(HOME_ANNOUNCEMENT_BANNER?.linkHref);
        const currentDocVersion = getCurrentDocVersion();

        // Only hide when we can confidently compare and they match.
        if (cloudLatest && bannerVersion && cloudLatest === bannerVersion) return false;
        if (currentDocVersion && bannerVersion && currentDocVersion === bannerVersion) {
            return false;
        }
        return true;
    };

    const isExternalLink = (href?: string) => /^https?:\/\//i.test(href || '');
    const shouldOpenBannerLinkNewTab = (href?: string) =>
        Boolean(HOME_ANNOUNCEMENT_BANNER?.openInNewTab) || isExternalLink(href);
    const bannerLinkOpensInNewTab = shouldOpenBannerLinkNewTab(
        HOME_ANNOUNCEMENT_BANNER?.linkHref,
    );

    const bannerDismissKey = `announcement-${HOME_ANNOUNCEMENT_BANNER?.linkText || 'banner'}`;

    return (
        <>
            <Seo title={docTitle} description={docDescription} />
            <Analytics />
            {shouldShowAnnouncementBanner() && (
                <AnnouncementBanner
                    enabled={HOME_ANNOUNCEMENT_BANNER?.enabled}
                    variant="release"
                    dismissKey={bannerDismissKey}
                    message={
                        <span>
                            {HOME_ANNOUNCEMENT_BANNER?.linkHref &&
                                HOME_ANNOUNCEMENT_BANNER?.linkText && (
                                    <a
                                        className="announcementBanner__link"
                                        href={HOME_ANNOUNCEMENT_BANNER.linkHref}
                                        target={
                                            bannerLinkOpensInNewTab ? '_blank' : undefined
                                        }
                                        rel={
                                            bannerLinkOpensInNewTab
                                                ? 'noopener noreferrer'
                                                : undefined
                                        }
                                    >
                                        {HOME_ANNOUNCEMENT_BANNER.linkText}
                                    </a>
                                )}
                            {(HOME_ANNOUNCEMENT_BANNER?.linkHref &&
                                HOME_ANNOUNCEMENT_BANNER?.linkText) && ' '}
                            {HOME_ANNOUNCEMENT_BANNER?.message ||
                                (VERSION_DROPDOWN?.[0]?.label
                                    ? `Version ${VERSION_DROPDOWN[0].label} is now available!`
                                    : 'A new version is now available!')}
                        </span>
                    }
                />
            )}
            <div
                id="wrapper"
                className={getWrapperClassName()}
                data-theme={isDarkMode ? 'dark' : 'light'}
                key={key}
            >
                {isPublicSiteOpen && (
                    <Header
                        location={location}
                        setDarkMode={setDarkMode}
                        isDarkMode={isDarkMode}
                    />
                )}
                <div
                    className="headerPlaceholder"
                    style={
                        isPublicSiteOpen
                            ? { height: '60px' }
                            : { height: '0px' }
                    }
                ></div>
                {!isIframeMode && (
                    isPublicSiteOpen ? (
                        // Standalone site: always show the full tab bar, including on an
                        // older-version wrapper page — it's still top-level site chrome,
                        // the version's actual content is just nested in the iframe below.
                        <SecondaryHeader
                            activeCategory={activeCategory}
                            onCategoryChange={setActiveCategory}
                            location={location}
                            leftNavOpen={leftNavOpen}
                            setLeftNavOpen={setLeftNavOpen}
                            isVersionedIframe={isVersionedIframe}
                        />
                    ) : isTopNavbar ? (
                        <SecondaryHeader
                            activeCategory={activeCategory}
                            onCategoryChange={setActiveCategory}
                            location={location}
                            leftNavOpen={leftNavOpen}
                            setLeftNavOpen={setLeftNavOpen}
                        />
                    ) : !isVersionedIframe && !isMaxMobileResolution && (
                        // In-product presentation has no tabs — show just the nav
                        // toggle so the sidebar stays reachable on narrow viewports.
                        // Desktop-width embeds skip this entirely; the sidebar is
                        // always visible there. Version-wrapper pages have no sidebar
                        // to toggle (they render only the VersionIframe), so skip here too.
                        <SecondaryHeader
                            activeCategory={activeCategory}
                            onCategoryChange={setActiveCategory}
                            location={location}
                            leftNavOpen={leftNavOpen}
                            setLeftNavOpen={setLeftNavOpen}
                            minimal
                        />
                    )
                )}
                <main
                    className={getClassName()}
                    ref={ref as React.RefObject<HTMLDivElement>}
                    style={
                        isIframeMode
                            ? { height: '100lvh' }
                            : isVersionedIframe
                                ? {
                                      // Public site now renders both Header (65px) and the full
                                      // SecondaryHeader (44px) above this wrapper's iframe; the rare
                                      // in-product deep-link case keeps its prior single-offset calc.
                                      height: isPublicSiteOpen
                                          ? 'calc(100lvh - 65px - 44px)'
                                          : 'calc(100lvh - 65px)',
                                  }
                                : !isPublicSiteOpen
                                    ? (!isMaxMobileResolution
                                        ? { height: 'calc(100lvh - 48px)' }
                                        : { height: '100lvh' })
                                    : { height: 'calc(100lvh - 65px - 44px)' }
                    }
                >
                    {isPlayGround ? (
                        <div className="playgroundWrapper">
                            {renderPlayGround()}
                        </div>
                    ) : (
                        renderDocTemplate()
                    )}
                </main>
            </div>
        </>
    );
};

export default DevDocTemplate;

export const Head = ({ data }) => {
    return (
        <Seo
            title={
                data.curPageNode.document.title ||
                data.curPageNode.pageAttributes.title
            }
            description={
                data.curPageNode.document.description ||
                data.curPageNode.pageAttributes.description
            }
        ></Seo>
    );
};

export const query = graphql`
    query TemplateQuery($pageId: String = "introduction", $navId: String) {
        curPageNode: asciidoc(pageAttributes: { pageid: { eq: $pageId } }) {
            document {
                title
            }
            pageAttributes {
                title
                pageid
                description
            }
            html
            fields {
                markdownBody
            }
        }
        navNode: asciidoc(pageAttributes: { pageid: { eq: $navId } }) {
            document {
                title
            }
            pageAttributes {
                title
                pageid
                description
            }
            html
        }
    }
`;

type DevDocTemplateProps = {
    data: {
        curPageNode: AsciiDocNode;
        navNode: AsciiDocNode;
        allAsciidoc: any;
    };
    pageContext: {
        namePageIdMap: {
            [key: string]: string;
        };
        navMap?: { [key: string]: string };
        iframeUrl?: string;
    };
    location: Location;
};

type AsciiDocNode = {
    document: {
        title?: string;
        description?: string;
    };
    pageAttributes: {
        title?: string;
        pageid: string;
        description?: string;
    };
    html: string;
    fields?: {
        markdownBody?: string;
    };
};
