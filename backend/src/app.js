const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const { apiLimiter } = require('./middleware/rateLimit');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Tests and the server entry point can each start their own app instance.
function createApp(mountRoutes = (app) => app.use('/api/v1', require('./routes'))) {
    const app = express();

    app.disable('x-powered-by');
    app.use(helmet());
    app.use(
        cors({
            origin: config.corsOrigins.length ? config.corsOrigins : false,
        })
    );
    app.use(express.json({ limit: '2mb' }));
    app.use(apiLimiter);

    app.get('/health', (req, res) => {
        res.status(200).json({ status: 'ok', env: config.env });
    });

    mountRoutes(app);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

module.exports = { createApp };
