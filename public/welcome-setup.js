/* =============================================
   ABLE Welcome Setup — In-App Profile Setup Modal
   Fires on first dashboard visit for new users.
   Flag: localStorage 'able_needs_setup'
   3 screens: About You → WHODAS Assessment → Celebration
   ============================================= */

(function () {
    'use strict';

    var HOBBIES = [
        { v: 'Reading',      e: '📚' },
        { v: 'Fitness',      e: '💪' },
        { v: 'Yoga',         e: '🧘' },
        { v: 'Music',        e: '🎵' },
        { v: 'Art',          e: '🎨' },
        { v: 'Cooking',      e: '🍳' },
        { v: 'Travel',       e: '✈️' },
        { v: 'Gaming',       e: '🎮' },
        { v: 'Meditation',   e: '🕯️' },
        { v: 'Nature',       e: '🌿' },
        { v: 'Writing',      e: '✍️' },
        { v: 'Dancing',      e: '💃' },
        { v: 'Photography',  e: '📷' },
        { v: 'Sports',       e: '⚽' },
        { v: 'Movies',       e: '🎬' },
        { v: 'Fashion',      e: '👗' }
    ];

    var INTERESTS = [
        { v: 'Mental wellness',   e: '🧠' },
        { v: 'Therapy',           e: '💚' },
        { v: 'Body fitness',      e: '💪' },
        { v: 'Career guidance',   e: '💼' },
        { v: 'Relationships',     e: '❤️' },
        { v: 'Self-confidence',   e: '⭐' },
        { v: 'Parenting help',    e: '👶' },
        { v: 'Community',         e: '👥' },
        { v: 'New hobbies',       e: '🌱' },
        { v: 'Stress relief',     e: '🧊' }
    ];

    var WHODAS = [
        { q: 'Concentrating on something for ten minutes', domain: 'Understanding & Communicating' },
        { q: 'Remembering to do important things', domain: 'Understanding & Communicating' },
        { q: 'Analyzing and finding solutions to problems', domain: 'Understanding & Communicating' },
        { q: 'Dealing with people you do not know', domain: 'Getting Along with People' },
        { q: 'Maintaining a friendship', domain: 'Getting Along with People' },
        { q: 'Getting along with people close to you', domain: 'Getting Along with People' },
        { q: 'Taking care of household responsibilities', domain: 'Life Activities' },
        { q: 'Doing your most important daily tasks well', domain: 'Life Activities' },
        { q: 'Joining in community activities', domain: 'Participation in Society' },
        { q: 'Being emotionally affected by your health', domain: 'Participation in Society' }
    ];

    var DIFF_OPTS = [
        { v: 0, label: 'None' },
        { v: 1, label: 'Mild' },
        { v: 2, label: 'Moderate' },
        { v: 3, label: 'Severe' },
        { v: 4, label: 'Extreme / Cannot do' }
    ];

    // ---- State ----
    var screen = 1; // 1 = About You, 2 = WHODAS, 3 = Celebration
    var modal, overlay;

    // ---- Entry ----
    function shouldStart() {
        return localStorage.getItem('able_needs_setup') === 'true';
    }

    function init() {
        if (!shouldStart()) return;
        buildModal();
        renderScreen(1);
        requestAnimationFrame(function () {
            overlay.style.opacity = '1';
            modal.style.opacity = '1';
            modal.style.transform = 'translateY(0)';
        });
    }

    // ---- Build skeleton ----
    function buildModal() {
        // Inject styles
        if (!document.getElementById('ws-styles')) {
            var s = document.createElement('style');
            s.id = 'ws-styles';
            s.textContent = [
                '@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap");',
                // Full-screen overlay — replaces modal popup
                '.ws-overlay{position:fixed;inset:0;background:#F8F9FB;z-index:99998;overflow-y:auto;opacity:0;transition:opacity .35s ease;}',
                // Modal is the full page — no card, no shadow
                '.ws-modal{min-height:100vh;width:100%;background:#F8F9FB;opacity:0;transform:translateY(18px);transition:opacity .35s ease,transform .4s cubic-bezier(.34,1.56,.64,1);font-family:"Inter",sans-serif;display:flex;flex-direction:column;}',
                // Header spans full width
                '.ws-header{background:linear-gradient(135deg,#E67E22 0%,#C05621 100%);padding:2.5rem 0 2rem;color:#fff;width:100%;}',
                '.ws-header-inner{max-width:780px;margin:0 auto;padding:0 2rem;}',
                '.ws-logo{font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.75;margin-bottom:.6rem;}',
                '.ws-title{font-size:2rem;font-weight:800;margin:0 0 .3rem;line-height:1.2;}',
                '.ws-subtitle{font-size:.92rem;opacity:.88;margin:0;}',
                '.ws-progress{display:flex;gap:.6rem;margin-top:1.5rem;align-items:center;max-width:300px;}',
                '.ws-pip{height:5px;border-radius:3px;background:rgba(255,255,255,.3);flex:1;transition:background .4s;}',
                '.ws-pip.active{background:#fff;}',
                // Content area centered
                '.ws-body{padding:2.5rem 2rem;max-width:780px;margin:0 auto;width:100%;box-sizing:border-box;flex:1;}',
                '.ws-section-title{font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#9CA3AF;margin:0 0 .75rem;}',
                '.ws-label{font-size:.92rem;font-weight:600;color:#111827;margin:0 0 .5rem;display:block;}',
                '.ws-select{width:100%;padding:.75rem 1rem;border:1.5px solid #E5E7EB;border-radius:12px;font-size:.88rem;font-family:inherit;color:#111827;background:#fff;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'8\' viewBox=\'0 0 12 8\'%3E%3Cpath d=\'M1 1l5 5 5-5\' stroke=\'%239CA3AF\' stroke-width=\'1.5\' fill=\'none\' stroke-linecap=\'round\'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right .9rem center;cursor:pointer;transition:border-color .2s,box-shadow .2s;box-shadow:0 1px 3px rgba(0,0,0,.06);}',
                '.ws-select:focus{outline:none;border-color:#E67E22;box-shadow:0 0 0 3px rgba(230,126,34,.15);}',
                '.ws-chips{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.25rem;}',
                '.ws-chip{padding:.5rem .9rem;border:1.5px solid #E5E7EB;border-radius:100px;font-size:.82rem;font-weight:500;cursor:pointer;transition:all .2s;background:#fff;color:#374151;user-select:none;box-shadow:0 1px 3px rgba(0,0,0,.05);}',
                '.ws-chip:hover{border-color:#E67E22;color:#E67E22;background:#FFF7ED;}',
                '.ws-chip.on{background:#FFF7ED;border-color:#E67E22;color:#C2410C;font-weight:600;}',
                '.ws-form-row{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem;margin-bottom:1.25rem;}',
                '@media(max-width:600px){.ws-form-row{grid-template-columns:1fr;}}',
                '.ws-form-group{margin-bottom:1.25rem;}',
                '.ws-input{width:100%;padding:.75rem 1rem;border:1.5px solid #E5E7EB;border-radius:12px;font-size:.88rem;font-family:inherit;color:#111827;background:#fff;box-sizing:border-box;transition:border-color .2s,box-shadow .2s;box-shadow:0 1px 3px rgba(0,0,0,.06);}',
                '.ws-input:focus{outline:none;border-color:#E67E22;box-shadow:0 0 0 3px rgba(230,126,34,.15);}',
                '.ws-divider{height:1px;background:#E5E7EB;margin:2rem 0;}',
                '.ws-domain-title{font-size:.8rem;font-weight:700;color:#6B7280;margin:.75rem 0 .75rem;padding:.35rem .7rem;background:#EEF2F7;border-radius:8px;display:inline-block;}',
                '.ws-q{display:flex;gap:.75rem;align-items:center;margin-bottom:.6rem;padding:.75rem 1rem;border-radius:12px;background:#fff;border:1px solid #F3F4F6;transition:border-color .2s,box-shadow .2s;}',
                '.ws-q:hover{border-color:#FDDCB5;box-shadow:0 2px 8px rgba(230,126,34,.08);}',
                '.ws-q-text{flex:1;font-size:.87rem;color:#374151;font-weight:500;line-height:1.45;}',
                '.ws-q-select{width:155px;flex-shrink:0;padding:.5rem .75rem;border:1.5px solid #E5E7EB;border-radius:10px;font-size:.78rem;font-family:inherit;background:#fff;appearance:none;cursor:pointer;transition:border-color .2s;}',
                '.ws-q-select:focus{outline:none;border-color:#E67E22;}',
                '@media(max-width:560px){.ws-q{flex-direction:column;align-items:stretch;}.ws-q-select{width:100%;}}',
                // Footer — full width, sticky at bottom
                '.ws-footer-wrap{border-top:1px solid #E5E7EB;background:#fff;padding:1.25rem 2rem;position:sticky;bottom:0;z-index:10;}',
                '.ws-footer{max-width:780px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:1rem;}',
                '.ws-step-label{font-size:.82rem;color:#9CA3AF;font-weight:500;}',
                '.ws-btn{padding:.8rem 2.25rem;border-radius:12px;font-size:.95rem;font-weight:700;cursor:pointer;transition:all .2s;border:none;font-family:inherit;}',
                '.ws-btn-primary{background:linear-gradient(135deg,#E67E22,#C05621);color:#fff;box-shadow:0 4px 14px rgba(230,126,34,.35);}',
                '.ws-btn-primary:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(230,126,34,.45);}',
                '.ws-btn-primary:active{transform:translateY(0);}',
                '.ws-btn-primary:disabled{opacity:.6;cursor:not-allowed;transform:none;}',
                // Celebration screen
                '.ws-celebrate{text-align:center;padding:4rem 2rem;max-width:520px;margin:0 auto;}',
                '.ws-celebrate-icon{font-size:5rem;margin-bottom:1.25rem;display:block;animation:ws-bounce .65s ease infinite alternate;}',
                '@keyframes ws-bounce{from{transform:translateY(0)}to{transform:translateY(-14px)}}',
                '.ws-celebrate h2{font-size:2rem;font-weight:800;color:#111827;margin:0 0 .6rem;}',
                '.ws-celebrate p{font-size:.97rem;color:#6B7280;margin:0 0 1.5rem;line-height:1.65;}',
                '.ws-severity-badge{display:inline-block;padding:.5rem 1.5rem;border-radius:100px;font-size:.88rem;font-weight:700;margin-bottom:1.5rem;}',
                '.ws-severity-badge.mild{background:#D1FAE5;color:#065F46;}',
                '.ws-severity-badge.moderate{background:#FEF3C7;color:#92400E;}',
                '.ws-severity-badge.severe{background:#FEE2E2;color:#991B1B;}',
            ].join('');
            document.head.appendChild(s);
        }

        overlay = document.createElement('div');
        overlay.className = 'ws-overlay';

        modal = document.createElement('div');
        modal.className = 'ws-modal';

        overlay.appendChild(modal);
        document.body.appendChild(overlay);
    }

    // ---- Render screen ----
    function renderScreen(n) {
        screen = n;
        modal.innerHTML = '';

        // Header — full width with inner container
        var header = el('div', 'ws-header');
        var headerInner = el('div', 'ws-header-inner');
        headerInner.innerHTML =
            '<div class="ws-logo">ABLE · Welcome Setup</div>' +
            (n === 1 ? '<h2 class="ws-title">Tell us about yourself 👤</h2><p class="ws-subtitle">This helps us personalize your entire wellness journey.</p>' :
             n === 2 ? '<h2 class="ws-title">Wellness Assessment 🧠</h2><p class="ws-subtitle">WHODAS 2.0 — helps us understand your wellness needs right now.</p>' :
                       '<h2 class="ws-title">You\'re all set! 🎉</h2><p class="ws-subtitle">Your ABLE profile is ready. Let\'s explore your dashboard.</p>') +
            '<div class="ws-progress">' +
                '<div class="ws-pip' + (n >= 1 ? ' active' : '') + '"></div>' +
                '<div class="ws-pip' + (n >= 2 ? ' active' : '') + '"></div>' +
                '<div class="ws-pip' + (n >= 3 ? ' active' : '') + '"></div>' +
            '</div>';
        header.appendChild(headerInner);
        modal.appendChild(header);

        // Body — centered content
        var body = el('div', 'ws-body');
        if (n === 1)      renderAboutYou(body);
        else if (n === 2) renderWHODAS(body);
        else              renderCelebration(body);
        modal.appendChild(body);

        if (n < 3) {
            // Footer — sticky at bottom, full width
            var footerWrap = el('div', 'ws-footer-wrap');
            var footer = el('div', 'ws-footer');
            footer.innerHTML =
                '<span class="ws-step-label">Step ' + n + ' of 2</span>' +
                '<button class="ws-btn ws-btn-primary" id="wsNext">' +
                    (n === 1 ? 'Continue →' : 'Complete Setup') +
                '</button>';
            footerWrap.appendChild(footer);
            modal.appendChild(footerWrap);

            document.getElementById('wsNext').addEventListener('click', function () {
                if (n === 1) nextFromAboutYou();
                else         finishSetup();
            });
        } else {
            // Screen 3 — bind Start Tour button AFTER body is in the DOM
            var tourBtn = body.querySelector('#wsStartTour');
            if (tourBtn) {
                tourBtn.addEventListener('click', function () {
                    overlay.style.opacity = '0';
                    modal.style.opacity = '0';
                    setTimeout(function () {
                        overlay.remove();
                        if (typeof window.startOnboardingTour === 'function') {
                            window.startOnboardingTour();
                        }
                    }, 350);
                });
            }
        }

        // Scroll page to top on screen change
        overlay.scrollTop = 0;
    }

    // ---- Screen 1: About You ----
    function renderAboutYou(body) {
        body.innerHTML =
            '<div class="ws-section-title">Personal Details</div>' +
            '<div class="ws-form-row">' +
                '<div class="ws-form-group"><label class="ws-label" for="wsGender">Gender</label>' +
                '<select class="ws-select" id="wsGender">' +
                    '<option value="">Prefer not to say</option>' +
                    '<option value="male">Male</option>' +
                    '<option value="female">Female</option>' +
                    '<option value="non-binary">Non-binary</option>' +
                    '<option value="prefer-not-to-say">Other</option>' +
                '</select></div>' +
                '<div class="ws-form-group"><label class="ws-label" for="wsDOB">Date of Birth</label>' +
                '<input class="ws-input" type="date" id="wsDOB" max="2014-01-01"></div>' +
            '</div>' +
            '<div class="ws-divider"></div>' +
            '<div class="ws-section-title">Hobbies &amp; Interests</div>' +
            '<label class="ws-label">What do you enjoy? <small style="font-weight:400;color:#9CA3AF">(pick any)</small></label>' +
            '<div class="ws-chips" id="wsHobbies">' +
                HOBBIES.map(function (h) { return '<span class="ws-chip" data-v="' + h.v + '">' + h.e + ' ' + h.v + '</span>'; }).join('') +
            '</div>' +
            '<label class="ws-label">What are you looking for? <small style="font-weight:400;color:#9CA3AF">(pick any)</small></label>' +
            '<div class="ws-chips" id="wsInterests">' +
                INTERESTS.map(function (i) { return '<span class="ws-chip" data-v="' + i.v + '">' + i.e + ' ' + i.v + '</span>'; }).join('') +
            '</div>';

        body.querySelectorAll('.ws-chip').forEach(function (chip) {
            chip.addEventListener('click', function () { chip.classList.toggle('on'); });
        });
    }

    function nextFromAboutYou() {
        // Save About You values temporarily
        window._wsData = window._wsData || {};
        window._wsData.gender = document.getElementById('wsGender').value;
        window._wsData.dateOfBirth = document.getElementById('wsDOB').value || undefined;
        window._wsData.hobbies = [].slice.call(document.querySelectorAll('#wsHobbies .ws-chip.on')).map(function (c) { return c.dataset.v; });
        window._wsData.interests = [].slice.call(document.querySelectorAll('#wsInterests .ws-chip.on')).map(function (c) { return c.dataset.v; });
        renderScreen(2);
    }

    // ---- Screen 2: WHODAS ----
    function renderWHODAS(body) {
        var currentDomain = '';
        var html = '<div class="ws-section-title">Rate difficulty in the last 30 days</div>';

        WHODAS.forEach(function (item, idx) {
            if (item.domain !== currentDomain) {
                currentDomain = item.domain;
                html += '<div class="ws-domain-title">' + currentDomain + '</div>';
            }
            html += '<div class="ws-q">' +
                '<span class="ws-q-text">' + (idx + 1) + '. ' + item.q + '</span>' +
                '<select class="ws-q-select" id="wsQ' + (idx + 1) + '" required>' +
                    '<option value="">Select...</option>' +
                    DIFF_OPTS.map(function (o) { return '<option value="' + o.v + '">' + o.label + '</option>'; }).join('') +
                '</select>' +
            '</div>';
        });

        body.innerHTML = html;
    }

    function finishSetup() {
        // Validate all WHODAS answered
        var score = 0;
        var allAnswered = true;
        for (var i = 1; i <= 10; i++) {
            var sel = document.getElementById('wsQ' + i);
            if (!sel || sel.value === '') { allAnswered = false; break; }
            score += parseInt(sel.value);
        }

        if (!allAnswered) {
            showSetupError('Please answer all 10 questions to continue.');
            return;
        }

        var pct = (score / 40) * 100;
        var severity = pct >= 60 ? 'severe' : pct >= 30 ? 'moderate' : 'mild';

        var data = window._wsData || {};
        data.whodasScore   = score;
        data.severityLevel = severity;
        data.whodasAnswers = {};
        for (var j = 1; j <= 10; j++) {
            data.whodasAnswers['q' + j] = parseInt(document.getElementById('wsQ' + j).value);
        }

        var btn = document.getElementById('wsNext');
        btn.textContent = 'Saving...';
        btn.disabled = true;

        var token = localStorage.getItem('token');
        fetch('/api/me', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
            body: JSON.stringify({
                gender:      data.gender      || '',
                dateOfBirth: data.dateOfBirth || undefined,
                hobbies:     data.hobbies     || [],
                interests:   data.interests   || [],
                assessment: {
                    completed:     true,
                    whodasScore:   data.whodasScore,
                    severityLevel: data.severityLevel,
                    whodasAnswers: data.whodasAnswers,
                    completedAt:   new Date().toISOString()
                }
            })
        })
        .then(function (r) {
            if (!r.ok) throw new Error('Server error: ' + r.status);
            return r.json();
        })
        .then(function () {
            localStorage.setItem('severityLevel', severity);
            localStorage.setItem('whodasScore', score);
            localStorage.removeItem('able_needs_setup');
            renderScreen(3);
        })
        .catch(function (err) {
            // Show error to user — do NOT silently proceed, their data wasn't saved
            btn.textContent = 'Complete Setup';
            btn.disabled = false;
            showSetupError('Could not save your profile. Please check your connection and try again.');
            console.error('[ABLE Setup] API save failed:', err);
        });
    }

    // ---- Screen 3: Celebration ----
    function renderCelebration(body) {
        var severity = localStorage.getItem('severityLevel') || 'mild';
        var badgeLabel = severity.charAt(0).toUpperCase() + severity.slice(1) + ' Wellness Level';
        var badgeDesc = {
            mild:     'Great news — your wellness baseline is strong. We\'ll help you build on it.',
            moderate: 'We\'ll craft a balanced plan to support your wellbeing every step of the way.',
            severe:   'We\'ve matched you with therapists and resources for strong support.'
        };

        body.innerHTML = '';
        var cel = el('div', 'ws-celebrate');
        cel.innerHTML =
            '<div class="ws-celebrate-icon">🌟</div>' +
            '<h2>Your profile is ready!</h2>' +
            '<p>We\'ve personalized your dashboard based on your answers.<br>Here\'s your wellness snapshot:</p>' +
            '<div class="ws-severity-badge ' + severity + '">' + badgeLabel + '</div>' +
            '<p style="font-size:.85rem;color:#9CA3AF;margin-bottom:2rem">' + (badgeDesc[severity] || '') + '</p>' +
            '<button class="ws-btn ws-btn-primary" id="wsStartTour" style="font-size:1rem;padding:.9rem 2.5rem">🚀 Start Dashboard Tour</button>';
        body.appendChild(cel);
    }

    // ---- Helpers ----
    function el(tag, cls) {
        var d = document.createElement(tag);
        d.className = cls;
        return d;
    }

    function showSetupError(msg) {
        var existing = document.getElementById('wsError');
        if (existing) existing.remove();
        var err = document.createElement('div');
        err.id = 'wsError';
        err.style.cssText = 'background:#FEF2F2;color:#B91C1C;border-radius:10px;padding:.75rem 1rem;font-size:.84rem;font-weight:500;margin-bottom:1rem;text-align:center;max-width:780px;margin-left:auto;margin-right:auto;';
        err.textContent = msg;
        var footerWrap = modal.querySelector('.ws-footer-wrap');
        if (footerWrap) footerWrap.insertAdjacentElement('beforebegin', err);
    }

    // ---- Auto-init ----
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 600); });
    } else {
        setTimeout(init, 600);
    }

})();
