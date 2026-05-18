import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, Plugin} from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'child_process';
import fs from 'fs';

function downloadAppPlugin(): Plugin {
  return {
    name: 'download-app',
    configureServer(server) {
      server.middlewares.use('/__download_app_ui__', (req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(`
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <title>A compilar aplicação...</title>
              <style>
                body { font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #f8f9fa; color: #333; text-align: center; }
                .spinner { width: 40px; height: 40px; border: 4px solid #e1e4e8; border-top: 4px solid #3498db; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 20px; }
                @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
              </style>
            </head>
            <body>
              <div class="spinner"></div>
              <h2>A Preparar o Ficheiro Offline</h2>
              <p>Por favor aguarde enquanto o ficheiro único é construído... (durará cerca de 15 segundos)</p>
              <p style="font-size: 13px; color: #666; margin-top: 10px;">Esta página fechará automaticamente.</p>
              <script>
                // Redireciona para o end-point que desencadeia a compilação e dá o ficheiro
                window.location.href = '/__download_app_file__';
                // Assim que o download é acionado, a página fica parada - adicionamos listener para tentar fechar
                window.onload = () => {
                  setTimeout(() => window.close(), 30000);
                }
              </script>
            </body>
          </html>
        `);
      });

      server.middlewares.use('/__download_app_file__', (req, res) => {
        try {
          console.log('Building single file app...');
          execSync('npm run build', { stdio: 'inherit' });
          const html = fs.readFileSync('dist/index.html');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Disposition', 'attachment; filename="Tinturaria_App_Offline.html"');
          res.end(html);
        } catch (e) {
          console.error(e);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end('Erro ao compilar app. Verifique a consola.');
        }
      });
    }
  };
}

function escapeScriptTagsPlugins(): Plugin[] {
  return [
    {
      name: 'escape-script-tags-before',
      enforce: 'post',
      generateBundle(_, bundle) {
        // Escape JS strings in chunks BEFORE viteSingleFile consumes them
        for (const key in bundle) {
          if (bundle[key].type === 'chunk') {
            bundle[key].code = bundle[key].code.replace(/<\/script>/gi, '<\\/script>');
          }
        }
      }
    },
    {
      name: 'escape-script-tags-after',
      enforce: 'post',
      generateBundle(_, bundle) {
        // Run AFTER viteSingleFile has injected the chunks into index.html
        const htmlAsset = bundle['index.html'];
        if (htmlAsset && htmlAsset.type === 'asset' && typeof htmlAsset.source === 'string') {
          let newHtml = htmlAsset.source.replace(/<script type="module" crossorigin>/gi, '<script id="vite-single-file-script">');
          
          const scriptStart = newHtml.indexOf('<script id="vite-single-file-script">');
          if (scriptStart !== -1) {
            const scriptEnd = newHtml.indexOf('</script>', scriptStart) + 9;
            const scriptContent = newHtml.substring(scriptStart, scriptEnd);
            newHtml = newHtml.substring(0, scriptStart) + newHtml.substring(scriptEnd);
            newHtml = newHtml.replace('</body>', scriptContent + '\n</body>');
          }
          htmlAsset.source = newHtml;
        }
      }
    }
  ];
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(), 
      tailwindcss(), 
      escapeScriptTagsPlugins()[0], 
      viteSingleFile(), 
      escapeScriptTagsPlugins()[1], 
      downloadAppPlugin()
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
