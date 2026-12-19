const ts = require('typescript')
const fs = require('node:fs')
const files = fs.readdirSync('src').map(name => 'src/' + name).filter(path => path.endsWith('.ts'))
const format = { ...ts.getDefaultFormatCodeSettings('\n'), indentSize: 2, tabSize: 2, convertTabsToSpaces: true }
for (const path of files) {
  const text = fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const edits = ts.formatting.formatDocument(file, ts.formatting.getFormatContext(format, ts.sys))
  let out = text
  for (const {span,newText} of edits.reverse()) {
    out = out.slice(0,span.start) + newText + out.slice(span.start + span.length)
  }
  if(out !== text) {
    if(process.argv.includes('--write')) fs.writeFileSync(path,out)
    else {console.error('Format '+path); process.exitCode=1}
  }
}
