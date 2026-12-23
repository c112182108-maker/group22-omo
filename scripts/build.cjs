const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
const read = file => fs.readFileSync(file, 'utf8');
const output = read('index.html')
  .replace(/<link rel="stylesheet" href="(src\/[^"]+)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, file) => {
    const code = read(file);
    new Function(code);
    return '<script>\n' + code + '</script>';
  });
fs.mkdirSync('dist', {recursive: true});
fs.writeFileSync('dist/index.html', output);
