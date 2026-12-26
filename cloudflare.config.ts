export default {
  name: 'nian-thoughts-preview',
  main: 'worker/index.js',
  compatibility_date: '2026-12-26',
  assets: {
    directory: './dist',
    binding: 'ASSETS',
    not_found_handling: 'single-page-application',
    run_worker_first: ['/api/*'],
  },
  observability: {
    enabled: true,
    traces: {
      enabled: true,
    },
  },
};
