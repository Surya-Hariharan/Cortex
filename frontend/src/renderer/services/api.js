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
    performance: () => workspaceRequest('getPerfStats', [], { ready: false }),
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

async function cloudCatalogRequest(method, ...args) {
    const response = await workspaceRequest(method, args);
    if (!response?.success) throw new Error('Open Cortex and sign in to your cloud account to use the catalog.');
    return response.data;
}

export const cloudCatalog = {
    listLibraries: () => cloudCatalogRequest('cloudRagListLibraries'),
    createLibrary: (name) => cloudCatalogRequest('cloudRagCreateLibrary', name),
    listStreams: (id) => cloudCatalogRequest('cloudRagListStreams', id),
    createStream: (id, input) => cloudCatalogRequest('cloudRagCreateStream', id, input),
};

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

export const documents = {
    upload: (stream) => workspaceRequest('uploadPdf', [stream], { canceled: true }),
    list: (stream) => workspaceRequest('listLocalPdfs', [stream], { documents: [] }),
    delete: (id, stream) => workspaceRequest('deleteLocalPdf', [id, stream], { canceled: true }),
    saveOriginal: (id, stream) => workspaceRequest('saveOriginalPdf', [id, stream], { canceled: true }),
    reindex: (id, stream) => workspaceRequest('reindexLocalPdf', [id, stream]),
};

export const projects = {
    create: async (title) => (await workspaceRequest('createLocalProject', [title])).project,
    list: async () => (await workspaceRequest('listLocalProjects', [], { projects: [] })).projects,
    update: (id, title) => workspaceRequest('renameLocalProject', [id, title]),
    delete: (id) => workspaceRequest('deleteLocalProject', [id]),
};

export const search = {
    query: (query, stream) => workspaceRequest('search', [query, stream], { results: [] }),
};

export const mesh = {
    peers: () => workspaceRequest('getPeers', [], { peers: [] }),
};
