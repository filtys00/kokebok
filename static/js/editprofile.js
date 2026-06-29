const editForm = document.getElementById('edit-user-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const newPasswordInput = document.getElementById('new-password');
const confirmNewPasswordInput = document.getElementById('confirm-new-password');

usernameInput.addEventListener('input', () => { usernameInput.setCustomValidity(''); });
passwordInput.addEventListener('input', () => { passwordInput.setCustomValidity(''); });
newPasswordInput.addEventListener('input', () => { newPasswordInput.setCustomValidity(''); });
confirmNewPasswordInput.addEventListener('input', () => { confirmNewPasswordInput.setCustomValidity(''); });

editForm.addEventListener('submit', event => {
    event.preventDefault();

    const username = usernameInput.value;
    const password = passwordInput.value;
    const newPassword = newPasswordInput.value;
    const confirmNewPassword = confirmNewPasswordInput.value;

    if (newPassword.length !== 0 && newPassword.length < 10) {
        newPasswordInput.setCustomValidity('Passordet må ha minst 10 teikn');
        newPasswordInput.reportValidity();
        return;
    }
    if (newPassword !== confirmNewPassword) {
        confirmNewPasswordInput.setCustomValidity('Passorda må vera like');
        confirmNewPasswordInput.reportValidity();
        return;
    }
    
    fetch('/profile/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, newPassword })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = '/profile';
        } else {
            passwordInput.setCustomValidity(data.message);
            passwordInput.reportValidity();
        }
    })
    .catch(() => {
        confirmNewPasswordInput.setCustomValidity('Noko gjekk galt');
        confirmNewPasswordInput.reportValidity();
        setTimeout(() => { confirmNewPasswordInput.setCustomValidity(''); }, 0);
    });
});
