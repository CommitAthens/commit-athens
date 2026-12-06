const fs = require('node:fs');

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ??
    (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile && { googleServicesFile }) },
    extra: { ...config.extra, ...(projectId && { eas: { projectId } }) },
  };
};
