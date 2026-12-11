let postsCache = [];

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(registro => console.log('¡Éxito! Service Worker registrado:', registro))
        .catch(error => console.warn('Error al registrar Service Worker:', error));
} else {
    console.error('Este navegador no soporta Service Workers.');
}

function renderizarFeed(posts) {
    const contenedorFeed = document.getElementById('feed');
    if (!contenedorFeed) return;

    contenedorFeed.innerHTML = '';

    if (!posts || posts.length === 0) {
        contenedorFeed.innerHTML = '<p class="text-center text-gray-500 py-8">No hay publicaciones que coincidan.</p>';
        return;
    }

    posts.forEach(post => {
        const inicial = post.nombre ? post.nombre.charAt(0).toUpperCase() : '?';
        const tiempo = post.tiempo || 'Reciente';
        
        const badgePendiente = post.pendienteSync 
            ? '<span class="ml-2 text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-semibold"><i class="fa-solid fa-clock mr-1"></i>Pendiente de red</span>' 
            : '';

        const tarjetaHTML = `
            <article class="bg-white p-4 rounded-lg shadow mb-4 animate-fade-in flex justify-between items-start">
                <div class="flex items-start">
                    <div class="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold mr-3 shrink-0">
                        ${inicial}
                    </div>
                    <div>
                        <h2 class="font-bold text-gray-800 flex items-center flex-wrap">
                            ${post.nombre || 'Anónimo'}
                            ${badgePendiente}
                        </h2>
                        <p class="text-xs text-gray-500 mb-2">${tiempo}</p>
                        <p class="text-gray-800 text-base mb-2">${post.nota}</p>
                        <p class="text-xs text-blue-600">Fuente: ${post.fuente}</p>
                    </div>
                </div>
                <button onclick="borrarPostHandler('${post.id}')" class="text-red-500 hover:text-red-700 text-xs p-1">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </article>
        `;
        contenedorFeed.innerHTML += tarjetaHTML;
    });
}

async function cargarDesdeIndexedDB() {
    try {
        const postsLocales = await obtenerPosts();
        postsLocales.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        postsCache = postsLocales;
        renderizarFeed(postsCache);
    } catch (error) {
        console.error('[IndexedDB] Error al leer posts locales:', error);
    }
}

function inicializarBotonRecargar() {
    const btnRecargar = document.getElementById('btn-recargar');
    const iconoRecargar = document.getElementById('icono-recargar');

    if (!btnRecargar) return;

    btnRecargar.addEventListener('click', async () => {
        if (iconoRecargar) iconoRecargar.classList.add('fa-spin');
        btnRecargar.disabled = true;

        try {
            if ('serviceWorker' in navigator && 'SyncManager' in window) {
                const swReg = await navigator.serviceWorker.ready;
                await swReg.sync.register('sync-firebase-posts');
            }
            await cargarDesdeIndexedDB();
        } catch (error) {
            console.warn('[Recargar] Error al sincronizar:', error);
        } finally {
            setTimeout(() => {
                if (iconoRecargar) iconoRecargar.classList.remove('fa-spin');
                btnRecargar.disabled = false;
            }, 700);
        }
    });
}

function inicializarBuscador() {
    const navBuscar = document.getElementById('nav-buscar');
    const barraBusqueda = document.getElementById('barra-busqueda');
    const inputBusqueda = document.getElementById('input-busqueda');
    const btnLimpiar = document.getElementById('btn-limpiar-busqueda');

    if (!navBuscar || !barraBusqueda || !inputBusqueda) {
        console.warn('[Buscador] No se encontraron los elementos en el DOM. Revisa index.html o la caché del SW.');
        return;
    }

    navBuscar.addEventListener('click', async () => {
        const estaOculta = barraBusqueda.classList.contains('hidden');

        if (estaOculta) {
            barraBusqueda.classList.remove('hidden');
            inputBusqueda.focus();
        } else {
            barraBusqueda.classList.add('hidden');
            inputBusqueda.value = '';
            if (btnLimpiar) btnLimpiar.classList.add('hidden');

            if (postsCache.length > 0) {
                renderizarFeed(postsCache);
            } else {
                await cargarDesdeIndexedDB();
            }
        }
    });

    inputBusqueda.addEventListener('input', (e) => {
        const termino = e.target.value.toLowerCase().trim();

        if (btnLimpiar) {
            btnLimpiar.classList.toggle('hidden', termino.length === 0);
        }

        if (!termino) {
            renderizarFeed(postsCache);
            return;
        }

        const filtrados = postsCache.filter(post => {
            const nombre = (post.nombre || '').toLowerCase();
            const nota = (post.nota || '').toLowerCase();
            const fuente = (post.fuente || '').toLowerCase();
            return nombre.includes(termino) || nota.includes(termino) || fuente.includes(termino);
        });

        renderizarFeed(filtrados);
    });

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', () => {
            inputBusqueda.value = '';
            btnLimpiar.classList.add('hidden');
            inputBusqueda.focus();
            renderizarFeed(postsCache);
        });
    }
}

function inicializarPerfil() {
    const navPerfil = document.getElementById('nav-perfil');
    const modalPerfil = document.getElementById('modal-perfil');
    const btnCerrarPerfil = document.getElementById('btn-cerrar-perfil');
    const formPerfil = document.getElementById('form-perfil');
    const inputNombre = document.getElementById('perfil-nombre');
    const inputRol = document.getElementById('perfil-rol');
    const inputBio = document.getElementById('perfil-bio');
    const avatar = document.getElementById('avatar-perfil');
    const inputNombreModalPost = document.getElementById('input-nombre');

    if (!navPerfil || !modalPerfil || !formPerfil) return;

    function actualizarAvatarVisual(nombre) {
        if (avatar && nombre) {
            avatar.textContent = nombre.charAt(0).toUpperCase();
        }
    }

    obtenerPerfilLocal().then(perfilGuardado => {
        if (perfilGuardado && perfilGuardado.nombre && inputNombreModalPost) {
            inputNombreModalPost.value = perfilGuardado.nombre;
        }
    });

    navPerfil.addEventListener('click', async () => {
        modalPerfil.classList.remove('hidden');

        const perfilGuardado = await obtenerPerfilLocal();
        if (perfilGuardado) {
            inputNombre.value = perfilGuardado.nombre || '';
            inputRol.value = perfilGuardado.rol || '';
            inputBio.value = perfilGuardado.bio || '';
            actualizarAvatarVisual(perfilGuardado.nombre);
        }
    });

    if (btnCerrarPerfil) {
        btnCerrarPerfil.addEventListener('click', () => modalPerfil.classList.add('hidden'));
    }

    modalPerfil.addEventListener('click', (e) => {
        if (e.target === modalPerfil) modalPerfil.classList.add('hidden');
    });

    formPerfil.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nombre = inputNombre.value.trim();
        const rol = inputRol.value.trim();
        const bio = inputBio.value.trim();

        if (!nombre) return;

        const datosPerfil = {
            id: 'usuario_activo',
            nombre: nombre,
            rol: rol,
            bio: bio,
            actualizado: new Date().toISOString()
        };

        await guardarPerfilLocal(datosPerfil);
        actualizarAvatarVisual(nombre);

        if (inputNombreModalPost) {
            inputNombreModalPost.value = nombre;
        }

        if (navigator.onLine && typeof dbFirestore !== 'undefined') {
            try {
                await dbFirestore.collection('perfiles').doc('usuario_activo').set({
                    nombre: nombre,
                    rol: rol,
                    bio: bio,
                    fechaActualizacion: firebase.firestore.FieldValue.serverTimestamp()
                });
                console.log('[Firestore] Perfil sincronizado exitosamente en la nube.');
            } catch (err) {
                console.warn('[Firestore] Error al sincronizar perfil en la nube:', err);
            }
        } else {
            console.log('[App] Guardado solo en local (modo offline).');
        }

        modalPerfil.classList.add('hidden');
        alert('¡Perfil actualizado con éxito!');
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const modalPost = document.getElementById('modal-post');
    const btnNuevoPost = document.getElementById('btn-nuevo-post');
    const btnCerrarModal = document.getElementById('btn-cerrar-modal');
    const formTest = document.getElementById('form-firestore-test');
    const inputNombre = document.getElementById('input-nombre');
    const inputNota = document.getElementById('input-nota');
    const inputFuente = document.getElementById('input-fuente');
    const btnGuardar = document.getElementById('btn-guardar-firestore');

    inicializarBotonRecargar();
    inicializarBuscador();
    inicializarPerfil();

    if (btnNuevoPost && modalPost) {
        btnNuevoPost.addEventListener('click', async () => {
            modalPost.classList.remove('hidden');
            const perfil = await obtenerPerfilLocal();
            if (perfil && perfil.nombre && !inputNombre.value.trim()) {
                inputNombre.value = perfil.nombre;
            }
            inputNombre.focus();
        });
    }

    if (btnCerrarModal && modalPost) {
        btnCerrarModal.addEventListener('click', () => modalPost.classList.add('hidden'));
    }

    if (modalPost) {
        modalPost.addEventListener('click', (e) => {
            if (e.target === modalPost) modalPost.classList.add('hidden');
        });
    }

    cargarDesdeIndexedDB();

    if (formTest) {
        formTest.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nombre = inputNombre.value.trim();
            const nota = inputNota.value.trim();
            const fuente = inputFuente.value.trim();
            if (!nombre || !nota || !fuente) return;

            btnGuardar.disabled = true;
            btnGuardar.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i> Publicando...';

            const ahora = new Date();
            const postId = 'local-' + Date.now();

            const postLocal = {
                id: postId,
                nombre: nombre,
                nota: nota,
                fuente: fuente,
                tiempo: ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                timestamp: ahora.getTime(),
                pendienteSync: true
            };

            const postParaCola = {
                id: postId,
                nombre: nombre,
                nota: nota,
                fuente: fuente,
                fecha: ahora.toISOString()
            };

            try {
                await guardarPost(postLocal);
                await guardarEnColaSync(postParaCola);
                await cargarDesdeIndexedDB();

                inputNota.value = '';
                inputFuente.value = '';
                modalPost.classList.add('hidden');

                if (navigator.onLine && typeof dbFirestore !== 'undefined') {
                    const envioFirestore = dbFirestore.collection('posts').add({
                        nombre: nombre,
                        nota: nota,
                        fuente: fuente,
                        fecha: firebase.firestore.FieldValue.serverTimestamp()
                    });

                    const timeoutRed = new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Timeout de red: sin acceso real a internet')), 3000)
                    );

                    await Promise.race([envioFirestore, timeoutRed]);

                    await eliminarPost(postId);
                    await eliminarDeColaSync(postId);
                    console.log('[App] Publicado online con éxito.');
                } else {
                    throw new Error('Navegador en modo offline');
                }
            } catch (error) {
                console.warn('[App] Sin conexión real. Dejando en cola sync-posts:', error.message);

                if ('serviceWorker' in navigator && 'SyncManager' in window) {
                    const swReg = await navigator.serviceWorker.ready;
                    await swReg.sync.register('sync-firebase-posts');
                    console.log('[App] Background Sync registrado: sync-firebase-posts');
                }
            } finally {
                btnGuardar.disabled = false;
                btnGuardar.innerHTML = '<i class="fa-solid fa-paper-plane mr-2"></i> Guardar';
            }
        });
    }

    function activarEscuchaEnTiempoReal() {
        if (typeof dbFirestore === 'undefined') return;

        dbFirestore.collection('posts')
            .orderBy('fecha', 'desc')
            .onSnapshot(async (snapshot) => {
                if (snapshot.empty && !navigator.onLine) return;

                const postsNube = [];

                for (const doc of snapshot.docs) {
                    const data = doc.data();
                    let fechaTexto = 'Reciente';
                    let timestampMs = Date.now();

                    if (data.fecha && data.fecha.toDate) {
                        const dateObj = data.fecha.toDate();
                        fechaTexto = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        timestampMs = dateObj.getTime();
                    }

                    postsNube.push({
                        id: doc.id,
                        nombre: data.nombre || 'Anónimo',
                        nota: data.nota || '',
                        fuente: data.fuente || '',
                        tiempo: fechaTexto,
                        timestamp: timestampMs,
                        pendienteSync: false
                    });
                }

                const pendientes = await obtenerColaSync();
                const postsPendientesFormateados = pendientes.map(p => ({
                    id: p.id,
                    nombre: p.nombre,
                    nota: p.nota,
                    fuente: p.fuente,
                    tiempo: new Date(p.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    timestamp: new Date(p.fecha).getTime(),
                    pendienteSync: true
                }));

                const feedCompleto = [...postsPendientesFormateados, ...postsNube];
                feedCompleto.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

                await limpiarPostsLocales();
                for (const item of feedCompleto) {
                    await guardarPost(item);
                }
                postsCache = feedCompleto;

                renderizarFeed(feedCompleto);
            }, (error) => {
                console.warn('[Firestore] Modo offline o error de lectura, usando IndexedDB:', error);
                cargarDesdeIndexedDB();
            });
    }

    activarEscuchaEnTiempoReal();
});

async function borrarPostHandler(id) {
    if (!id.startsWith('local-') && typeof dbFirestore !== 'undefined') {
        await dbFirestore.collection('posts').doc(id).delete();
    }
    await eliminarPost(id);
    await eliminarDeColaSync(id);
    await cargarDesdeIndexedDB();
}