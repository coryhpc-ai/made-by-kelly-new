// js/analytics.js — cookie banner and Google Analytics, shared by every page.
// Nothing is loaded from Google, and no cookies are set, until the visitor presses "Accept all".

(() => {
    const GA_ID = 'G-CF5JEHQ7JJ';
    const CHOICE_KEY = 'cookie-choice';
    const MONTHS_REMEMBERED = 6;
    const privacyUrl = new URL('../privacy-policy.html', document.currentScript.src).href;

    let tracking = false;
    let loaded = false;

    // ── THE VISITOR'S CHOICE ── 'all' or 'essential', remembered for 6 months
    function savedChoice() {
        try {
            const saved = JSON.parse(localStorage.getItem(CHOICE_KEY));
            const expires = new Date(saved.date);
            expires.setMonth(expires.getMonth() + MONTHS_REMEMBERED);
            return expires > new Date() && ['all', 'essential'].includes(saved.choice) ? saved.choice : null;
        } catch (e) {
            return null;
        }
    }

    function saveChoice(choice) {
        try { localStorage.setItem(CHOICE_KEY, JSON.stringify({ choice, date: new Date().toISOString() })); } catch (e) {}
    }

    function canSave() {
        try {
            localStorage.setItem('cookie-test', '1');
            localStorage.removeItem('cookie-test');
            return true;
        } catch (e) {
            return false;
        }
    }

    // Reads the choice back, so one that couldn't be saved counts as "Essential only"
    function applyChoice() {
        if (savedChoice() === 'all') startTracking();
        else stopTracking();
    }

    // ── GOOGLE ANALYTICS ──
    function gtag() { window.dataLayer.push(arguments); }

    function startTracking() {
        if (tracking) return;
        tracking = true;
        window[`ga-disable-${GA_ID}`] = false;
        if (!loaded) {
            loaded = true;
            blockAfterOptOut();
            window.dataLayer = window.dataLayer || [];
            gtag('js', new Date());
            gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
            const script = document.createElement('script');
            script.async = true;
            script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
            document.head.append(script);
        }
        watchProducts();
    }

    // Google's tag saves up events and sends them a few seconds later.
    // This drops anything still waiting if the visitor switches to "Essential only".
    function blockAfterOptOut() {
        const blocked = url => !tracking && /^https:\/\/([\w-]+\.)*(google-analytics\.com|analytics\.google\.com)\//.test(url);
        const realFetch = window.fetch;
        window.fetch = function (request) {
            if (blocked(String(request && request.url || request))) return Promise.resolve(new Response(null, { status: 204 }));
            return realFetch.apply(this, arguments);
        };
        const realBeacon = navigator.sendBeacon;
        if (realBeacon) navigator.sendBeacon = function (url) {
            return blocked(String(url)) || realBeacon.apply(navigator, arguments);
        };
    }

    function stopTracking() {
        tracking = false;
        window[`ga-disable-${GA_ID}`] = true;
        unwatchProducts();
        deleteCookies();
    }

    function deleteCookies() {
        const parts = location.hostname.split('.');
        const domains = ['', ...parts.map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
        document.cookie.split('; ').map(c => c.split('=')[0]).filter(name => name.startsWith('_ga')).forEach(name => {
            domains.forEach(domain => { document.cookie = `${name}=; path=/; max-age=0${domain}`; });
        });
    }

    // Only ever sends the site's own product, category and button names
    function send(event, details) {
        if (tracking) gtag('event', event, details);
    }

    // ── PRODUCTS LOOKED AT ── half the card on screen for 2 seconds, once per product per page visit
    const seen = new Set();
    const timers = new Map();
    let observer = null;

    function productItem(card) {
        return {
            item_name: card.querySelector('h3').textContent.trim(),
            item_category: card.closest('.shop-category').querySelector('h2').textContent.trim(),
        };
    }

    function watchProducts() {
        const cards = document.querySelectorAll('.shop-category .product-card');
        if (!cards.length || !('IntersectionObserver' in window)) return;
        observer = new IntersectionObserver(entries => entries.forEach(entry => {
            const card = entry.target;
            clearTimeout(timers.get(card));
            if (entry.intersectionRatio >= 0.5) timers.set(card, setTimeout(() => productSeen(card), 2000));
        }), { threshold: 0.5 });
        cards.forEach(card => observer.observe(card));
    }

    function productSeen(card) {
        const item = productItem(card);
        if (document.hidden || seen.has(item.item_name)) return;
        seen.add(item.item_name);
        send('view_item', { items: [item] });
    }

    function unwatchProducts() {
        if (observer) observer.disconnect();
        timers.forEach(clearTimeout);
        timers.clear();
    }

    // Start the 2 seconds again when someone comes back to this tab
    document.addEventListener('visibilitychange', () => {
        if (!tracking) return;
        unwatchProducts();
        if (!document.hidden) watchProducts();
    });

    // ── TAPS ── only listens, so links always open as normal
    const LOCATIONS = [
        ['.floating-order-btn', 'floating button'],
        ['.more-colours-link', 'more colours link'],
        ['.mobile-menu', 'mobile menu'],
        ['header', 'header menu'],
        ['footer', 'footer'],
        ['.hero', 'home page top'],
        ['.about-btns', 'about section'],
        ['.order-inner', 'home page order section'],
        ['.shop-order-banner', 'shop order banner'],
        ['.legal-content', 'legal page'],
    ];

    document.addEventListener('click', e => {
        if (!tracking || !(e.target instanceof Element)) return;

        const tab = e.target.closest('.filter-btn[data-filter]');
        if (tab) return send('select_category', { category_name: tab.textContent.trim() });

        const link = e.target.closest('a[href*="wa.me/"]');
        if (!link) return;
        const card = link.closest('.shop-category .product-card');
        if (card && link.matches('.btn-order')) return send('begin_checkout', { items: [productItem(card)] });
        const place = LOCATIONS.find(([selector]) => link.closest(selector));
        send('contact_whatsapp', { button_location: place ? place[1] : 'page content' });
    }, { capture: true, passive: true });

    // ── COOKIE BANNER ──
    // A box in the centre that has to be answered. On the privacy policy it's a bar, so the policy can be read first.
    const isBar = /\/privacy-policy(\.html)?$/.test(location.pathname);
    const banner = document.createElement('div');
    banner.className = `cookie-banner ${isBar ? 'is-bar' : 'is-box'}`;
    banner.hidden = true;
    banner.innerHTML = `
        <div class="cookie-banner-panel" tabindex="-1" role="${isBar ? 'region' : 'dialog'}" ${isBar ? '' : 'aria-modal="true"'} aria-labelledby="cookie-title" aria-describedby="cookie-text">
            <div>
                <h2 id="cookie-title">I'd love to know what you like</h2>
                <p id="cookie-text">Cookies show me which gifts are your favourites, so I can make more of what you love. They use Google Analytics.</p>
                <a href="${privacyUrl}">Read the privacy policy</a>
            </div>
            <div class="cookie-banner-btns">
                <button type="button" class="btn-primary" data-choice="all">Accept all</button>
                <button type="button" class="btn-primary" data-choice="essential">Essential only</button>
            </div>
        </div>`;
    document.body.prepend(banner);
    const panel = banner.firstElementChild;

    let openedBy = null;
    let switchedOff = [];

    function openBanner(from) {
        openedBy = from || null;
        banner.hidden = false;
        if (!isBar) {
            // The page stays in place behind the box, but can't be clicked, tabbed to or scrolled
            switchedOff = [...document.body.children].filter(el => el !== banner && !el.inert);
            switchedOff.forEach(el => { el.inert = true; });
            document.documentElement.classList.add('cookie-box-open');
        }
        if (!isBar || from) panel.focus({ preventScroll: true });
    }

    function closeBanner() {
        if (banner.hidden) return;
        banner.hidden = true;
        switchedOff.forEach(el => { el.inert = false; });
        switchedOff = [];
        document.documentElement.classList.remove('cookie-box-open');
        if (openedBy) openedBy.focus({ preventScroll: true });
        openedBy = null;
    }

    banner.addEventListener('click', e => {
        const btn = e.target.closest('[data-choice]');
        if (!btn) return;
        closeBanner();
        saveChoice(btn.dataset.choice);
        applyChoice();
    });

    document.querySelectorAll('.cookie-settings').forEach(btn => btn.addEventListener('click', () => openBanner(btn)));

    // Leaves room under the page for the bar, so it never hides the footer
    new ResizeObserver(() => {
        document.documentElement.style.setProperty('--cookie-bar-height', `${isBar ? banner.offsetHeight : 0}px`);
    }).observe(banner);

    // Follow a choice made in another tab
    window.addEventListener('storage', e => {
        if (e.key !== CHOICE_KEY) return;
        applyChoice();
        if (savedChoice()) closeBanner();
    });

    applyChoice();
    // If the browser won't save a choice, it's "Essential only" and the box isn't shown on every page
    if (!savedChoice() && canSave()) openBanner();
})();
