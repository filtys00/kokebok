const deletionForm = document.getElementById('delete-user-form');
const showProfileButton = document.getElementById('show-profile');

// Select the show profile button on the mobile navbar.
showProfileButton.classList.add('selected');

deletionForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!confirm('Er du sikker på at du vil slette brukeren?')) {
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
});

function downloadUserData() {
    window.location.href = '/api/user/data';
}

function editProfile() {
    window.location.href = '/profile/edit';
}

function logout() {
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