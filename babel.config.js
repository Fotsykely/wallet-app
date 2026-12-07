module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Bundles the generated migrations as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
