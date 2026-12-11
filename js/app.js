// Este archivo será el cerebro de nuestra PWA más adelante.
// Por ahora, solo comprobamos que el script está enlazado correctamente.
console.log('App Shell de DevConnect inicializado correctamente.');

// Evento de prueba para el botón de recargar
document.getElementById('btn-sync').addEventListener('click', () => {
    alert('Sincronización activa con Cloud Firestore.');
});

// 1. Verificamos si el navegador soporta Service Workers
if ('serviceWorker' in navigator) {
    // 2. Intentamos registrar el archivo sw.js que estará en la raíz del proyecto
    navigator.serviceWorker.register('/sw.js')
        .then(registro => {
            console.log('¡Éxito! Service Worker registrado correctamente.', registro);
        })
        .catch(error => {
            console.warn('Error al registrar el Service Worker:', error);
        });
} else {
    console.error('Este navegador no soporta Service Workers.');
}

// js/app.js - Renderizado Dinámico de Contenido (CSR)

document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('modal-post');
    const btnNuevoPost = document.getElementById('btn-nuevo-post');
    const btnCerrarModal = document.getElementById('btn-cerrar-modal');
    const formulario = document.getElementById('form-firestore-test');

    btnNuevoPost?.addEventListener('click', () => modal.classList.remove('hidden'));
    btnCerrarModal?.addEventListener('click', () => modal.classList.add('hidden'));

    cargarYRenderizarPosts();
    escucharPostsEnTiempoReal();

    if (formulario) {
        formulario.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nombreInput = document.getElementById('input-nombre').value;
            const notaInput = document.getElementById('input-nota').value;
            const fuenteInput = document.getElementById('input-fuente').value;
            if (!nombreInput.trim() || !notaInput.trim() || !fuenteInput.trim()) return;

            const nuevoPost = {
                nombre: nombreInput,
                nota: notaInput,
                fuente: fuenteInput,
                fecha: new Date().toLocaleTimeString(),
                timestamp: Date.now()
            };

            try {
                await dbFirestore.collection('posts').add(nuevoPost);
                formulario.reset();
                modal.classList.add('hidden');
            } catch (error) {
                console.error('[Firestore] Error al publicar:', error);
            }
        });
    }
});

function escucharPostsEnTiempoReal() {
    dbFirestore.collection('posts')
        .orderBy('timestamp', 'desc')
        .onSnapshot(async (snapshot) => {
            await limpiarPostsLocales();

            for (const doc of snapshot.docs) {
                const post = { id: doc.id, ...doc.data() };
                await guardarPost(post);
            }

            await cargarYRenderizarPosts();
        }, (error) => {
            console.warn('[Firestore] Sin conexión, mostrando datos locales de IndexedDB:', error);
        });
}

// Función para leer desde IndexedDB y pintar en la pantalla 
async function cargarYRenderizarPosts() { 
    const feedContainer = document.getElementById('feed'); 
    if (!feedContainer) return;

    // Leemos directamente de la base de datos del navegador
    const posts = await obtenerPosts();
    feedContainer.innerHTML = '';

    if (posts.length === 0) {
        feedContainer.innerHTML = '<p class="text-center text-gray-500 py-4">No hay publicaciones locales.</p>';
        return;
    }

    // Pintamos los registros guardados
    posts.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).forEach(post => {
        feedContainer.innerHTML += `
            <article class="bg-white p-4 rounded-lg shadow mb-4 flex justify-between items-start">
                <div>
                    <div class="flex items-center mb-1">
                        <span class="font-bold text-gray-800 text-sm mr-2">${post.nombre}</span>
                        <span class="text-xs text-gray-400">${post.fecha}</span>
                    </div>
                    <p class="text-gray-800 text-base mb-2">${post.nota}</p>
                    <p class="text-xs text-blue-600">Fuente: ${post.fuente}</p>
                </div>
                <button onclick="borrarPostHandler('${post.id}')" class="text-red-500 hover:text-red-700 text-xs p-1">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </article>
        `;
    });
}

async function borrarPostHandler(id) { 
    await dbFirestore.collection('posts').doc(id).delete();
    await eliminarPost(id); 
    await cargarYRenderizarPosts(); 
}