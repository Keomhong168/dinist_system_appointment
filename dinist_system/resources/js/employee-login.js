// Dismiss the shared loader once the login illustration is ready.
function finishLoading() {
    document.querySelector('.staff-loading')?.remove();
}

if (document.readyState === 'complete') {
    finishLoading();
} else {
    window.addEventListener('load', finishLoading, { once: true });
    window.setTimeout(finishLoading, 3000);
}

const form = document.querySelector('[data-staff-login]');
const password = form.elements.password;
const toggle = form.querySelector('[data-show-password]');
const submit = form.querySelector('button[type="submit"]');
const idle = submit.querySelector('[data-login-idle]');
const pending = submit.querySelector('[data-login-pending]');

function setPasswordVisibility(visible) {
    password.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-label', visible ? toggle.dataset.hidePassword : toggle.dataset.showPassword);
    toggle.classList.toggle('is-visible', visible);
}

function setSubmitting(submitting) {
    form.setAttribute('aria-busy', String(submitting));
    submit.disabled = submitting;
    idle.hidden = submitting;
    pending.hidden = !submitting;
}

toggle.hidden = false;
toggle.addEventListener('click', () => setPasswordVisibility(password.type === 'password'));

form.addEventListener('submit', () => {
    setPasswordVisibility(false);
    setSubmitting(true);
});

window.addEventListener('pageshow', () => setSubmitting(false));

// Translate in place, preserving field values, focus and password visibility.
const languages = document.querySelector('.staff-login-languages');
const translations = JSON.parse(languages.dataset.translations);
languages.addEventListener('click', event => {
    const link = event.target.closest('a[lang]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const lang = link.lang;
    if (!['km', 'en'].includes(lang) || lang === document.documentElement.lang) return;

    const previous = translations[document.documentElement.lang];
    const copy = translations[lang];
    document.documentElement.lang = lang;
    document.title = `${copy.title} · ${copy.clinic}`;
    languages.querySelector('[aria-current]')?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'page');
    languages.setAttribute('aria-label', copy.language);
    document.querySelector('.staff-login-brand-name').textContent = copy.clinic;
    document.querySelector('#staff-login-title').textContent = copy.title;
    document.querySelector('.staff-login-content header p').textContent = copy.intro;
    for (const field of ['email', 'password']) {
        const input = form.elements[field];
        input.labels[0].textContent = copy[field];
        input.placeholder = copy[field + '_placeholder'];
    }
    for (const error of form.querySelectorAll('.staff-login-error')) {
        const key = Object.keys(previous).find(key => previous[key] === error.textContent.trim());
        if (key) error.textContent = copy[key];
    }
    idle.textContent = copy.title;
    pending.textContent = copy.submitting;
    toggle.dataset.showPassword = copy.show_password;
    toggle.dataset.hidePassword = copy.hide_password;
    setPasswordVisibility(password.type === 'text');

    // Keep reloads and server validation aligned with the visible language.
    document.cookie = `staff_language=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    history.replaceState(history.state, '', link.href);
});
