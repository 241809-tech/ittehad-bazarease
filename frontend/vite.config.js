export default {
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:3100', rewrite: (path) => path.slice(4) },
      '/uploads': 'http://127.0.0.1:3100',
    },
  },
}
