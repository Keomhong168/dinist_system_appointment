import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import tailwindcss from '@tailwindcss/vite';

const dockerDev = process.env.DINIST_VITE_DOCKER === 'true';

export default defineConfig({
    plugins: [
        laravel({
            // Build the clinic admin and patient assets alongside the existing welcome assets.
            input: ['resources/css/app.css', 'resources/js/app.js', 'resources/css/admin.css', 'resources/js/admin.js', 'resources/js/employee-login.js'],
            refresh: true,
            fonts: [
                bunny('Instrument Sans', {
                    weights: [400, 500, 600],
                }),
            ],
        }),
        tailwindcss(),
    ],
    server: {
        port: 5217,
        strictPort: true,
        ...(dockerDev ? {
            host: '0.0.0.0',
            origin: 'http://dinist-docker.localhost:5217',
            hmr: { host: 'dinist-docker.localhost' },
            cors: { origin: /^http:\/\/(dinist-docker\.localhost|localhost|127\.0\.0\.1)(:\d+)?$/ },
        } : {}),
        watch: {
            ...(dockerDev ? { usePolling: true } : {}),
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
