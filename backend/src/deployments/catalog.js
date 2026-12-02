const { createApp } = require('../app');

const port = Number(process.env.CATALOG_PORT || 4002);
createApp((app) => app.use('/api/v1/rag', require('../routes/catalog.routes'))).listen(port, () => {
    console.log(`Catalog service listening on port ${port}`);
});
