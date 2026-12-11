$(function () {
    'use strict';

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    var header = document.querySelector('.site-header');
    var progress = document.querySelector('.scroll-progress');
    var fab = document.querySelector('.call-fab');
    var hero = document.querySelector('.hero');

    /* ------------------------------------------------------------------
       Header state, scroll progress, floating call button
       ------------------------------------------------------------------ */
    var ticking = false;

    function onScroll() {
        var y = window.scrollY || window.pageYOffset;
        var max = document.documentElement.scrollHeight - window.innerHeight;

        header.classList.toggle('is-scrolled', y > 10);
        progress.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);

        if (fab && hero) {
            fab.classList.toggle('is-visible', y > hero.offsetHeight * 0.6);
        }
        ticking = false;
    }

    window.addEventListener('scroll', function () {
        if (!ticking) {
            window.requestAnimationFrame(onScroll);
            ticking = true;
        }
    }, { passive: true });
    onScroll();

    /* ------------------------------------------------------------------
       Highlight current section in the nav
       ------------------------------------------------------------------ */
    var navLinks = document.querySelectorAll('.site-nav a');
    if ('IntersectionObserver' in window && navLinks.length) {
        var sectionObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                navLinks.forEach(function (link) {
                    link.classList.toggle('is-current', link.getAttribute('href') === '#' + entry.target.id);
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px' });

        navLinks.forEach(function (link) {
            var target = document.querySelector(link.getAttribute('href'));
            if (target) sectionObserver.observe(target);
        });
    }

    /* ------------------------------------------------------------------
       Scroll reveal
       ------------------------------------------------------------------ */
    var revealItems = document.querySelectorAll('[data-reveal]');

    if (!('IntersectionObserver' in window) || reduceMotion) {
        revealItems.forEach(function (el) { el.classList.add('is-in'); });
    } else {
        var revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-in');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

        revealItems.forEach(function (el) { revealObserver.observe(el); });
    }

    /* ------------------------------------------------------------------
       Hero: soft parallax that follows the cursor
       ------------------------------------------------------------------ */
    var parallax = document.querySelector('.hero__parallax');
    if (parallax && hero && finePointer && !reduceMotion) {
        hero.addEventListener('pointermove', function (e) {
            var rect = hero.getBoundingClientRect();
            var x = (e.clientX - rect.left) / rect.width - 0.5;
            var y = (e.clientY - rect.top) / rect.height - 0.5;
            parallax.style.setProperty('--mx', (x * -26).toFixed(1) + 'px');
            parallax.style.setProperty('--my', (y * -26).toFixed(1) + 'px');
        });
        hero.addEventListener('pointerleave', function () {
            parallax.style.setProperty('--mx', '0px');
            parallax.style.setProperty('--my', '0px');
        });
    }

    /* ------------------------------------------------------------------
       Service cards: spotlight that follows the cursor
       ------------------------------------------------------------------ */
    if (finePointer) {
        document.querySelectorAll('.service-card').forEach(function (card) {
            card.addEventListener('pointermove', function (e) {
                var rect = card.getBoundingClientRect();
                card.style.setProperty('--x', (e.clientX - rect.left) + 'px');
                card.style.setProperty('--y', (e.clientY - rect.top) + 'px');
            });
        });
    }

    /* ------------------------------------------------------------------
       Portfolio: isotope grid, filter with sliding indicator,
       staggered reveal and per-image loading state
       ------------------------------------------------------------------ */
    var $grid = $('.works-grid');
    var gridItems = document.querySelectorAll('.works-item');

    $grid.isotope({
        layoutMode: 'masonry',
        itemSelector: '.grid-item',
        percentPosition: true,
        transitionDuration: reduceMotion ? 0 : '0.6s',
        stagger: reduceMotion ? 0 : 25,
        masonry: {
            columnWidth: '.grid-sizer'
        }
    });

    // Images have width/height attributes, so the layout is right before they load.
    // Re-layout anyway in case a photo renders with a different ratio.
    var layoutQueued = false;
    function queueLayout() {
        if (layoutQueued) return;
        layoutQueued = true;
        window.requestAnimationFrame(function () {
            $grid.isotope('layout');
            layoutQueued = false;
        });
    }

    gridItems.forEach(function (item) {
        var img = item.querySelector('img');
        var figure = item.querySelector('figure');
        function done() {
            figure.classList.add('is-loaded');
            queueLayout();
        }
        if (img.complete && img.naturalWidth) {
            done();
        } else {
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
        }
    });

    function revealAll() {
        gridItems.forEach(function (item) { item.classList.add('is-in'); });
    }

    if (!('IntersectionObserver' in window) || reduceMotion) {
        revealAll();
    } else {
        var gridObserver = new IntersectionObserver(function (entries) {
            var batch = 0;
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.style.setProperty('--rd', (batch++ * 70) + 'ms');
                    entry.target.classList.add('is-in');
                    gridObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });

        gridItems.forEach(function (item) { gridObserver.observe(item); });
    }

    // Reveal animations are wired up: tell the fail-safe in <head> not to undo them.
    window.siteReady = true;

    var filter = document.querySelector('.works-filter');
    var indicator = document.querySelector('.works-filter__indicator');

    function moveIndicator(button) {
        if (!filter || !indicator || !button) return;
        indicator.style.width = button.offsetWidth + 'px';
        indicator.style.setProperty('--ix', button.parentNode.offsetLeft + 'px');
    }

    if (filter) {
        moveIndicator(filter.querySelector('button.is-active'));

        filter.addEventListener('click', function (e) {
            var button = e.target.closest('button[data-filter]');
            if (!button) return;

            filter.querySelectorAll('button').forEach(function (b) {
                b.classList.toggle('is-active', b === button);
                b.setAttribute('aria-selected', b === button ? 'true' : 'false');
            });
            moveIndicator(button);

            // keep the chosen pill in view on narrow screens
            var left = button.parentNode.offsetLeft - (filter.clientWidth - button.offsetWidth) / 2;
            filter.scrollTo({ left: left, behavior: reduceMotion ? 'auto' : 'smooth' });

            // items revealed by filtering should not wait for the scroll observer
            gridItems.forEach(function (item) { item.style.setProperty('--rd', '0ms'); });
            revealAll();

            $grid.isotope({ filter: button.getAttribute('data-filter') });
        });

        window.addEventListener('resize', function () {
            moveIndicator(filter.querySelector('button.is-active'));
        });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
                moveIndicator(filter.querySelector('button.is-active'));
                queueLayout();
            });
        }
    }

    /* ------------------------------------------------------------------
       Fancybox gallery
       ------------------------------------------------------------------ */
    Fancybox.bind('[data-fancybox="single"]', {
        groupAttr: false
    });

    Fancybox.bind('[data-fancybox="gallery"]', {
        Hash: false,
        Thumbs: false,

        contentClick: 'toggleCover',
        wheel: 'slide',

        Carousel: {
            transition: 'slide'
        },
        Images: {
            initialSize: 'fit',
            zoom: false
        },
        showClass: 'f-fadeIn',

        Toolbar: {
            display: {
                left: ['infobar'],
                middle: [],
                right: ['fullscreen', 'close']
            }
        }
    });

    /* ------------------------------------------------------------------
       Footer year
       ------------------------------------------------------------------ */
    document.querySelectorAll('[data-year]').forEach(function (el) {
        el.textContent = new Date().getFullYear();
    });
});
