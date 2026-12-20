import { existsSync, readFileSync } from 'node:fs'
const local = new URL('./private/local-template.json',import.meta.url)
const sample=JSON.parse(readFileSync(new URL('./src/public-template.json',import.meta.url),'utf8'))
import { defineConfig } from 'vite'

function editorialViews(){
 const {views,viewsEn}=JSON.parse(readFileSync(local,'utf8'))
 return {views,viewsEn}
}
export default defineConfig(({command,isPreview})=>({
  base:'./',
  define: {
    __LOCAL_TEMPLATE__: command==='serve' && !isPreview && existsSync(local)
      ? JSON.stringify({...sample,...editorialViews()}) : JSON.stringify(sample)
  },
  plugins:[{
    name:'local-project-boundary',
    generateBundle(){
      for(const fileName of ['LICENSE','THIRD_PARTY_NOTICES']){
        this.emitFile({type:'asset',fileName,source:readFileSync(new URL('./'+fileName,import.meta.url),'utf8')})
      }
    },
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const remote=req.socket.remoteAddress
        if(!remote||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)){
          res.writeHead(403).end()
          return
        }
        let path=req.url??''
        try{path=decodeURIComponent(path).replaceAll('\\','/')}
        catch{res.writeHead(400).end();return}
        if(/(?:^|\/)(?:private|evidencia|Fase-0\.md|\.test-[^/]*|[^/]+\.cosmos\.json)(?:\/|[?#]|$)/i.test(path)){res.writeHead(404).end();return}
        next()
      })
    },
  }],
  server: {
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc', '.yarnrc.yml', '**/.git/**', '**/private/**', '**/evidencia/**', '**/.test-*', '**/*.cosmos.json', '**/Fase-0.md',
      ],
    },
  },
  publicDir: 'public',
}))
