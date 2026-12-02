const { createApp } = require('../app');

const port = Number(process.env.IDENTITY_PORT || 4001);
createApp((app) => app.use('/api/v1/auth', require('../routes/auth.routes'))).listen(port, () => {
    console.log(`Identity service listening on port ${port}`);
});
