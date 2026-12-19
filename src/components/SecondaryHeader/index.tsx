import React, { useState, useRef, useEffect } from 'react';
import { navigate } from 'gatsby';
import { GiHamburgerMenu } from '@react-icons/all-files/gi/GiHamburgerMenu';
import { MdClear } from '@react-icons/all-files/md/MdClear';
import { AiOutlineCaretDown } from '@react-icons/all-files/ai/AiOutlineCaretDown';
import { FiArrowUpRight } from '@react-icons/all-files/fi/FiArrowUpRight';
import Dropdown from '../Dropdown';
import './index.scss';

export type DocCategory =
    | 'all'
    | 'guides'
    | 'walkthroughs'
    | 'embedding'
    | 'sdk-reference'
    | 'rest-api'
    | 'mcp-server'
    | 'spottercode'
    | 'tutorials'
    | 'whats-new';

export const CATEGORY_LABELS: Record<DocCategory, string> = {
    all: 'All docs',
    guides: 'Developer guides',
    walkthroughs: 'Quickstarts',
    embedding: 'Embedding',
    'sdk-reference': 'Visual Embed SDK reference',
    'rest-api': 'REST APIs',
    'mcp-server': 'MCP server',
    spottercode: 'SpotterCode',
    tutorials: 'Tutorials',
    'whats-new': "What's new",
};

/*
 * Landing page for each category — the first page shown when a tab is clicked.
 */
export const CATEGORY_LANDING: Record<DocCategory, string> = {
    all: '/introduction',
    guides: '/introduction',
    walkthroughs: '/tutorials/quickstarts',
    embedding: '/getting-started',
    'sdk-reference': '/VisualEmbedSdk',
    'rest-api': '/rest-apis',
    'mcp-server': '/mcp-integration',
    spottercode: '/SpotterCode',
    tutorials: '/tutorials/tutorials-overview',
    'whats-new': '/whats-new',
};

/*
 * Nav file pageid for each category — maps to the nav-*.adoc pageid queried at build time.
 * 'guides' uses the master nav.adoc (pageid: 'nav').
 */
export const CATEGORY_NAV_ID: Record<DocCategory, string> = {
    all: 'nav',
    guides: 'nav',
    walkthroughs: 'nav-walkthroughs',
    embedding: 'nav-embedding',
    'sdk-reference': 'nav-sdk-reference',
    'rest-api': 'nav-rest-api',
    'mcp-server': 'nav-mcp-server',
    spottercode: 'nav-spottercode',
    tutorials: 'nav-tutorials',
    'whats-new': 'nav-release-notes',
};

/*
 * Page IDs that belong to each category.
 * Used to auto-highlight the active tab when navigating directly to a page.
 */
export const CATEGORY_PAGEIDS: Record<DocCategory, string[]> = {
    all: [],
    guides: [
        'introduction', 'ask-docs', 'development-and-deployment', 'thoughtspot-objects',
        'variables', 'parameterze-metdata', 'deploy-with-tml-apis', 'git-provider-integration',
        'modify-tml', 'publish-data-overview', 'parameterize-metadata', 'publish-to-orgs',
        'git-integration', 'git-configuration', 'git-api', 'guid-mapping',
        'multi-tenancy', 'orgs', 'multitenancy-within-an-org', 'single-tenant-data-models',
        'orgs-api-op', 'tse-cluster', 'external-tool-script-integration', 'pendo-integration',
        'sf-integration', 'vercel-integration', 'embed-ts', 'get-started-tse',
        'license-feature-matrix', 'faqs', 'code-samples',
        'webhooks-overview', 'webhooks-ui', 'webhooks-comm-channel', 'webhooks-lb-schedule',
        'webhooks-s3-integration', 'webhooks-gcs-storage', 'webhooks-lb-payload', 'webhooks-kpi',
    ],
    walkthroughs: [],
    embedding: [
        'getting-started', 'sdk-upgrade-checklist', 'tsembed', 'embed-liveboard', 'embed-a-viz',
        'embed-ai-search-analytics', 'embed-spotter', 'embed-spotter-agent',
        'full-embed', 'full-app-customize', 'customize-nav-controls', 'set-default-page',
        'customize-homepage-experience', 'search-embed', 'embed-searchbar', 'react-app-embed',
        'mobile-embed', 'embed-ts-mobile-react-native', 'embed-ts-flutter',
        'embed-ts-swift', 'embed-ts-android',
        'style-customization', 'customize-style', 'custom-css', 'css-variables-reference',
        'customize-icons', 'customize-text', 'theme-builder-doc',
        'filters-overview', 'runtime-overrides', 'runtime-filters', 'runtime-params', 'liveboard-filter-and-parameter-overrides',
        'action-config', 'actions', 'events-app-integration', 'embed-events', 'host-events',
        'context-aware-event-routing', 'hostEventsV2-migration', 'api-search-intercept',
        'custom-action-intro', 'customize-actions', 'custom-action-url', 'custom-action-callback',
        'custom-action-payload', 'edit-custom-action', 'add-action-viz', 'add-action-worksheet',
        'code-based-custom-action', 'customize-links', 'set-locale', 'custom-domain-config',
        'customize-emails', 'customize-email-apis', 'in-app-navigation',
        'security-settings', 'embed-auth', 'trusted-auth', 'trusted-auth-secret-key',
        'trusted-auth-sdk', 'trusted-auth-token-request-service', 'trusted-auth-troubleshoot',
        'saml-sso', 'oidc-auth', 'just-in-time-provisioning', 'embed-object-access',
        'access-control-sharing', 'privileges-and-roles', 'data-security', 'rls-rules',
        'abac-via-rls-variables', 'jwt-abac-migration-guide',
        'jwt-filter-parameters-rules-migration-guide', 'jwt-abac-beta-migration-guide',
        'abac-user-parameters', 'selective-user-access',
        'best-practices', 'prerender', 'lazy-load-fullHeight', 'prefetch',
        'troubleshoot-errors', 'embed-without-sdk', 'custom-viz-rest-api',
        'embed-sdk-changelog', 'mobile-sdk-changelog',
    ],
    'rest-api': [
        'rest-apis', 'api-user-management', 'rbac', 'spotter-api', 'audit-logs', 'tml',
        'tml-import', 'tml-export',
        'collections', 'connections', 'connection-config',
        'rest-apiv2-getstarted', 'api-authv2', 'rest-apiv2-js', 'rest-apiv2-search',
        'rest-apiv2-users-search', 'rest-apiv2-groups-search', 'rest-apiv2-metadata-search',
        'fetch-data-and-report-apis', 'report-apis', 'rest-api-sdk', 'rest-api-sdk-typescript', 'rest-api-sdk-java',
        'rest-api-getstarted', 'api-auth-session', 'catalog-and-audit', 'rest-api-pagination',
        'runtime-sort', 'v1v2-comparison', 'graphql-guide',
        'webhooks-rest-api', 'rest-v2-changelog', 'rest-v1-changelog',
    ],
    'mcp-server': [
        'mcp-integration', 'connect-mcp-server-to-clients',
        'custom-chatbot-integration-mcp', 'mcp-tool-reference', 'mcp-server-changelog',
    ],
    spottercode: [
        'SpotterCode', 'integrate-SpotterCode', 'spottercode-prompting-guide',
    ],
    tutorials: [],
    // The pages that list every item of one kind are linked from the landing page.
    'sdk-reference': [
        'VisualEmbedSdk',
        'Enumeration', 'Class', 'Interface', 'Type alias', 'Function',
    ],
    'whats-new': [
        'whats-new', 'fixed-issues', 'known-issues', 'deprecated-features',
        'embed-sdk-changelog', 'mobile-sdk-changelog',
        'rest-v2-changelog', 'rest-v1-changelog', 'mcp-server-changelog',
    ],
};

const CHARTS_STUDIO_URL = 'https://developers.thoughtspot.com/charts';

const SecondaryHeader = (props: {
    activeCategory: DocCategory;
    onCategoryChange: (category: DocCategory) => void;
    location: Location;
    leftNavOpen: boolean;
    setLeftNavOpen: Function;
    // In-product (embedded) presentation has no category tabs/AskDocs — render just the
    // mobile nav-toggle so the left sidebar stays reachable on narrow viewports.
    minimal?: boolean;
    // True on an older-version wrapper page: its content is a nested iframe pointing at a
    // separate frozen deployment, so a tab click must swap that iframe's page via the
    // ?pageid= param instead of navigating this (unversioned) site to CATEGORY_LANDING.
    isVersionedIframe?: boolean;
}) => {
    const {
        activeCategory, onCategoryChange, location, leftNavOpen, setLeftNavOpen, minimal,
        isVersionedIframe,
    } = props;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    // The SDK reference has its own sidebar but no tab of its own: it is part of Embedding.
    const activeTab: DocCategory = activeCategory === 'sdk-reference' ? 'embedding' : activeCategory;
    const menuRef = useRef<HTMLDivElement>(null);

    // 'tutorials' and 'walkthroughs' intentionally excluded — reachable from links
    // inside nav.adoc's own sidebar rather than a secondary-header tab, and the
    // secondary header/left sidebar are hidden altogether on their card-grid overview
    // pages (see DevDocTemplate). Their category config (label/landing/nav id/pageids)
    // still exists above — it's what makes nav-tutorials.adoc/nav-walkthroughs.adoc
    // resolve as the active sidebar once you're on one of their pages.
    const categories: DocCategory[] = [
        'guides', 'embedding', 'rest-api', 'mcp-server', 'spottercode', 'whats-new',
    ];

    const handleClick = (cat: DocCategory) => {
        onCategoryChange(cat);
        setMobileMenuOpen(false);
        const landing = CATEGORY_LANDING[cat];
        if (!landing) return;
        if (isVersionedIframe) {
            // Stay on this wrapper page and retarget the nested iframe instead of
            // navigating to the unversioned CATEGORY_LANDING page, which would drop
            // the user out of the pinned older version.
            // Query-only (no pathname) so the browser resolves it relative to the
            // current URL via pushState's native relative-URL resolution. Building
            // the target from location.pathname here duplicated the site's /docs
            // pathPrefix in production (404s), while working fine in local dev,
            // which has no prefix — root cause in Gatsby's routing not fully
            // isolated, but this sidesteps the pathname reconstruction entirely.
            const params = new URLSearchParams(location.search);
            params.set('pageid', landing.replace(/^\//, ''));
            navigate(`?${params.toString()}`);
            return;
        }
        navigate(`${landing}${location.search || ''}`);
    };

    useEffect(() => {
        if (!mobileMenuOpen) return undefined;
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMobileMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [mobileMenuOpen]);

    if (minimal) {
        return (
            <nav className="secondary-header secondary-header--minimal" aria-label="Left navigation toggle">
                <div className="secondary-header__inner">
                    <div className="secondary-header__mobile-left">
                        <button
                            className="secondary-header__nav-toggle"
                            onClick={() => setLeftNavOpen((o: boolean) => !o)}
                            aria-label={leftNavOpen ? 'Close navigation' : 'Open navigation'}
                        >
                            {leftNavOpen
                                ? <MdClear className="secondary-header__nav-toggle-icon" />
                                : <GiHamburgerMenu className="secondary-header__nav-toggle-icon" />
                            }
                        </button>
                    </div>
                </div>
            </nav>
        );
    }

    return (
        <nav className="secondary-header" aria-label="Documentation categories">
            <div className="secondary-header__inner">
                {/* Desktop: full tab list */}
                <ul className="secondary-header__tabs" role="tablist">
                    {categories.map((cat) => (
                        <li key={cat} role="none">
                            <button
                                role="tab"
                                aria-selected={activeTab === cat}
                                className={`secondary-header__tab ${activeTab === cat ? 'active' : ''}`}
                                onClick={() => handleClick(cat)}
                            >
                                {CATEGORY_LABELS[cat]}
                            </button>
                        </li>
                    ))}
                    {/* External link: Charts Studio lives outside the docs site */}
                    <li role="none">
                        <a
                            href={CHARTS_STUDIO_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="secondary-header__tab"
                            aria-label="Charts Studio (opens in a new tab)"
                            role="tab"
                            aria-selected={false}
                        >
                            Charts Studio
                            <FiArrowUpRight className="secondary-header__external-icon" aria-hidden="true" />
                        </a>
                    </li>
                </ul>

                {/* Mobile: nav-toggle + category picker */}
                <div className="secondary-header__mobile-left">
                    <button
                        className="secondary-header__nav-toggle"
                        onClick={() => setLeftNavOpen((o: boolean) => !o)}
                        aria-label={leftNavOpen ? 'Close navigation' : 'Open navigation'}
                    >
                        {leftNavOpen
                            ? <MdClear className="secondary-header__nav-toggle-icon" />
                            : <GiHamburgerMenu className="secondary-header__nav-toggle-icon" />
                        }
                    </button>

                    <div className="secondary-header__mobile" ref={menuRef}>
                    <button
                        className="secondary-header__mobile-trigger"
                        onClick={() => setMobileMenuOpen((o) => !o)}
                        aria-expanded={mobileMenuOpen}
                        aria-haspopup="listbox"
                    >
                        <span className="secondary-header__mobile-label">
                            {CATEGORY_LABELS[activeTab]}
                        </span>
                        <AiOutlineCaretDown
                            className={`secondary-header__mobile-caret${mobileMenuOpen ? ' open' : ''}`}
                        />
                    </button>
                    {mobileMenuOpen && (
                        <div className="secondary-header__mobile-dropdown" role="listbox">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    role="option"
                                    aria-selected={activeTab === cat}
                                    className={`secondary-header__mobile-item${activeTab === cat ? ' active' : ''}`}
                                    onClick={() => handleClick(cat)}
                                >
                                    {CATEGORY_LABELS[cat]}
                                </button>
                            ))}
                            <a
                                href={CHARTS_STUDIO_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="secondary-header__mobile-item"
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                Charts Studio
                                <FiArrowUpRight className="secondary-header__external-icon" aria-hidden="true" />
                            </a>
                        </div>
                    )}
                </div>
                </div>{/* end mobile-left */}

                {/* Mobile only: version dropdown */}
                <div className="secondary-header__mobile-version">
                    <Dropdown location={location} isMobile={false} />
                </div>
            </div>
        </nav>
    );
};

export default SecondaryHeader;
