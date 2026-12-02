const { createApp } = require('../app');
const config = require('../config');

createApp().listen(config.port, () => {
    console.log(`Compatibility API listening on port ${config.port}`);
});
