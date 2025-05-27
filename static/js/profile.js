const deletionForm = document.getElementById('delete-user-form');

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
