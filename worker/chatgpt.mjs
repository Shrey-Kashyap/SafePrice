import {publicPolicy} from './policy.js';

const counts = {
  catalogueRows: 'Rows in Shopify catalogue',
  supplierRows: 'Rows in supplier file',
  duplicateSkus: 'Unresolved duplicate identifiers',
  conflictingCosts: 'Unresolved conflicting supplier costs',
  priceWarnings: 'Unreviewed price warnings, including possible decimal mistakes',
  unmatchedRows: 'Unresolved supplier rows without a match'
};
const properties = Object.fromEntries(Object.entries(counts).map(([key, description]) =>
  [key, {type:'integer', minimum:0, maximum:2147483647, description}]));
properties.freshCatalogue = {type:'boolean', description:'Merchant confirmed a fresh catalogue'};
const tools = [
  ['get_safeprice_policy', 'Read supported workflow, privacy boundaries and row limits.', {}],
  ['review_safeprice_summary', 'Triage merchant-reported counts only. Never send files, rows, prices or identifiers. Do not guess missing values.', properties]
].map(([name, description, fields]) => ({
  name, description,
  inputSchema:{type:'object', properties:fields, required:Object.keys(fields), additionalProperties:false},
  annotations:{readOnlyHint:true, destructiveHint:false, openWorldHint:false, idempotentHint:true}
}));

function review(a) {
  const {limits} = publicPolicy();
  const actions = [];
  if (!a.freshCatalogue) actions.push('Export a fresh Shopify catalogue and repeat the comparison.');
  for (const key of ['catalogueRows','supplierRows']) {
    if (!a[key] || a[key] > limits[key]) actions.push(key + ' must be between 1 and ' + limits[key] + '.');
  }
  if (a.duplicateSkus) actions.push('Resolve duplicate SKUs without removing leading zeros.');
  if (a.conflictingCosts) actions.push('Verify supplier effective dates, units and currency before choosing a cost.');
  if (a.unmatchedRows) actions.push('Check SKU mappings and exclude unresolved rows.');
  if (a.priceWarnings) actions.push('Compare flagged changes with the source, including decimal placement.');
  return {
    status:actions.length ? 'review_needed' : 'local_checks_required',
    actions,
    next:'Run the full scan in SafePrice, confirm freshness and review update and rollback previews before approving any export.',
    workspace:'https://safeprice.retailops.workers.dev',
    scope:'Summary only. No rows verified, export authorized or Shopify changes made.'
  };
}

function call({name, arguments:args = {}}) {
  const tool = tools.find(t => t.name === name);
  if (!tool) return null;
  const fields = tool.inputSchema.properties;
  const valid = args && typeof args === 'object' && !Array.isArray(args)
    && Object.keys(args).length === Object.keys(fields).length
    && Object.entries(fields).every(([key, spec]) => Object.hasOwn(args,key) &&
      (spec.type === 'boolean' ? typeof args[key] === 'boolean'
        : Number.isInteger(args[key]) && args[key] >= 0 && args[key] <= spec.maximum));
  if (!valid) return {isError:true, content:[{type:'text',text:'Use only the required summary fields. Never include spreadsheet data.'}]};
  const data = name === 'get_safeprice_policy' ? publicPolicy() : review(args);
  return {content:[{type:'text',text:JSON.stringify(data)}], structuredContent:data};
}

const versions = ['2025-11-25','2025-06-18','2025-03-26'];
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== '/mcp' || url.search) return new Response(null,{status:404});
    if (request.method !== 'POST') return new Response(null,{status:405,headers:{Allow:'POST'}});
    const origin = request.headers.get('origin');
    if (origin && origin !== 'https://chatgpt.com') return new Response(null,{status:403});
    const version = request.headers.get('mcp-protocol-version');
    if (version && !versions.includes(version)) return new Response(null,{status:400});
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
      return new Response(null,{status:415});
    let id = null;
    const send = payload => Response.json({jsonrpc:'2.0',id,...payload},{headers:{'Cache-Control':'no-store'}});
    const error = (code,message) => send({error:{code,message}});
    let message;
    try {
      const decoder = new TextDecoder();
      let body = '', size = 0;
      for await (const chunk of request.body) {
        if ((size += chunk.byteLength) > 16384) return new Response(null,{status:413});
        body += decoder.decode(chunk,{stream:true});
      }
      message = JSON.parse(body + decoder.decode());
    } catch { return error(-32700,'Parse error'); }
    if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string')
      return error(-32600,'Invalid request');
    if (!Object.hasOwn(message,'id')) return new Response(null,{status:202});
    if (typeof message.id !== 'string' && !Number.isSafeInteger(message.id))
      return error(-32600,'Invalid request');
    id = message.id;
    const params = message.params ?? {};
    switch (message.method) {
      case 'initialize':
        return send({result:{
          protocolVersion:versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
          capabilities:{tools:{listChanged:false}}, serverInfo:{name:'safeprice',version:'0.1.0'}
        }});
      case 'ping': return send({result:{}});
      case 'tools/list': return send({result:{tools}});
      case 'tools/call': {
        const result = call(params);
        return result ? send({result}) : error(-32602,'Unknown tool');
      }
      default: return error(-32601,'Method not found');
    }
  }
};
