// Neste Windows o Controle de Aplicativo bloqueia binários nativos (.node) em node_modules.
// Força as versões WASM do Tailwind (oxide). Precisa ser o primeiro import do vite.config.js.
if (process.platform === 'win32') process.env.NAPI_RS_FORCE_WASI = '1';
