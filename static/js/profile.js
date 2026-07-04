const showProfileButton = document.getElementById('show-profile');

// Select the show profile button on the mobile navbar.
showProfileButton.classList.add('selected');

async function deleteUser(event) {
    event.preventDefault();

    if (!confirm('Er du sikker på at du vil sletta brukaren din?')) {
        return;
    }

    await fetch('/api/user/delete', {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            window.location.href = '/login';
        } else {
            alert(data.message);
        }
    });
    window.location.href = '/';
}

function logout(event) {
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
}