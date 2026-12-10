// Este archivo será el cerebro de nuestra PWA más adelante.
// Por ahora, solo comprobamos que el script está enlazado correctamente.
console.log('App Shell de DevConnect inicializado correctamente.');

// Evento de prueba para el botón de recargar
document.getElementById('btn-sync').addEventListener('click', () => {
    alert('Pronto aquí implementaremos la sincronización con Background Sync.');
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
    const formulario = document.getElementById('form-post');
    
    // 1. Cargar y renderizar posts guardados en IndexedDB al abrir la app
    cargarYRenderizarPosts();

    // 2. Escuchar la creación de nuevos elementos
    if (formulario) {
        formulario.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nombreInput = document.getElementById('input-nombre').value;
            const notaInput = document.getElementById('input-nota').value;
            const fuenteInput = document.getElementById('input-fuente').value;
            if (!nombreInput.trim() || !notaInput.trim() || !fuenteInput.trim()) return;

            // Objeto nuevo con ID único basado en timestamp
            const nuevoPost = {
                id: Date.now().toString(),
                nombre: nombreInput,
                nota: notaInput,
                fuente: fuenteInput,
                fecha: new Date().toLocaleTimeString()
            };

            // Guardamos en IndexedDB (Funciona 100% Offline)
            await guardarPost(nuevoPost);
            
            // Limpiamos el formulario y actualizamos la pantalla
            formulario.reset();
            await cargarYRenderizarPosts();

            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                try {
                    const registration = await navigator.serviceWorker.ready;
                    await guardarPostSincronizacion(nuevoPost);
                    await registration.sync.register('sync-nuevos-posts');
                    console.log('[App] Tarea de Background Sync registrada con éxito.');
                } catch (error) {
                    console.warn('[App] Error al registrar Sync, intentando envío normal:', error);
                    enviarAlServidor(nuevoPost);
                }
            } else {
                enviarAlServidor(nuevoPost);
            }
        });
    }
});

async function enviarAlServidor(post) {
    console.log('[API] Enviando post al servidor en tiempo real:', post);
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
    posts.forEach(post => {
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

// Handler global para eliminar un registro 
async function borrarPostHandler(id) { 
    await eliminarPost(id); 
    await cargarYRenderizarPosts(); 
}