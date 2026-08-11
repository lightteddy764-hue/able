/* =============================================
   ABLE Onboarding Tour — Logic
   Triggers once for new users after signup.
   Stored flag: localStorage 'able_tour_done'
   Manual trigger: window.startOnboardingTour()
   ============================================= */

(function () {
    'use strict';

    /* ---- Tour Steps ---- */
    var STEPS = [
        {
            target:   null,
            position: 'center',
            title:    '👋 Welcome to ABLE!',
            desc:     "You're all set! Let's take a quick 60-second tour so you know exactly where everything is on your dashboard."
        },
        {
            target:   '#sidebar',
            position: 'right',
            title:    '🧭 Your Module Hub',
            desc:     'All your wellness modules live in this sidebar — Healing Zone, Community, Body-Mind, Music, Marketplace and more. One click away, always.'
        },
        {
            target:   '#tourHero',
            position: 'bottom',
            title:    '📊 Your Wellness Score',
            desc:     'See your personal wellness score, daily streak, tasks completed, and sessions booked — all tracked here automatically.'
        },
        {
            target:   '#tourMood',
            position: 'top',
            title:    '😊 Daily Mood Check-in',
            desc:     "Log how you're feeling every day. This powers your weekly progress chart and keeps your recommendations fresh."
        },
        {
            target:   '#tourQuickActions',
            position: 'bottom',
            title:    '⚡ Quick Actions',
            desc:     'Jump straight to booking a therapist, taking a wellness assessment, joining the community, or starting a meditation session.'
        },
        {
            target:   '#tourRadar',
            position: 'left',
            title:    '🕸️ Wellness Balance Radar',
            desc:     'Your 5-dimension wellness chart. The bigger and rounder the shape, the more balanced your overall wellbeing!'
        },
        {
            target:   '#tourWellnessPlan',
            position: 'top',
            title:    '📋 Today\'s Wellness Plan',
            desc:     'Your personalized daily task list. Check off items to build your streak and boost your wellness score!'
        },
        {
            target:   '#tourServices',
            position: 'bottom',
            title:    '🏥 Your Wellness Services',
            desc:     'Your full suite of wellness tools — Healing Zone, Body-Mind, Community, Youth Support & My Voice. Click any card to jump straight in.'
        },
        {
            target:   '#therapistRecCard',
            position: 'right',
            title:    '👨‍⚕️ Recommended Therapist',
            desc:     'ABLE matches you with a therapist based on your wellness profile and assessment score. Book a session with one tap!'
        },
        {
            target:   '#tourWeeklyProgress',
            position: 'left',
            title:    '📈 Weekly Wellness Progress',
            desc:     'Your mood logs are plotted here as a weekly chart. The more you check in, the richer your progress data becomes.'
        },
        {
            target:   '#tourJourney',
            position: 'right',
            title:    '🗺️ Your Wellness Journey',
            desc:     'Track your milestones — from completing your first assessment to your 30-day streak. Every step forward is celebrated here.'
        },
        {
            target:   '#tourCommunity',
            position: 'top',
            title:    '👥 Community Highlights',
            desc:     'See trending discussions, shared stories, and upcoming events from the ABLE community. You\'re never alone on this journey.'
        },
        {
            target:   '#tourMira',
            position: 'right',
            title:    '🤖 Meet Mira, Your AI Buddy',
            desc:     "Mira is your 24/7 wellness companion. Chat with her anytime for support, motivation, or just a friendly check-in."
        }
    ];

    var currentStep = 0;
    var overlay, spotlight, tooltip;

    /* ---- Entry point ---- */
    function shouldStart() {
        // Don't auto-start if the welcome setup modal is still active
        if (localStorage.getItem('able_needs_setup') === 'true') return false;
        return localStorage.getItem('able_new_user') === 'true' &&
               !localStorage.getItem('able_tour_done');
    }

    function init() {
        if (!shouldStart()) return;
        createDOM();
        showStep(0);
    }

    /* ---- DOM Setup ---- */
    function createDOM() {
        overlay = el('div', 'obt-overlay');
        spotlight = el('div', 'obt-spotlight');
        tooltip   = el('div', 'obt-tooltip');

        spotlight.style.display = 'none';

        document.body.appendChild(overlay);
        document.body.appendChild(spotlight);
        document.body.appendChild(tooltip);
    }

    /* ---- Step Navigation ---- */
    function showStep(idx) {
        currentStep = idx;
        var step = STEPS[idx];

        renderTooltip(step, idx);

        if (!step.target) {
            spotlight.style.display = 'none';
            tooltip.className = 'obt-tooltip obt-center';
            positionCenter();
            return;
        }

        var target = document.querySelector(step.target);
        if (!target) {
            // skip if element not found
            if (idx < STEPS.length - 1) showStep(idx + 1);
            else finish();
            return;
        }

        spotlight.style.display = 'block';
        tooltip.className = 'obt-tooltip';

        target.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Detect when scroll has fully stopped before positioning
        waitForScrollEnd(function () {
            requestAnimationFrame(function () {
                positionAround(target, step.position);
            });
        });
    }

    function nextStep() {
        if (currentStep < STEPS.length - 1) showStep(currentStep + 1);
        else finish();
    }

    function prevStep() {
        if (currentStep > 0) showStep(currentStep - 1);
    }

    /* ---- Scroll-end detection ---- */
    function waitForScrollEnd(callback) {
        var lastY = window.scrollY;
        var checks = 0;
        var maxChecks = 30; // safety limit (~3 seconds)

        function check() {
            if (window.scrollY === lastY) {
                checks++;
                if (checks >= 3) {
                    // Stable for 3 consecutive checks (~150ms) — scroll done
                    callback();
                    return;
                }
            } else {
                checks = 0;
                lastY = window.scrollY;
            }
            if (--maxChecks > 0) setTimeout(check, 50);
            else callback(); // fallback
        }

        setTimeout(check, 80);
    }

    function finish() {
        localStorage.setItem('able_tour_done', 'true');
        localStorage.removeItem('able_new_user');
        if (overlay)   overlay.remove();
        if (spotlight) spotlight.remove();
        if (tooltip)   tooltip.remove();
    }

    /* ---- Rendering ---- */
    function renderTooltip(step, idx) {
        var isFirst = (idx === 0);
        var isLast  = (idx === STEPS.length - 1);
        var total   = STEPS.length;

        var dots = STEPS.map(function (_, i) {
            return '<span class="obt-dot' + (i === idx ? ' obt-dot-active' : '') + '"></span>';
        }).join('');

        var welcomeIcon = isFirst
            ? '<div class="obt-welcome-icon">🌟</div>'
            : '';

        var backBtn = (!isFirst)
            ? '<button class="obt-back-btn">← Back</button>'
            : '';

        tooltip.innerHTML =
            welcomeIcon +
            '<div class="obt-header">' +
                '<span class="obt-step-badge">Step ' + (idx + 1) + ' of ' + total + '</span>' +
                '<button class="obt-close" title="Skip tour">✕</button>' +
            '</div>' +
            '<h3 class="obt-title">' + step.title + '</h3>' +
            '<p class="obt-desc">' + step.desc + '</p>' +
            '<div class="obt-dots">' + dots + '</div>' +
            '<div class="obt-footer">' +
                '<button class="obt-skip-btn">Skip Tour</button>' +
                '<div class="obt-nav-btns">' +
                    backBtn +
                    '<button class="obt-next-btn' + (isLast ? ' obt-finish' : '') + '">' +
                        (isLast ? '🎉 Done!' : 'Next →') +
                    '</button>' +
                '</div>' +
            '</div>';

        // Bind events
        tooltip.querySelector('.obt-next-btn').onclick = isLast ? finish : nextStep;
        tooltip.querySelector('.obt-skip-btn').onclick = finish;
        tooltip.querySelector('.obt-close').onclick    = finish;
        if (!isFirst) {
            tooltip.querySelector('.obt-back-btn').onclick = prevStep;
        }
    }

    /* ---- Positioning ---- */
    function positionCenter() {
        tooltip.style.cssText =
            'top:50%;left:50%;transform:translate(-50%,-50%);width:min(420px,92vw);';
    }

    function positionAround(target, pos) {
        var r   = target.getBoundingClientRect();
        var pad = 10;
        var TW  = 344; // tooltip width
        var TH  = 240; // estimated tooltip height
        var GAP = 16;

        // Position spotlight
        spotlight.style.cssText =
            'display:block;' +
            'left:'   + (r.left   - pad) + 'px;' +
            'top:'    + (r.top    - pad) + 'px;' +
            'width:'  + (r.width  + pad * 2) + 'px;' +
            'height:' + (r.height + pad * 2) + 'px;';

        // Compute tooltip position
        var left, top, arrowClass = '';

        if (pos === 'right') {
            left      = r.right + pad + GAP;
            top       = r.top + r.height / 2 - TH / 2;
            arrowClass = 'obt-arrow-left';
            if (left + TW > window.innerWidth - 10) {
                left      = r.left - TW - GAP;
                arrowClass = 'obt-arrow-right';
            }
        } else if (pos === 'left') {
            left      = r.left - TW - GAP;
            top       = r.top + r.height / 2 - TH / 2;
            arrowClass = 'obt-arrow-right';
            if (left < 10) {
                left      = r.right + pad + GAP;
                arrowClass = 'obt-arrow-left';
            }
        } else if (pos === 'bottom') {
            left      = r.left + r.width / 2 - TW / 2;
            top       = r.bottom + pad + GAP;
            arrowClass = 'obt-arrow-top';
            if (top + TH > window.innerHeight - 10) {
                top       = r.top - TH - GAP;
                arrowClass = 'obt-arrow-bottom';
            }
        } else { // top
            left      = r.left + r.width / 2 - TW / 2;
            top       = r.top - TH - GAP;
            arrowClass = 'obt-arrow-bottom';
            if (top < 10) {
                top       = r.bottom + pad + GAP;
                arrowClass = 'obt-arrow-top';
            }
        }

        // Clamp to viewport
        left = Math.max(10, Math.min(left, window.innerWidth  - TW  - 10));
        top  = Math.max(10, Math.min(top,  window.innerHeight - TH - 10));

        tooltip.style.cssText = 'left:' + left + 'px;top:' + top + 'px;width:' + TW + 'px;';

        // Add pointer arrow
        var oldArrow = tooltip.querySelector('.obt-arrow');
        if (oldArrow) oldArrow.remove();
        if (arrowClass) {
            var arrow = document.createElement('span');
            arrow.className = 'obt-arrow ' + arrowClass;
            tooltip.appendChild(arrow);
        }
    }

    /* ---- Utility ---- */
    function el(tag, cls) {
        var d = document.createElement(tag);
        d.className = cls;
        return d;
    }

    /* ---- Public API — call from Settings "Retake Tour" button ---- */
    window.startOnboardingTour = function () {
        // Clean up any existing instance
        var existing = document.querySelectorAll('.obt-overlay, .obt-spotlight, .obt-tooltip');
        existing.forEach(function (e) { e.remove(); });

        localStorage.setItem('able_new_user', 'true');
        localStorage.removeItem('able_tour_done');
        createDOM();
        showStep(0);
    };

    /* ---- Auto-start on DOMContentLoaded ---- */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            setTimeout(init, 800); // Let dashboard widgets render first
        });
    } else {
        setTimeout(init, 800);
    }

})();
