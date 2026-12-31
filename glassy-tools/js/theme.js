(function () {
    const STORAGE_KEY = 'edityourpdf-theme';
    const THEMES = [
        { id: 'ocean', label: 'Ocean' },
        { id: 'sunset', label: 'Sunset' },
        { id: 'midnight', label: 'Midnight' }
    ];

    function applyTheme(theme) {
        const valid = THEMES.some(t => t.id === theme) ? theme : 'ocean';
        if (document.body) document.body.dataset.theme = valid;
        document.querySelectorAll('.theme-dot').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === valid);
        });
        try { localStorage.setItem(STORAGE_KEY, valid); } catch (e) {}
    }

    // Apply immediately to avoid flash
    let saved = 'ocean';
    try { saved = localStorage.getItem(STORAGE_KEY) || 'ocean'; } catch (e) {}
    if (document.body) document.body.dataset.theme = saved;

    document.addEventListener('DOMContentLoaded', () => {
        // Inject floating switcher on pages that don't have one inline
        if (!document.getElementById('theme-switcher')) {
            const wrap = document.createElement('div');
            wrap.id = 'theme-switcher';
            wrap.className = 'theme-pills theme-pills-floating';
            wrap.title = 'Switch theme';
            wrap.innerHTML = THEMES.map(t =>
                `<button type="button" class="theme-dot" data-theme="${t.id}" title="${t.label}" aria-label="${t.label} theme"></button>`
            ).join('');
            document.body.appendChild(wrap);
        }

        applyTheme(saved);

        document.querySelectorAll('#theme-switcher .theme-dot').forEach(btn => {
            btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
        });
    });
})();
