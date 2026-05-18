const fs = require('fs');
const path = require('path');

const filesToInclude = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  'src/main.tsx',
  'src/App.tsx',
  'src/components/UploadView.tsx',
  'src/components/DashboardView.tsx',
  'src/types.ts',
  'src/index.css',
  'src/lib/utils.ts'
];

let mdContent = '# Código Fonte do Projeto\n\nEste ficheiro contém a compilação do código fonte da aplicação "Controlo de Produção".\n\n';

mdContent += '## Estrutura de Ficheiros Principal\n\n```text\n';
mdContent += '.\n';
mdContent += '├── package.json\n';
mdContent += '├── tsconfig.json\n';
mdContent += '├── vite.config.ts\n';
mdContent += '├── index.html\n';
mdContent += '└── src/\n';
mdContent += '    ├── index.css\n';
mdContent += '    ├── main.tsx\n';
mdContent += '    ├── App.tsx\n';
mdContent += '    ├── types.ts\n';
mdContent += '    ├── components/\n';
mdContent += '    │   ├── DashboardView.tsx\n';
mdContent += '    │   └── UploadView.tsx\n';
mdContent += '    └── lib/\n';
mdContent += '        └── utils.ts\n';
mdContent += '```\n\n';

filesToInclude.forEach(file => {
  if (fs.existsSync(file)) {
    const ext = path.extname(file).slice(1) || 'text';
    const content = fs.readFileSync(file, 'utf-8');
    mdContent += `## \`${file}\`\n\n\`\`\`${ext === 'tsx' || ext === 'ts' ? 'typescript' : ext}\n${content}\n\`\`\`\n\n`;
  }
});

fs.writeFileSync('codigo_fonte.md', mdContent);
console.log('Markdown gerado com sucesso em codigo_fonte.md');
