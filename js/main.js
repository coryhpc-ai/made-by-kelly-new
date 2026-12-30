// js/main.js

// ── IMAGE FALLBACK ──
// Swaps a product image that won't load for the "Images Coming Soon" placeholder.
function showImagePlaceholder(img) {
    const box = img.closest('.product-card-img, .seller-card-img');
    if (!box || box.classList.contains('coming-soon-img')) return;
    box.classList.add('coming-soon-img');
    box.insertAdjacentHTML('beforeend', '<div class="coming-soon-label">Images Coming Soon</div>');
}

function hideImagePlaceholder(img) {
    const box = img.closest('.coming-soon-img');
    if (!box) return;
    box.classList.remove('coming-soon-img');
    box.querySelector('.coming-soon-label').remove();
}

// Image load/error events don't bubble, so listen in the capture phase
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') showImagePlaceholder(e.target); }, true);
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') hideImagePlaceholder(e.target); }, true);
// Catch any that failed before this script ran
document.querySelectorAll('img').forEach(img => {
    if (img.complete && img.naturalWidth === 0) showImagePlaceholder(img);
});

// ── PRODUCT PHOTOS ── arrows for cards with more than one photo
document.querySelectorAll('.product-card-img[data-photos]').forEach(box => {
    const photos = box.dataset.photos.split('|');
    const img = box.querySelector('img');
    const name = img.alt;
    let current = 0;
    const count = document.createElement('span');
    count.className = 'photo-count';
    const show = n => {
        current = (n + photos.length) % photos.length;
        img.src = photos[current];
        img.alt = `${name}, photo ${current + 1} of ${photos.length}`;
        count.textContent = `${current + 1} / ${photos.length}`;
    };
    [['prev', -1, 'Previous', '15 18 9 12 15 6'], ['next', 1, 'Next', '9 18 15 12 9 6']].forEach(([cls, step, label, points]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `photo-arrow photo-${cls}`;
        btn.setAttribute('aria-label', `${label} photo of ${name}`);
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="${points}"/></svg>`;
        btn.addEventListener('click', () => show(current + step));
        box.append(btn);
    });
    box.append(count);
    // data-wide: sideways photos show whole, so the ends of a set aren't cut off
    if (box.dataset.wide) img.addEventListener('load', () => { img.style.objectFit = img.naturalWidth > img.naturalHeight ? 'contain' : ''; });
    show(0);
});

document.addEventListener('DOMContentLoaded', () => {
    
    const burger = document.getElementById('burger');
    const mobileMenu = document.getElementById('mobileMenu');

    if (burger && mobileMenu) {
        burger.addEventListener('click', () => {
            mobileMenu.classList.toggle('active');
            
            // Optional: Animate burger into X
            burger.classList.toggle('active');
        });
    }

    // Close mobile menu when clicking a link
    const mobileLinks = document.querySelectorAll('.mobile-menu a');
    mobileLinks.forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.remove('active');
            burger.classList.remove('active');
        });
    });

    // ── FLOATING BUTTON ── tuck it away while it would cover an order button
    const floatBtn = document.querySelector('.floating-order-btn');
    const orderBtns = document.querySelectorAll('.btn-order, .seller-card .btn-sm');
    if (floatBtn && orderBtns.length) {
        let queued = false;
        const checkOverlap = () => {
            queued = false;
            // Layout position, so the hover animation doesn't affect it
            const left = floatBtn.offsetLeft - 8;
            const top = floatBtn.offsetTop - 8;
            const right = left + floatBtn.offsetWidth + 16;
            const bottom = top + floatBtn.offsetHeight + 16;
            const covering = [...orderBtns].some(btn => {
                const r = btn.getBoundingClientRect();
                return r.width && r.right > left && r.left < right && r.bottom > top && r.top < bottom;
            });
            floatBtn.classList.toggle('is-tucked', covering);
        };
        const queueCheck = () => {
            if (!queued) { queued = true; requestAnimationFrame(checkOverlap); }
        };
        window.addEventListener('scroll', queueCheck, { passive: true });
        window.addEventListener('resize', queueCheck);
        window.addEventListener('load', queueCheck);
        document.addEventListener('click', queueCheck); // category tabs change the layout
        document.addEventListener('transitionend', queueCheck); // cards slide in on the homepage
        queueCheck();
    }
});