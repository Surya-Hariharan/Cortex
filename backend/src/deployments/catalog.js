const { createApp } = require('../app');
const { supabaseAnon } = require('../config/supabase');

async function checkCatalog() {
    const { data, error } = await supabaseAnon().rpc('rag_catalog_available').abortSignal(AbortSignal.timeout(2_000));
    return !error && data === true;
}
const port = Number(process.env.CATALOG_PORT || 4002);
createApp((app) => app.use('/api/v1/rag', require('../routes/catalog.routes')), checkCatalog).listen(port, () => {
    console.log(`Catalog service listening on port ${port}`);
});
