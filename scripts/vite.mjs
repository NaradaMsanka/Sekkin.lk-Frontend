// Limit native bundler workers so Vite can run beside the Java API on a laptop.
process.env.RAYON_NUM_THREADS ||= '2';
await import('../node_modules/vite/bin/vite.js');
