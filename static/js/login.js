const loginForm = document.getElementById('login-form');
const errorDiv = document.getElementById('error');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');

loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const username = usernameInput.value;
    const password = passwordInput.value;
    login(username, password);
});

function login(username, password) {
    fetch('/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // FIXME : Fix default return spot
            window.location.href = '/';
        } else {
            errorDiv.textContent = data.message;
            errorDiv.style.display = 'block';
        }
    });
    passwordInput.value = '';
}