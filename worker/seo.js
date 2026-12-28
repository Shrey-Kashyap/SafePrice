// One public origin for OAuth, campaign URL consolidation, and the sitemap.
export const PUBLIC_ORIGIN='https://safeprice.retailops.workers.dev';
const home=PUBLIC_ORIGIN+'/';
const title='SafePrice | Shopify CSV Price & Cost Checker';
const description='Compare a Shopify product CSV with a supplier Excel or CSV file. Find duplicate SKUs, unexpected price drops and cost changes before you import.';
const attr=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// Topic labels for metadata consumers. Google Search ignores the HTML keywords tag.
const keywords=['SafePrice Shopify CSV checker','Shopify price update checker','supplier price list comparison','Shopify cost per item','Excel SKU matching','Shopify rollback CSV',
 'Shopify CSV pre-import check','bulk product price review','missing variant SKU check','supplier XLSX cost updates'];
export function seoHead(guides=GUIDE_PATHS.map(path=>({url:PUBLIC_ORIGIN+path}))){
 const schema={'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':home+'#organization',name:'SafePrice',url:home,logo:home+'safeprice-logo.png',sameAs:['https://www.linkedin.com/company/safeprice-retailops']},{'@type':'SoftwareApplication','@id':home+'#software','name':'SafePrice','url':home,'image':home+'safeprice-logo.png','description':description,'applicationCategory':'BusinessApplication','applicationSubCategory':'Shopify CSV price and cost review',inLanguage:'en',
   subjectOf:guides.map(guide=>({'@id':guide.url+'#article','@type':'TechArticle',url:guide.url})),
   'operatingSystem':'Web browser','browserRequirements':'Modern browser with JavaScript','isPartOf':{'@id':home+'#website'},'publisher':{'@id':home+'#organization'},'audience':{'@type':'BusinessAudience',audienceType:'Shopify merchants and catalog managers'},'featureList':['Browser-only Shopify CSV and Excel review','Exact SKU and variant matching','Price and cost update previews','Fresh-export conflict checks','Local recovery CSV preparation']},
  {'@type':'WebPage','@id':home+'#page',url:home,name:title,description,keywords,inLanguage:'en',about:{'@id':home+'#software'},
   isPartOf:{'@id':home+'#website'},mainEntity:{'@id':home+'#software'}},
  {'@type':'WebSite','@id':home+'#website',name:'SafePrice',url:home,inLanguage:'en',publisher:{'@id':home+'#organization'},hasPart:guides.map(guide=>({'@type':'WebPage','@id':guide.url+'#page',...guide}))} ]};
 return [
  '<meta name="application-name" content="SafePrice">',
  '<meta name="keywords" content="'+attr(keywords.join(', '))+'">',
  '<link rel="canonical" href="'+home+'">',
  '<meta name="robots" content="index,follow">',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="SafePrice">',
  '<meta property="og:title" content="'+attr(title)+'">',
  '<meta property="og:description" content="'+attr(description)+'">',
  '<meta property="og:url" content="'+home+'">',
  '<meta property="og:image" content="'+home+'safeprice-logo.png"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512"><meta property="og:image:alt" content="SafePrice logo"><meta name="twitter:image" content="'+home+'safeprice-logo.png"><meta name="twitter:image:alt" content="SafePrice logo">',
  '<meta name="twitter:card" content="summary">',
  '<meta name="twitter:title" content="'+attr(title)+'">',
  '<meta name="twitter:description" content="'+attr(description)+'">',
  '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
 ].join('');
}
export const robotsTxt=()=>[
 'User-agent: *',
 'Allow: /',
 'Disallow: /api/',
 'Disallow: /auth/',
 'Disallow: /admin',
 '',
 '# Allow search discovery in ChatGPT; training crawler preference is independent.',
 'User-agent: OAI-SearchBot',
 'Allow: /',
 'Disallow: /api/',
 'Disallow: /auth/',
 'Disallow: /admin',
 '',
 'User-agent: GPTBot',
 'Disallow: /',
 'Sitemap: '+PUBLIC_ORIGIN+'/sitemap.xml',''
].join('\n');
// Only list real public content URLs (not hash tabs, UTM variants, or admin).
// The wildcard robots group permits OAI-SearchBot and other search crawlers on public pages.
export const GUIDE_PATHS=['/guides/shopify-csv-tutorial.html','/guides/shopify-cost-per-item.html','/guides/shopify-price-update.html','/guides/supplier-sku-matching.html','/guides/stale-export-rollback.html'];
export const sitemapXml=()=>`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${home}</loc></url>
${GUIDE_PATHS.map(path=>'  <url><loc>'+PUBLIC_ORIGIN+path+'</loc></url>').join('\n')}
</urlset>
`;

// Google Search Console FILE verification. The owner sets the exact downloaded
// google*.html filename as a Cloudflare runtime variable; never accept a token
// from the request or write it into a public commit.
export function verificationResponse(request,configuredFile){
 const url=new URL(request.url);
 if(url.origin!==PUBLIC_ORIGIN||typeof configuredFile!=='string'||!/^google[A-Za-z0-9_-]{8,128}\.html$/.test(configuredFile)||url.pathname!=='/'+configuredFile)return null;
 const headers={'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{...headers,allow:'GET, HEAD'}});
 return new Response(request.method==='HEAD'?null:'google-site-verification: '+configuredFile,{headers});
}

export function bingVerification(request, code){
 const url=new URL(request.url);
 if(url.origin!==PUBLIC_ORIGIN || url.pathname!=='/BingSiteAuth.xml' ||
    typeof code!=='string' || !/^[a-fA-F0-9]{32}$/.test(code))return null;
 const headers={'content-type':'application/xml; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow'};
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,allow:'GET, HEAD'}});
 return new Response(request.method==='HEAD'?null:'<?xml version="1.0"?><users><user>'+code+'</user></users>',{headers});
}
