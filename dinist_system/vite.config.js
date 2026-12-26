import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import tailwindcss from '@tailwindcss/vite';

const dockerDev = process.env.DINIST_VITE_DOCKER === 'true';

export default defineConfig({
    plugins: [
        laravel({
            // Build the clinic admin and patient assets alongside the existing welcome assets.
            input: ['resources/css/app.css', 'resources/js/app.js', 'resources/css/admin.css', 'resources/js/admin.js', 'resources/js/clinic-mini-app.js'],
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
        ...(dockerDev ? {
            host: '0.0.0.0',
            port: 5173,
            strictPort: true,
            origin: 'http://localhost:5173',
            cors: { origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ },
        } : {}),
        watch: {
            ...(dockerDev ? { usePolling: true } : {}),
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
