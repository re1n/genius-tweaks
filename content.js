function findExactLinearGradients() {
    const stylesheets = document.styleSheets;
    const gradientData = [];

    for (let sheet of stylesheets) {
        try {
            const cssRules = sheet.cssRules || sheet.rules;
            for (let rule of cssRules) {
                if (rule.style && rule.style.backgroundImage) {
                    const backgroundImage = rule.style.backgroundImage;
                    
                    if (/^linear-gradient\(/.test(backgroundImage) && !/^repeating-linear-gradient\(/.test(backgroundImage)) {
                        gradientData.push({
                            className: rule.selectorText,
                            gradientValue: backgroundImage
                        });
                    }
                }
            }
        } catch (e) {
            console.warn("Cannot access stylesheet:", sheet.href);
        }
    }
    return gradientData[0].className.substring(1);
}

function updateCSSRule(selector, rule, newValue) {
    const stylesheets = document.styleSheets;
    let ruleExists = false;

    for (let sheet of stylesheets) {
        try {
            const cssRules = sheet.cssRules || sheet.rules;
            for (let i = 0; i < cssRules.length; i++) {
                if (cssRules[i].selectorText === selector) {
                    cssRules[i].style[rule] = newValue;
                    ruleExists = true;
                    break;
                }
            }
        } catch (e) {
            console.warn("Cannot access stylesheet:", sheet.href);
        }
    }

    if (!ruleExists) {
        const styleElement = document.createElement("style");
        styleElement.textContent = `
            ${selector} {
                ${rule}: ${newValue} !important;
            }
        `;
        document.head.appendChild(styleElement);
    }
}

function getFirstGradientRGB(className) {
    const stylesheets = document.styleSheets;

    for (let sheet of stylesheets) {
        try {
            const cssRules = sheet.cssRules || sheet.rules;
            for (let rule of cssRules) {
                if (rule.selectorText && rule.selectorText.includes(`.${className}`)) {
                    const style = rule.style;
                    if (style && style.backgroundImage.includes("linear-gradient")) {
                        const gradient = style.backgroundImage;
                        const match = gradient.match(/rgb\(\d{1,3},\s*\d{1,3},\s*\d{1,3}\)/);
                        if (match) {
                            return match[0];
                        }
                    }
                }
            }
        } catch (e) {
            console.warn("Cannot access stylesheet:", sheet.href);
        }
    }

    return null;
}

(async () => {
    await chrome.storage.sync.get("redTateToggle", (r) => {
        if (r.redTateToggle === true) {
            if (document.readyState === "loading") {
                document.addEventListener("DOMContentLoaded", () => setTimeout(redTatesGrey, 150));
            } else {
                setTimeout(redTatesGrey, 150);
            }
        }
    });
})();

function getTextColorForRGB(rgbString) {
  let [r, g, b] = rgbString.match(/\d+/g).map(Number);
  let brightness = (r * 299 + g * 587 + b * 114) / 1000;

  return brightness > 128 ? "#000" : "#fff";
};

function redTatesGrey() {
    const firstGradient = getFirstGradientRGB(findExactLinearGradients());
    updateCSSRule(".hKCjTS", "background-color", "rgb(233, 233, 233)");
    updateCSSRule(".kGEDax", "background-color", firstGradient);
    updateCSSRule(".kGEDax", "color", getTextColorForRGB(firstGradient));
};

const elements = [
    '.leaderboard-user .user_badge-iq', // IQ values for verified artists in profile LB
    '.user_badge-iq.user_badge-iq--one_line', // IQ values in lists of Bagon elements
    '.hSEdAI', // IQ values on Top Scholars today list
    '.iq_value', // IQ values in forums
    '.euPUtW', // IQ values in lists of React elements
    '.gVIgjp', // IQ values in React embeds
    '.cEbpEC', // IQ values on hover cards
    '.inbox_line_item_detail_forum_post-body_container .user_badge-iq',
];

function replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, recordToggle, doc = document) {

    let styleId = "genius-extension-hide-css";
    let style = doc.getElementById(styleId);
    if (!style) {
        style = doc.createElement("style");
        style.id = styleId;
        let target = doc.head || doc.documentElement;
        if (target) {
            target.appendChild(style);
        }
    }
    
    let css = "";
    
    if (globalToggle === true) {
        let els = elements.join(", ");
        if (hoverToggle === false) {
            els += ", .user_info_with_actions .user_badge-iq, .iqs, .dvgEip";
        }
        if (profileToggle === false) {
            els += ", .profile_identity-iq";
        }
        css += els + " { display: none !important; }\n";
        css += ".white_container .leaderboard-sort_value, .hcvsCs { visibility: hidden !important; }\n";
    }

    if (feedQAToggle === true) {
        // Target the known React feed item containers via CSS to prevent FOUC
        css += "inbox[inbox-name='newsfeed_inbox'] .feed_dropdown-item, .chjJks, .gKIXvM { display: none; }\n";
    }

    if (recordToggle === true) {
        css += "profile-achievements { display: none !important; }\n";
    }
    style.textContent = css;

    if (feedQAToggle === true) {
        // Re-show non-QA items caught by the broad CSS selector
        const nonQa = Array.from(doc.querySelectorAll("inbox[inbox-name='newsfeed_inbox'] .feed_dropdown-item, .chjJks, .gKIXvM"))
        .filter(el => !el.textContent.includes("a question on"));
        nonQa.forEach((element) => {
            element.style.display = "block";
        })
    }
    if (globalToggle === true) {
        let els = elements.join(", ");
        if (hoverToggle === false) {
            els += ", .user_info_with_actions .user_badge-iq, .iqs, .dvgEip";
        }
        if (profileToggle === false) {
            els += ", .profile_identity-iq";
        }

        const iqElements = doc.querySelectorAll(els);
        iqElements.forEach((element) => {
            element.style.display = "none";
        });

        const leaderboardIQ = doc.querySelectorAll(".white_container .leaderboard-sort_value");
        leaderboardIQ.forEach((element) => {
            element.style.visibility = "hidden";
        });

        const navbarIQ = doc.querySelectorAll('[class*="TextLabel-sc"]');
        navbarIQ.forEach((element) => {
            if (element.textContent.includes("Earn")) {
                element.parentNode.parentNode.parentNode.parentNode.style.display = "none";
            } else if (element.textContent.includes("IQ")) {
                element.parentNode.style.display = "none";
            }
        });

        const bagonNavbarIQ = doc.querySelectorAll('[class*="header-action-label"]');
        bagonNavbarIQ.forEach((element) => {
            if (element.textContent.includes("Earn")) {
                element.parentNode.style.display = "none";
            } else if (element.textContent.includes("IQ")) {
                element.style.display = "none";
            }
        });
    }
    if (recordToggle === true) {
        const recordElements = doc.querySelectorAll('profile-achievements');
        recordElements.forEach((element) => {
            element.remove();
        });
    }
}

function handleNavigation() {
    const currentUrl = location.href;
    let lastUrl = currentUrl;
    const urlObserver = new MutationObserver(() => {
        const newUrl = location.href;
        if (newUrl !== lastUrl) {
            lastUrl = newUrl;
            replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle);
        }
    });
    urlObserver.observe(document.body, { childList: true, subtree: true });
}

function debounce(func, wait) {
    let timeout;
    return function () {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, arguments), wait);
    };
}

let globalToggle, hoverToggle, profileToggle, feedQAToggle, recordToggle;
let observer;

function checkAndAttachIframeObservers() {
    document.querySelectorAll("iframe").forEach((iframe) => {
        if (!iframe.dataset.observed) {
            attachObserverToIframe(iframe);
            iframe.dataset.observed = "true"; // Prevent duplicate observers
        }
    });
}

function attachObserverToIframe(iframe) {
    iframe.addEventListener("load", () => {
        try {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
            if (!iframeDoc) return;

            replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, iframeDoc); // Run once on load

            const iframeObserver = new MutationObserver(
                debounce(() => replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, iframeDoc), 300)
            );

            iframeObserver.observe(iframeDoc.body, { childList: true, subtree: true });
        } catch (e) {
            console.warn("Cannot access iframe content due to cross-origin restrictions", e);
        }
    });
}

(async () => {
    await chrome.storage.sync.get("feedQAToggle", (r) => { feedQAToggle = r.feedQAToggle; });
    await chrome.storage.sync.get("hoverToggle", (r) => { hoverToggle = r.hoverToggle; });
    await chrome.storage.sync.get("profileToggle", (r) => { profileToggle = r.profileToggle; });
    await chrome.storage.sync.get("globalToggle", (r) => { globalToggle = r.globalToggle; });
    await chrome.storage.sync.get("recordToggle", (r) => { recordToggle = r.recordToggle; });
    
    replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, recordToggle);

    function initDOMObservers() {
        const targetNode = document.body;
        const config = { childList: true, subtree: true };
        
        observer = new MutationObserver(
            debounce(() => {
                replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, recordToggle);
                checkAndAttachIframeObservers();
            }, 300)
        );

        handleNavigation();
        replaceValues(globalToggle, hoverToggle, profileToggle, feedQAToggle, recordToggle);
        observer.observe(targetNode, config);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initDOMObservers);
    } else {
        initDOMObservers();
    }
})();