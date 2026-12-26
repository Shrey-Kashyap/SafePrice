import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';

const read=path=>readFile(path,'utf8');
const componentRoot='src/app/components';
const components=[
 ['header','sp-header'],['sidebar','sp-sidebar'],['workspace','sp-workspace-view'],
 ['landing','sp-landing'],['upload-stage','sp-upload-stage'],['mapping-stage','sp-mapping-stage'],
 ['review-stage','sp-review-stage'],['export-stage','sp-export-stage'],['samples','sp-samples-view'],
 ['tutorial','sp-tutorial-view'],['pricing','sp-pricing-view'],['privacy','sp-privacy-view'],
 ['footer','sp-footer'],['overlays','sp-overlays']
];

test('Angular source uses standalone components and real external templates',async()=>{
 const root=await read('src/app/app.component.ts');
 const rootTemplate=await read('src/app/app.component.html');
 assert.match(root,/standalone\s*:\s*true/);
 assert.match(root,/changeDetection:\s*ChangeDetectionStrategy\.OnPush/);
 assert.ok(rootTemplate.includes('<sp-header />'));
 assert.ok(rootTemplate.includes('<sp-workspace-view />'));
 for(const [name,selector] of components){
  const source=await read(componentRoot+'/'+name+'/'+name+'.component.ts');
  const template=await read(componentRoot+'/'+name+'/'+name+'.component.html');
  assert.match(source,/standalone\s*:\s*true/,name+' must be standalone');
  assert.ok(source.includes("selector: '"+selector+"'"),name+' selector mismatch');
  assert.ok(source.includes("templateUrl: './"+name+".component.html'"),name+' template URL mismatch');
  assert.ok(template.trim().length>0,name+' template must not be empty');
  const className=name.split('-').map(part=>part[0].toUpperCase()+part.slice(1)).join('')+'Component';
  assert.ok(root.includes(className)||name==='landing'||name.endsWith('stage'),name+' is not composed or nested in the application');
 }
});

test('Angular strict template and TypeScript checks are enabled',async()=>{
 const ts=JSON.parse(await read('tsconfig.json'));
 assert.equal(ts.compilerOptions.strict,true);
 assert.equal(ts.angularCompilerOptions.strictTemplates,true);
 assert.equal(ts.angularCompilerOptions.strictInjectionParameters,true);
 const angular=JSON.parse(await read('angular.json'));
 const options=angular.projects.safeprice.architect.build.options;
 assert.equal(options.browser,'src/main.ts');
 assert.equal(options.tsConfig,'tsconfig.app.json');
 assert.ok(options.styles.includes('public/style.css'),'existing design system must remain global');
});

test('production artifact statically composes Angular templates and references the Angular bundle',async()=>{
 const html=await read('dist/cloudflare/index.html');
 const rootStart=html.indexOf('<app-root>');
 const header=html.indexOf('<header class="app-header"');
 const workspace=html.indexOf('<section id="view-workspace"');
 const rootEnd=html.indexOf('</app-root>');
 assert.ok(rootStart>=0&&header>rootStart&&workspace>header&&rootEnd>workspace,'production HTML must contain statically composed Angular templates in application order');
 for(const id of ['view-templates','view-tutorial','view-pricing','view-privacy','feedback'])assert.ok(html.includes('id="'+id+'"'),id+' must be present in the production HTML');
 for(const [,selector] of components)assert.ok(!html.includes('<'+selector),selector+' must be expanded during static template composition');
 const scripts=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(scripts.some(path=>path.includes('/assets/')),'hashed Angular entry bundle must be referenced');
 for(const scriptPath of scripts)await access('dist/cloudflare/'+(scriptPath.startsWith('/')?scriptPath.slice(1):scriptPath));
 assert.ok(!scripts.some(path=>path.endsWith('/app.js')||path==='app.js'||path.endsWith('/admin.js')||path==='admin.js'),'unbundled legacy entrypoint must not be loaded directly');
});

test('Angular bootstrap keeps backend policy authoritative and fails closed',async()=>{
 const service=await read('src/app/core/bootstrap.service.ts');
 assert.match(service,/Promise\.all/);
 assert.match(service,/\/api\/account/);
 assert.match(service,/\/api\/policy/);
 assert.match(service,/spreadsheetProcessing\s*!==\s*'browser-only'/);
 assert.match(service,/rawSpreadsheetUploads\s*!==\s*false/);
 assert.match(service,/catch\s*\{\s*return null/);
 const app=await read('src/app/app.component.ts');
 assert.match(app,/snapshot\)window\.__SAFEPRICE_BOOTSTRAP__=snapshot/);
 assert.match(app,/\/legacy\/app\.js/);
});


test('production Angular header renders the approved SafePrice logo asset',async()=>{
 const header=await read('src/app/components/header/header.component.html');
 const angular=JSON.parse(await read('angular.json'));
 const assets=angular.projects.safeprice.architect.build.options.assets;
 assert.match(header,/<img[^>]+class="brand-logo"[^>]+src="\/SafePrice\.svg/);
 assert.ok(assets.some(asset=>asset.input==='public'&&asset.output==='/'),'public brand assets must be copied to the site root');
 const productionHtml=await read('dist/cloudflare/index.html');
 assert.match(productionHtml,/<img[^>]+class="brand-logo"[^>]+src="\/SafePrice\.svg/);
 await access('dist/cloudflare/SafePrice.svg');
});

test('footer retains the official SafePrice LinkedIn destination and accessible brand icon',async()=>{
 const html=await read('src/app/components/footer/footer.component.html');
 const css=await read('src/styles.css');
 assert.ok(html.includes('© <span id="currentYear"></span> SafePrice'));
 assert.ok(html.includes('https://www.linkedin.com/company/safeprice-retailops'));
 assert.ok(html.includes('target="_blank" rel="noopener noreferrer"'));
 assert.ok(html.includes('aria-label="Follow SafePrice on LinkedIn"'));
 assert.ok(html.includes('data-tooltip="Follow SafePrice on LinkedIn"'));
 assert.ok(html.includes('viewBox="0 0 24 24"'));
 assert.ok(css.includes('.linkedin-link:focus-visible'));
 assert.ok(css.includes('prefers-reduced-motion:reduce'));
 assert.ok(css.includes('min-width:44px'));
});
