import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(600);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

function autoStartDjangoBackend() {
  let djangoProc = null;

  return {
    name: 'booknova-auto-django',
    apply: 'serve',
    async configureServer(server) {
      const managePy = path.join(__dirname, 'backend', 'manage.py');
      if (!fs.existsSync(managePy)) return;

      const alreadyRunning = await isPortListening(8000);
      if (alreadyRunning) return;

      const venvPython =
        process.platform === 'win32'
          ? path.join(__dirname, 'backend', '.venv', 'Scripts', 'python.exe')
          : path.join(__dirname, 'backend', '.venv', 'bin', 'python');
      const pythonBin = fs.existsSync(venvPython) ? venvPython : 'python';

      djangoProc = spawn(
        pythonBin,
        [managePy, 'runserver', '127.0.0.1:8000', '--noreload'],
        {
          cwd: path.join(__dirname, 'backend'),
          stdio: 'inherit',
          windowsHide: true,
        }
      );

      djangoProc.on('error', (err) => {
        server.config.logger.warn(
          `[booknova] Failed to auto-start Django backend: ${err.message}`
        );
        djangoProc = null;
      });

      const stopDjango = () => {
        if (djangoProc && !djangoProc.killed) {
          djangoProc.kill();
          djangoProc = null;
        }
      };

      server.httpServer?.once('close', stopDjango);
      process.once('exit', stopDjango);
    },
  };
}

export default defineConfig({
  plugins: [react(), autoStartDjangoBackend()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
