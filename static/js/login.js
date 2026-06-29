const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');

usernameInput.addEventListener('input', () => { passwordInput.setCustomValidity(''); });
passwordInput.addEventListener('input', () => { passwordInput.setCustomValidity(''); });

loginForm.addEventListener('submit', event => {
    event.preventDefault();

    const username = usernameInput.value;
    const password = passwordInput.value;

    fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = data.redirect;
        } else {
            passwordInput.setCustomValidity(data.message);
            passwordInput.reportValidity();
        }
    })
    .catch(() => {
        passwordInput.setCustomValidity('Noko gjekk galt');
        passwordInput.reportValidity();
        setTimeout(() => { passwordInput.setCustomValidity(''); }, 0);
    });
});
