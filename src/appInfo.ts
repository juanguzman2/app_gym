import appJson from '../app.json';

/** Versión de app.json; se ve en Hoy y en Ajustes para saber qué compilación está instalada. */
export const APP_VERSION: string = appJson.expo.version;
