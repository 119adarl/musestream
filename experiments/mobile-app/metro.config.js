const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Enable offline bundle support
config.transformer.minifierConfig = {
  compress: {
    drop_console: false,
  },
};

module.exports = config;
