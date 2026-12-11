const api = globalThis.browser ?? globalThis.chrome;

// Genius' React pages use styled-components, whose hashed class names (e.g. ".euPUtW")
// change on every deploy. The component-name part ("InlineUserBadge__IQ-sc-…") is
// stable, so match on that instead. Anchored so "UserBadge__Iq" can't match
// "InlineUserBadge__Iq".
const sc = (name) => `:is([class^="${name}-sc-"], [class*=" ${name}-sc-"])`;

const HIDDEN_ATTR = "data-genius-tweaks-hidden";

// ---------------------------------------------------------------------------
// IQ / records: pure CSS, injected as early as possible so nothing flashes.
// ---------------------------------------------------------------------------

// IQ values that are always hidden when "Hide IQ" is on.
const iqSelectors = [
    // Bagon (legacy Angular pages)
    ".leaderboard-user .user_badge-iq", // IQ values for verified artists in profile LB
    ".user_badge-iq.user_badge-iq--one_line", // IQ values in lists of Bagon elements
    ".iq_value", // IQ values in forums
    ".inbox_line_item_detail_forum_post-body_container .user_badge-iq",
    // React
    sc("InlineUserBadge__IQ"), // IQ next to usernames: contributor lists, Top Scholars, embeds
    sc("LineItem__IqDifference"), // "+N" IQ earned in activity lists
    sc("PageHeaderMenu__Iq"), // your own IQ next to the avatar in the navbar
];

// "Earn IQ" navbar button. Kept in its own rule: if a browser doesn't support :has(),
// only this rule is dropped instead of the whole selector list.
const earnIqSelector = `${sc("StickyNavLoggedIn__Item")}:has(button[aria-label="Earn IQ"])`;

// IQ values in user hover cards (shown when "Show IQ when hovering over name" is on).
const hoverIqSelectors = [
    ".user_info_with_actions .user_badge-iq", // Bagon hover card
    ".iqs",
    sc("UserBadge__Iq"), // React hover card (UserTooltip)
];

// Leaderboard values are hidden with visibility so the row layout doesn't shift.
const leaderboardValueSelectors = [
    ".white_container .leaderboard-sort_value", // Bagon
    sc("IqEarnersList__AttributionValue"), // React Top Scholars / IQ earners lists
];

function buildCSS(settings) {
    let css = `[${HIDDEN_ATTR}] { display: none !important; }\n`;

    if (settings.globalToggle === true) {
        const hidden = [...iqSelectors];
        if (settings.hoverToggle !== true) {
            hidden.push(...hoverIqSelectors);
        }
        if (settings.profileToggle !== true) {
            hidden.push(".profile_identity-iq");
        }
        css += hidden.join(",\n") + " { display: none !important; }\n";
        css += earnIqSelector + " { display: none !important; }\n";
        css += leaderboardValueSelectors.join(",\n") + " { visibility: hidden !important; }\n";
    }

    if (settings.recordToggle === true) {
        css += "profile-achievements { display: none !important; }\n";
    }

    if (settings.redTateToggle === true) {
        css += redTateCSS;
    }

    css += roleColorCSS(settings.roleColors);
    return css;
}

function applyCSS(settings, doc = document) {
    const styleId = "genius-extension-hide-css";
    let style = doc.getElementById(styleId);
    if (!style) {
        style = doc.createElement("style");
        style.id = styleId;
        const target = doc.head || doc.documentElement;
        if (!target) return;
        target.appendChild(style);
    } else if (doc.head && style.parentNode !== doc.head) {
        // Injected at document_start before <head> existed; move it so it isn't lost.
        doc.head.appendChild(style);
    }

    const css = buildCSS(settings);
    if (style.textContent !== css) {
        style.textContent = css;
    }
}

// ---------------------------------------------------------------------------
// Feed Q&A
// ---------------------------------------------------------------------------

const QA_PATTERN = /\b(asked|answered) a question on\b/;
const feedState = new WeakMap(); // list element -> { timer, nudgedAtCount }

function feedLists(doc) {
    const lists = [];
    doc.querySelectorAll('button[aria-label="Feed"][aria-controls]').forEach((btn) => {
        const box = doc.getElementById(btn.getAttribute("aria-controls"));
        const list = box && box.querySelector(sc("LineItemList__Container"));
        if (list) lists.push(list);
    });
    return lists;
}

function hideFeedQA(doc = document) {
    for (const list of feedLists(doc)) {
        let hidAny = false;
        for (const row of list.children) {
            const msg = row.querySelector(sc("LineItem__MessageContent"));
            if (!msg) continue;
            const isQA = QA_PATTERN.test(msg.textContent);
            if (isQA !== row.hasAttribute(HIDDEN_ATTR)) {
                row.toggleAttribute(HIDDEN_ATTR, isQA);
            }
            hidAny ||= isQA;
        }
        if (hidAny) scheduleFeedNudge(list);
    }

    // Bagon feed dropdown (legacy pages)
    doc.querySelectorAll("inbox[inbox-name='newsfeed_inbox'] .feed_dropdown-item").forEach((el) => {
        if (QA_PATTERN.test(el.textContent)) el.setAttribute(HIDDEN_ATTR, "");
    });
}

// The feed loads more items when its sentinel (the spinner at the bottom) scrolls into
// view, via an IntersectionObserver. If hidden rows leave the sentinel in view the whole
// time, the observer never sees it *enter* again and loading stalls. Hiding and re-showing
// the sentinel makes the observer fire again. Done at most once per page of items, once
// the list has settled.
function scheduleFeedNudge(list) {
    let state = feedState.get(list);
    if (!state) {
        state = { timer: null, nudgedAtCount: -1 };
        feedState.set(list, state);
    }
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
        const sentinel = list.querySelector(sc("InfiniteScrollSentinel__Container"));
        if (!sentinel || !sentinel.isConnected) return;
        const count = list.children.length;
        if (count === state.nudgedAtCount) return; // already nudged for this page
        if (!isVisibleInScrollParent(sentinel)) return;

        state.nudgedAtCount = count;
        sentinel.style.display = "none";
        requestAnimationFrame(() => requestAnimationFrame(() => {
            sentinel.style.display = "";
        }));
    }, 250);
}

function isVisibleInScrollParent(el) {
    const r = el.getBoundingClientRect();
    let p = el.parentElement;
    while (p && p !== document.body) {
        const oy = getComputedStyle(p).overflowY;
        if (oy === "auto" || oy === "scroll") {
            const pr = p.getBoundingClientRect();
            return r.top < pr.bottom && r.bottom > pr.top;
        }
        p = p.parentElement;
    }
    return r.top < window.innerHeight && r.bottom > 0;
}

// ---------------------------------------------------------------------------
// Red tates: unreviewed annotations get a red highlight for Editors+. The highlight's
// class is a styled-components hash, so find it by its colour and override that class.
// ---------------------------------------------------------------------------

const RED_TATE_BG = "rgb(250, 120, 120)"; // unreviewed annotation
const RED_TATE_ACTIVE_BG = "rgb(255, 97, 97)"; // unreviewed annotation, opened/hovered
const NORMAL_TATE_BG = "rgb(233, 233, 233)";
const seenHighlightClasses = new Set();
let redTateCSS = "";

// Reads a property from the page's own CSS rule for `selector` (styled-components rules
// are single-selector, e.g. ".gdoeVt" or ".ewfjFv svg"), ignoring our overrides.
function cssRuleProperty(selector, property) {
    for (const sheet of document.styleSheets) {
        let rules;
        try {
            rules = sheet.cssRules;
        } catch (e) {
            continue; // cross-origin stylesheet
        }
        for (const rule of rules) {
            if (rule.selectorText === selector) {
                return rule.style.getPropertyValue(property);
            }
        }
    }
    return null;
}

// The styled-components hash class that follows a component's "Name-sc-…" class.
// `component` is a component name or a RegExp matching it.
function styledHash(el, component) {
    const tokens = (el.getAttribute("class") || "").split(/\s+/);
    const matches = (name) => (component instanceof RegExp ? component.test(name) : name === component);
    const i = tokens.findIndex((t) => t.includes("-sc-") && matches(t.split("-sc-")[0]));
    const hash = i >= 0 ? tokens[i + 1] : null;
    return hash && !hash.includes("-sc-") ? hash : null;
}

// Reviewed annotations use the song's primary colour (the first colour of the header
// gradient) when opened; use the same for opened red tates.
function songPrimaryColor() {
    for (const sheet of document.styleSheets) {
        let rules;
        try {
            rules = sheet.cssRules;
        } catch (e) {
            continue;
        }
        for (const rule of rules) {
            const bgi = rule.style && rule.style.backgroundImage;
            if (bgi && bgi.startsWith("linear-gradient(")) {
                const match = bgi.match(/rgb\(\d{1,3},\s*\d{1,3},\s*\d{1,3}\)/);
                if (match) return match[0];
            }
        }
    }
    return "rgb(0, 0, 0)";
}

function textColorFor(rgbString) {
    const [r, g, b] = rgbString.match(/\d+/g).map(Number);
    return (r * 299 + g * 587 + b * 114) / 1000 > 128 ? "#000" : "#fff";
}

const HIGHLIGHT_SELECTOR = `[class*="ReferentFragment"][class*="__Highlight-sc-"]`;

// `elements` defaults to every annotation highlight in `doc`.
function greyRedTates(doc = document, elements = doc.querySelectorAll(HIGHLIGHT_SELECTOR)) {
    let added = "";
    elements.forEach((el) => {
        const cls = el.getAttribute("class");
        if (seenHighlightClasses.has(cls)) return;
        seenHighlightClasses.add(cls);

        const hash = styledHash(el, /^ReferentFragment.*__Highlight$/);
        if (!hash) return;
        const bg = cssRuleProperty(`.${hash}`, "background-color") || getComputedStyle(el).backgroundColor;

        if (bg === RED_TATE_BG) {
            added += `.${hash} { background-color: ${NORMAL_TATE_BG} !important; color: #000 !important; }\n`;
        } else if (bg === RED_TATE_ACTIVE_BG) {
            const active = songPrimaryColor();
            added += `.${hash} { background-color: ${active} !important; color: ${textColorFor(active)} !important; }\n`;
        }
    });
    if (added) {
        redTateCSS += added;
        applyCSS(settings, doc);
    }
}

// Hovering an annotation only swaps its class (no nodes are added), so the childList
// observer never sees the hover style. Check highlights whose class changed.
function onClassMutations(mutations) {
    if (settings.redTateToggle !== true) return;
    const changed = [];
    for (const m of mutations) {
        if (m.target.matches(HIGHLIGHT_SELECTOR) && !seenHighlightClasses.has(m.target.getAttribute("class"))) {
            changed.push(m.target);
        }
    }
    if (changed.length) greyRedTates(document, changed);
}

// ---------------------------------------------------------------------------
// Role colours (GT_ROLES comes from shared.js)
//
// Legacy (Bagon) pages use plain classes: ".user_badge-role_icon--editor" for icons and a
// role class on badges/tooltips for username colours. React pages only colour the role
// icon, via a styled-components hash class per role, so find those by their default
// colour (or shape) and override that class.
// ---------------------------------------------------------------------------

function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

const roleByIconColor = new Map(GT_ROLES.map((role) => [hexToRgb(role.icon), role.key]));
const reactRoleClasses = new Map(); // RoleIcon hash class -> role key
const seenRoleIconClasses = new Set();

function hasCustomRoleColors(roleColors = settings.roleColors) {
    return !!roleColors && GT_ROLES.some((role) => roleColors[role.key]);
}

// Fallback when Genius changes a role's default colour (as it did for Editor).
// Squares are shared by Transcriber and Mediator, so those can't be told apart by shape.
function roleFromShape(svg) {
    const first = svg.firstElementChild;
    if (!first) return null;
    const tag = first.tagName.toLowerCase();
    if (tag === "circle") return svg.children.length > 1 ? "verified_artist" : "staff";
    if (tag === "path" && (first.getAttribute("d") || "").startsWith("m5 0")) return "editor";
    if (tag === "polygon") {
        const points = first.getAttribute("points");
        if (points === "5,0 10,5 5,10 0,5") return "moderator";
        if (points === "5,1 10,9 0,9") return "contributor";
    }
    return null;
}

function classifyRoleIcons(doc = document) {
    let added = false;
    doc.querySelectorAll(sc("RoleIcon__Container")).forEach((el) => {
        const cls = el.getAttribute("class");
        if (seenRoleIconClasses.has(cls)) return;
        seenRoleIconClasses.add(cls);

        const hash = styledHash(el, "RoleIcon__Container");
        const svg = el.querySelector("svg");
        if (!hash || !svg) return;
        const fill = cssRuleProperty(`.${hash} svg`, "fill") || getComputedStyle(svg).fill;
        const role = roleByIconColor.get(fill) || roleFromShape(svg);
        if (role) {
            reactRoleClasses.set(hash, role);
            added = true;
        }
    });
    if (added) applyCSS(settings, doc);
}

const legacyNameSelectors = (k) => [
    `.${k}.user_badge .login`, `.user_badge .${k} .login`, `.user_badge .${k}.mention`,
    `.${k}.artist_badge .login`, `.artist_badge .${k} .login`, `.artist_badge .${k}.mention`,
    `.${k}.annotation_unit .login`, `.annotation_unit .${k} .login`, `.annotation_unit .${k}.mention`,
    `.${k}.annotation_is_loading .login`, `.annotation_is_loading .${k} .login`, `.annotation_is_loading .${k}.mention`,
    `.user_tooltip.${k} .login`, `.user_tooltip.${k} .user_role`,
].join(", ");

function roleColorCSS(roleColors) {
    if (!hasCustomRoleColors(roleColors)) return "";
    let css = "";
    for (const role of GT_ROLES) {
        const color = roleColors[role.key];
        if (color) {
            css += `.user_badge-role_icon--${role.key} { fill: ${color} !important; }\n`;
            for (const [hash, key] of reactRoleClasses) {
                if (key === role.key) css += `.${hash} svg { fill: ${color} !important; }\n`;
            }
        }
        // Username colours on legacy pages. Emitted for every role (custom or Genius'
        // default), in Genius' precedence order, so a user with several roles still shows
        // the same role's colour as before.
        const nameColor = color || role.name;
        if (nameColor) {
            css += `${legacyNameSelectors(role.key)} { color: ${nameColor} !important; }\n`;
        }
    }
    return css;
}

// ---------------------------------------------------------------------------
// Things that still need JS on every DOM change (debounced)
// ---------------------------------------------------------------------------

function replaceValues(settings, doc = document) {
    applyCSS(settings, doc);

    if (settings.globalToggle === true) {
        // Bagon navbar (legacy pages)
        doc.querySelectorAll('[class*="header-action-label"]').forEach((element) => {
            if (element.textContent.includes("Earn")) {
                element.parentNode.style.display = "none";
            } else if (element.textContent.includes("IQ")) {
                element.style.display = "none";
            }
        });
    }
}

function debounce(func, wait) {
    let timeout;
    return function () {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, arguments), wait);
    };
}

const defaultSettings = GT_DEFAULT_SETTINGS; // from shared.js
let settings = { ...defaultSettings };

function attachObserverToIframe(iframe) {
    iframe.addEventListener("load", () => {
        try {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
            if (!iframeDoc || !iframeDoc.body) return;

            replaceValues(settings, iframeDoc); // Run once on load

            const iframeObserver = new MutationObserver(
                debounce(() => replaceValues(settings, iframeDoc), 300)
            );
            iframeObserver.observe(iframeDoc.body, { childList: true, subtree: true });
        } catch (e) {
            // Cross-origin iframe (ads, players): nothing to do.
        }
    });
}

function checkAndAttachIframeObservers() {
    document.querySelectorAll("iframe").forEach((iframe) => {
        if (!iframe.dataset.observed) {
            attachObserverToIframe(iframe);
            iframe.dataset.observed = "true"; // Prevent duplicate observers
        }
    });
}

// Runs synchronously in the MutationObserver callback, i.e. before the browser paints
// the new nodes, so hidden items never flash on screen. Keep it cheap.
function onMutationsSync() {
    if (settings.feedQAToggle === true) hideFeedQA();
    if (settings.redTateToggle === true) greyRedTates();
    if (hasCustomRoleColors()) classifyRoleIcons();
}

(async () => {
    settings = await api.storage.sync.get(defaultSettings);

    // Apply the CSS immediately (document_start) so hidden values never flash on screen.
    applyCSS(settings);

    new MutationObserver(onMutationsSync).observe(document.documentElement, { childList: true, subtree: true });
    new MutationObserver(onClassMutations).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
        subtree: true,
    });

    api.storage.onChanged.addListener((changes, area) => {
        if (area !== "sync") return;
        for (const [key, { newValue }] of Object.entries(changes)) {
            settings[key] = newValue;
        }
        if (settings.feedQAToggle !== true) {
            document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach((el) => el.removeAttribute(HIDDEN_ATTR));
        }
        replaceValues(settings);
        onMutationsSync();
    });

    function onReady() {
        replaceValues(settings);
        onMutationsSync();
        checkAndAttachIframeObservers();

        const observer = new MutationObserver(
            debounce(() => {
                replaceValues(settings);
                checkAndAttachIframeObservers();
            }, 300)
        );
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", onReady);
    } else {
        onReady();
    }
})();
