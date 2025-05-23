const deletionForm = document.getElementById('delete-user-form');
const user_id = document.getElementById('user-id').value;

deletionForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const response = await fetch('/api/user/delete', {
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