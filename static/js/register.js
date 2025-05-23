const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirm-password');
const loginForm = document.getElementById('register-form');
const errorDiv = document.getElementById('error');
const passwordRequirementsDiv = document.getElementById('password-requirements');

loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = usernameInput.value;
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;
    if (password !== confirmPassword) {
        confirmPasswordInput.setCustomValidity('Passorda må vera like');
        return;
    }
    
    register(username, password);
});

function register(username, password) {
    fetch('/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = '/login';
        } else {
            errorDiv.textContent = data.message;
            errorDiv.style.display = 'block';
            if (data.message == "Password doesn't meet requirements") {
                passwordRequirementsDiv.style.display = 'block';
            }
        }
    });
}

function validatePassword(password) {
    if (password.length < 8) {
        passwordInput.setCustomValidity('Passordet må vera minst 8 tegn langt');
        return
    }
    if (!/[0-9]/.test(password)) {
        passwordInput.setCustomValidity('Passordet må innehalde minst eit tal');
        return
    }
    if (!/[a-z]/.test(password)) {
        passwordInput.setCustomValidity('Passordet må innehalde minst ein liten bokstav');
        return
    }
    if (!/[A-Z]/.test(password)) {
        passwordInput.setCustomValidity('Passordet må innehalde minst ein stor bokstav');
        return
    }
    passwordInput.setCustomValidity('')
}