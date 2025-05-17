const logoutButton = document.getElementById('logout-url');

logoutButton.addEventListener('click', (event) => {
    event.preventDefault();

    fetch('/logout', {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = '/login';
        }
    });
});