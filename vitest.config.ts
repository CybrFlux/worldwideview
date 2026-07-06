import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        globals: true,
        clearMocks: true,
        setupFiles: ['./src/test/setup.ts'],
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
        include: [
            'src/lib/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'src/core/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'src/hooks/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'src/plugins/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'src/components/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'src/app/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'packages/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'tests/pact/**/*.{test,spec}.{js,ts,jsx,tsx}',
            'tests/ci/**/*.{test,spec}.{js,ts,jsx,tsx}',
        ],
        exclude: [
            '**/node_modules/**',
            '**/dist/**',
            '**/.next/**',
            '**/.git/**',
        ],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'json-summary', 'html'],
            // Thresholds are pinned to the current measured floor so that
            // `vitest run --coverage` can hard-fail CI (the `|| true` escape
            // hatch was removed from ci.yml). Treat these as a one-way ratchet:
            // raise them as coverage improves, never lower them. The original
            // aspirational targets were functions 80 / branches 70; the suite
            // currently sits well below that, so enforcing those numbers would
            // immediately turn CI red. The Testing-backfill phase is the plan
            // to climb back toward 80/70.
            thresholds: {
                statements: 40,
                branches: 32,
                functions: 33,
                lines: 69,
            },
        }
    },
});
