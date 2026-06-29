const loginForm = document.getElementById('register-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirm-password');

usernameInput.addEventListener('input', () => { usernameInput.setCustomValidity(''); });
passwordInput.addEventListener('input', () => { passwordInput.setCustomValidity(''); });
confirmPasswordInput.addEventListener('input', () => { confirmPasswordInput.setCustomValidity(''); });

loginForm.addEventListener('submit', event => {
    event.preventDefault();

    const username = usernameInput.value;
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (password.length < 10) {
        passwordInput.setCustomValidity('Passordet må ha minst 10 teikn');
        passwordInput.reportValidity();
        return;
    }
    if (password !== confirmPassword) {
        confirmPasswordInput.setCustomValidity('Passorda må vera like');
        confirmPasswordInput.reportValidity();
        return;
    }
    
    fetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = '/login';
        } else {
            usernameInput.setCustomValidity(data.message);
            usernameInput.reportValidity();
        }
    })
    .catch(() => {
        passwordInput.setCustomValidity('Noko gjekk galt');
        passwordInput.reportValidity();
        setTimeout(() => { passwordInput.setCustomValidity(''); }, 0);
    });
});
