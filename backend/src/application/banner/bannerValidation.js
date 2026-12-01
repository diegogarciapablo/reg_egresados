import { AppError } from '../../shared/errors/AppError.js';
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const bannerId = /^[a-z0-9][a-z0-9_-]{0,79}$/;
export const builtin = /^\/banner-studio\/assets\/images\/banner-0[1-6](?:-tablet|-mobile)?\.webp$/;
export const mediaUrl = /^\/api\/banner-studio\/media\/([0-9a-f-]{36})$/i;
const fail = message => { throw new AppError(message); };
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function bounded(v, depth=0) {
  if (depth>10) fail('Composición demasiado profunda.');
  if (v === null || typeof v === 'boolean') return;
  if (typeof v === 'number') { if (!Number.isFinite(v) || Math.abs(v)>1e9) fail('Número inválido.'); return; }
  if (typeof v === 'string') { if (v.length>2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) fail('Texto inválido.'); return; }
  if (Array.isArray(v)) { if(v.length>50) fail('Demasiados elementos.'); v.forEach(x=>bounded(x,depth+1));return; }
  if (!obj(v) || Object.keys(v).length>100) fail('Configuración inválida.');
  for (const [k,x] of Object.entries(v)) { if (!/^[a-zA-Z0-9_-]{1,100}$/.test(k)||['__proto__','constructor','prototype'].includes(k)) fail('Campo inválido.'); bounded(x,depth+1); }
}
function str(v,max,label,required=false) { if(typeof v!=='string'||v.length>max||(required&&!v.trim())) fail(`${label} inválido.`);return v; }
function optEnum(v,values,label){if(v!=null&&!values.includes(v))fail(`${label} inválido.`);}
function optRange(v,min,max,label){if(v!=null&&(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max))fail(`${label} inválido.`);}
function optBool(v,label){if(v!=null&&typeof v!=='boolean')fail(`${label} inválido.`);}
function validateUrl(v){if(typeof v!=='string'||v.length>1500||/[\s\\<>"`\u0000-\u001f\u007f-\u009f]/u.test(v)||v.startsWith('//')||/%(?![\da-f]{2})|%(?:0[\da-f]|1[\da-f]|7f|5c)/i.test(v))fail('Enlace inválido.');if(!v.startsWith('/')&&!/^https?:\/\/[^/]/i.test(v))fail('El enlace debe ser una ruta interna o HTTP/HTTPS.');let u;try{u=new URL(v,'https://internal.invalid');}catch{fail('Enlace inválido.');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)fail('Enlace inválido.');}
const topKeys=new Set('id active order version draftPending category title titleAccent subtitle description buttonDestination buttonText buttonUrl buttonStyle buttonUpcoming buttonLocked buttonTarget buttonMessage secondaryButton secondaryEnabled mediaType mediaId desktopImage tabletImage mobileImage preferredVariant desktopFit tabletFit mobileFit desktopCrop tabletCrop mobileCrop graphicLayers contentLayers alignment contentPosition visualTemplate animation durationMs focalPosition tabletFocalPosition mobileFocalPosition overlayOpacity overlaySpread overlayDirection photoMotion photoInset placeholderTheme isResponsivePackage desktopWidth desktopHeight desktopSize tabletWidth tabletHeight tabletSize mobileWidth mobileHeight mobileSize'.split(' '));
function action(a){if(a==null)return; if(!obj(a))fail('Botón inválido.');const d=a.destination??a.buttonDestination;optEnum(d,['none','directorio','registro','empleos','posgrado','custom'],'Destino');if(d==='custom')validateUrl(a.url??'');if(a.text!=null)str(a.text,100,'Botón');optEnum(a.target,['_self','_blank'],'Destino de ventana');optEnum(a.style,['solid','outline','ghost','primary','secondary','text'],'Estilo de botón');}
function imageRef(value,slot,refs,owner){if(value==null||value==='')return;if(typeof value!=='string')fail('Imagen inválida.');if(builtin.test(value)){if(owner&&owner!==`builtin-${Number(value.match(/banner-0([1-6])/)[1])}`)fail('La imagen no corresponde al recurso seleccionado.');return;}const m=value.match(mediaUrl);if(!m||!uuid.test(m[1]))fail('Recurso no autorizado.');if(owner&&!uuid.test(owner))fail('La imagen no corresponde a la biblioteca.');refs.push({slot,id:m[1],owner:owner||null});}
function mediaId(v){if(v!=null&&v!==''&&!(typeof v==='string'&&(uuid.test(v)||/^builtin-[1-6]$/.test(v))))fail('Biblioteca inválida.');}
function geometry(v, structural=false, nested=false){
 if(v==null)return;if(!obj(v))fail('Geometría inválida.');
 for(const k of ['x','y','widthPct','opacity'])optRange(v[k],0,100,k);
 optRange(v.zIndex,1,50,'Orden de capa');optRange(v.fontScale,.65,1.5,'Escala de texto');optRange(v.buttonGapRem,0,3,'Separación');optRange(v.aspectRatio,.001,4096,'Proporción');optRange(v.naturalWidth,1,4096,'Ancho');optRange(v.naturalHeight,1,4096,'Alto');
 optEnum(v.textAlign,['left','center','right'],'Alineación de capa');
 for(const k of ['visible','enabled','customized','sizeCustomized','alignmentCustomized','isStructural'])optBool(v[k],k);
 if(v.name!=null)str(v.name,200,'Nombre de capa');
 if(v.deviceOverrides!=null){if(nested||!obj(v.deviceOverrides)||Object.keys(v.deviceOverrides).some(k=>!['tablet','mobile','desktop'].includes(k)))fail('Dispositivo inválido.');for(const value of Object.values(v.deviceOverrides))geometry(value,structural,true);}
 if(v.initialDefaults!=null){if(nested)fail('Geometría inválida.');geometry(v.initialDefaults,structural,true);}
}
function framing(v){if(v==null)return;if(!obj(v))fail('Encuadre inválido.');optRange(v.x,0,100,'Foco X');optRange(v.y,0,100,'Foco Y');optRange(v.zoom,0.1,5,'Zoom');if(v.auto!=null){if(!obj(v.auto))fail('Encuadre automático inválido.');optEnum(v.auto.layout,['auto','full','separate','ambient','full-bleed','split','integrated'],'Encuadre');optRange(v.auto.margin,3,12,'Margen');optRange(v.auto.ambient,0,65,'Fondo ambiental');}}
export function validateBanner(input){
  if(!obj(input))fail('Banner inválido.');bounded(input);
  const c=Object.fromEntries(Object.entries(input).filter(([k])=>topKeys.has(k)));
  if(!bannerId.test(c.id??''))fail('ID inválido.');str(c.category??'',150,'Categoría');
  if(!Array.isArray(c.title)||c.title.length!==2)fail('El título debe tener dos líneas.');str(c.title[0],180,'Título',true);str(c.title[1],180,'Segunda línea');str(c.description??'',1500,'Descripción');
  optBool(c.active,'Estado');optRange(c.order,1,10000,'Orden');optEnum(c.mediaType,['image','placeholder'],'Tipo multimedia');optEnum(c.preferredVariant,['auto','desktop','tablet','mobile','svg','webp'],'Variante');
  optEnum(c.alignment,['left','center','right'],'Alineación');optEnum(c.contentPosition,['low','center','high','top','bottom'],'Posición');
  optRange(c.overlayOpacity,0,1,'Overlay');optRange(c.overlaySpread,0,1,'Extensión del overlay');optRange(c.photoInset,0,.5,'Margen fotográfico');optRange(c.durationMs,1000,120000,'Duración');optEnum(c.animation,['rise','fade','slide','none'],'Animación');optEnum(c.photoMotion,['zoom-in','zoom-out','pan','diagonal','drift','approach','none'],'Movimiento');optEnum(c.placeholderTheme,['identity','alumni','innovation','profiles','learning','community'],'Tema');optEnum(c.visualTemplate,['cinematic','panoramic','institutional','poster','reveal','custom'],'Plantilla');
  if(c.overlayDirection!=null&&!/^(to (?:left|right|top|bottom)(?: (?:left|right|top|bottom))?|\d{1,3}deg)$/.test(c.overlayDirection))fail('Dirección del overlay inválida.');
  for(const k of ['focalPosition','tabletFocalPosition','mobileFocalPosition'])if(c[k]!=null&&!/^\d{1,3}(?:\.\d+)?% \d{1,3}(?:\.\d+)?%$/.test(c[k]))fail('Posición focal inválida.');
  for(const k of ['desktopFit','tabletFit','mobileFit'])optEnum(c[k],['auto','cover','contain','custom'],'Encuadre');
  for(const k of ['desktopCrop','tabletCrop','mobileCrop'])framing(c[k]);
  action({destination:c.buttonDestination,text:c.buttonText,url:c.buttonUrl,style:c.buttonStyle,target:c.buttonTarget});if(c.secondaryEnabled===false)c.secondaryButton=null;action(c.secondaryButton);
  const refs=[];mediaId(c.mediaId);
  for(const k of ['desktopImage','tabletImage','mobileImage'])imageRef(c[k],`main:${k}`,refs,c.mediaId);
  if(c.mediaType==='image'&&!c.desktopImage)fail('Falta la fotografía principal.');
  if(c.graphicLayers!=null){if(!Array.isArray(c.graphicLayers)||c.graphicLayers.length>20)fail('Máximo 20 capas gráficas.');const ids=new Set();for(const l of c.graphicLayers){if(!obj(l)||typeof l.id!=='string'||! /^[a-zA-Z0-9_-]{1,100}$/.test(l.id)||ids.has(l.id))fail('Capa inválida o duplicada.');ids.add(l.id);mediaId(l.mediaId);geometry(l);imageRef(l.src,`graphic:${l.id}`,refs,l.mediaId);if(!l.src)fail('Falta la imagen de la capa.');delete l.blob;}}
  if(c.contentLayers!=null){if(!obj(c.contentLayers)||Object.keys(c.contentLayers).some(k=>!['category','titleLine1','titleLine2','description','primaryButton','secondaryButton'].includes(k)))fail('Capas estructurales inválidas.');for(const l of Object.values(c.contentLayers))geometry(l,true);}
  // El renderizador normaliza geometría, escala y propiedades de las capas.
  delete c.version;delete c.draftPending;delete c.active;delete c.order;
  return {config:c,refs};
}
export function validateSettings(s){if(!obj(s))fail('Configuración inválida.');optBool(s.autoplay,'Autoplay');optRange(s.intervalMs,1000,120000,'Intervalo');optRange(s.fadeDurationMs,100,5000,'Fundido');optRange(s.defaultOverlayOpacity,0,1,'Overlay');if(s.defaultAnimation!=null)str(s.defaultAnimation,40,'Animación');return {autoplay:s.autoplay===true,intervalMs:Math.round(s.intervalMs??10000),fadeDurationMs:Math.round(s.fadeDurationMs??1080),defaultAnimation:s.defaultAnimation??'rise',defaultOverlayOpacity:s.defaultOverlayOpacity??.7};}
