document.addEventListener('DOMContentLoaded', async () => {
  await ensureInitialData();
  const loginForm = document.getElementById('loginForm');
  const userField = document.getElementById('usuario');
  const passField = document.getElementById('password');

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loginForm.classList.add('was-validated');
    if (!loginForm.checkValidity()) return;

    const usuarios = getData(STORAGE_KEYS.usuarios);
    const user = usuarios.find((item) => item.usuario === userField.value.trim() && item.password === passField.value.trim());
    if (!user) {
      showToast('Credenciales incorrectas', 'danger');
      return;
    }
    if (user.estado === 'desactivado') {
      showToast('Usuario desactivado', 'warning');
      return;
    }
    setSession({ id: user.id, nombre: user.nombre, usuario: user.usuario, rol: user.rol });
    window.location.href = 'dashboard.html';
  });
});
