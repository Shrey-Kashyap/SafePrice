import {mkdir,copyFile,readdir} from 'node:fs/promises';
const source='node_modules/@huggingface/transformers/dist';
await mkdir('public/vendor/ort',{recursive:true});
await copyFile(source+'/transformers.min.js','public/vendor/transformers.js');
for(const file of await readdir(source))if(/^ort-wasm.*\.(wasm|mjs)$/.test(file))await copyFile(source+'/'+file,'public/vendor/ort/'+file);
const ort='node_modules/onnxruntime-web/dist';
for(const file of await readdir(ort))if(/^ort-wasm.*\.(wasm|mjs)$/.test(file))await copyFile(ort+'/'+file,'public/vendor/ort/'+file);
