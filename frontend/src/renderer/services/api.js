export function getUserId() {
    try {
        const raw = localStorage.getItem('cortex-auth-profile');
        if (!raw) return null;
        return JSON.parse(raw).id || null;
    } catch {
        return null;
    }
}

let statusRequest;
export const backendStatus = {
    check() {
        statusRequest ??= Promise.resolve()
            .then(() => window.electronAPI?.cloudApiStatus?.() ?? { state: 'local' })
            .catch(() => ({ state: 'unreachable' }))
            .finally(() => { statusRequest = undefined; });
        return statusRequest;
    },
};

export const system = {
    async health() {
        const { state } = await backendStatus.check();
        return { status: state === 'ready' ? 'ok' : state };
    },
};

async function localAuth(method, payload) {
    const invoke = window.electronAPI?.[method];
    if (!invoke) throw new Error('Open the Cortex desktop app to sign in.');
    const response = await invoke(payload);
    if (response.status !== 200) throw { data: response.data };
    return response.data;
}

export const auth = {
    signup: (payload) => localAuth('authRegister', payload),
    login: (payload) => localAuth('authLogin', payload),
};

async function workspaceRequest(method, args, fallback = null) {
    if (!window.electronAPI) return fallback;
    const response = await window.electronAPI[method](...args);
    if (response.error) throw new Error(response.error);
    return response;
}

export const workspacePages = {
    create: (id, title, content = '{}', parentId = null) => workspaceRequest('createPage', [id, title, content, parentId]),
    update: (id, title, content) => workspaceRequest('updatePage', [id, title, content]),
    get: async (id) => {
        const response = await workspaceRequest('getPage', [id]);
        return response === null ? null : response.page;
    },
    list: async () => (await workspaceRequest('getPages', [], { pages: [] })).pages,
    delete: (id) => workspaceRequest('deletePage', [id]),
};

const notAvailable = (name) => () =>
    Promise.reject(Object.assign(new Error(`${name} is not available in this release.`), { notAvailable: true }));

export const documents = {
    upload: notAvailable('documents.upload'),
    list: (stream) => workspaceRequest('listLocalPdfs', [stream], { documents: [] }),
    delete: (id, stream) => workspaceRequest('deleteLocalPdf', [id, stream], { canceled: true }),
    saveOriginal: (id, stream) => workspaceRequest('saveOriginalPdf', [id, stream], { canceled: true }),
    reindex: notAvailable('documents.reindex'),
};

// Future release: notes
export const notes = {
    create: notAvailable('notes.create'),
    list: () => Promise.resolve([]),
    browsePublic: () => Promise.resolve([]),
};

// Future release: projects
export const projects = {
    create: notAvailable('projects.create'),
    list: () => Promise.resolve([]),
    update: notAvailable('projects.update'),
    delete: notAvailable('projects.delete'),
};

export const search = {
    query: (query, stream) => workspaceRequest('search', [query, stream], { results: [] }),
};

// Future release: chat
export const chat = {
    stream(_request, _onToken, _onDone, onError) {
        const controller = new AbortController();
        setTimeout(() => {
            onError?.('Chat is not available in this release.');
        }, 0);
        return controller;
    },
};

// Future release: mesh
export const mesh = {
    peers: () => Promise.resolve({ peers: [] }),
};
