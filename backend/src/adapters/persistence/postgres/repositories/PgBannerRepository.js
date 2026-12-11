import { AppError, ConflictError, NotFoundError } from '../../../../shared/errors/AppError.js';
import { validateBanner, validateSettings, uuid, bannerId } from '../../../../application/banner/bannerValidation.js';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { assertFarolActor } from '../../../../application/assistant/agents/actionPolicy.js';
import { access, mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const farolMedia = process.env.NODE_ENV === 'test' && process.env.DB_NAME === 'red_alumni_ai_ui'
 ? process.env.FAROL_BANNER_MEDIA_DIR : null;
export const mediaDir = farolMedia ?? fileURLToPath(new URL('../../../../../multimedia/banners/', import.meta.url));
const mediaHref = id=>`/api/banner-studio/media/${id}`;
const missing=()=>new NotFoundError('Banner no encontrado.');
const confirmedDraftInput = ({order, ...input}) => ({...input,active:false});
const publicSelect=`SELECT b.id,b.active,b.display_order,b.version,r.configuration FROM banners b JOIN banner_revisions r ON r.banner_id=b.id AND r.kind='published' WHERE b.active ORDER BY b.display_order,b.id`;
const adminSelect=`SELECT b.id,b.active,b.display_order,b.version,d.configuration, (p.configuration IS DISTINCT FROM d.configuration) AS draft_pending FROM banners b JOIN banner_revisions d ON d.banner_id=b.id AND d.kind='draft' LEFT JOIN banner_revisions p ON p.banner_id=b.id AND p.kind='published' ORDER BY b.display_order,b.id`;
const toBanner = r=>({...r.configuration,id:r.id,active:r.active,order:r.display_order,version:r.version,draftPending:!!r.draft_pending});
export class PgBannerRepository {
 constructor(pool,withTransaction,audit){this.pool=pool;this.tx=withTransaction;this.audit=audit;}
 async list(publicOnly=false){return (await this.pool.query(publicOnly?publicSelect:adminSelect)).rows.map(toBanner);}
 async settings(){const {rows:[r]}=await this.pool.query('SELECT * FROM banner_settings WHERE id=1');if(!r)throw new AppError('Configuración no inicializada.',503);return {...r.configuration,autoplay:r.autoplay,intervalMs:r.interval_ms,version:r.version};}
 async log(c,user,action,id,details){await this.audit.create({userId:user.id,userEmail:user.email,userRole:user.role,entityType:'banner_studio',entityId:id,action,details},c);}
 async lock(c){await c.query('SELECT pg_advisory_xact_lock(734815)');}
 async writeRevision(c,id,kind,config,refs,user){
  await c.query(`INSERT INTO banner_revisions(banner_id,kind,configuration,updated_by) VALUES ($1,$2,$3,$4) ON CONFLICT (banner_id,kind) DO UPDATE SET configuration=EXCLUDED.configuration,updated_by=EXCLUDED.updated_by,updated_at=NOW()`,[id,kind,JSON.stringify(config),user.id]);
  await c.query('DELETE FROM banner_media_usage WHERE banner_id=$1 AND revision_kind=$2',[id,kind]);
  for(const ref of refs){const {rowCount}=await c.query(`INSERT INTO banner_media_usage(banner_id,revision_kind,slot,variant_id) SELECT $1,$2,$3,id FROM banner_media_variants WHERE id=$4 AND publishable AND ($5::uuid IS NULL OR media_id=$5)`,[id,kind,ref.slot,ref.id,ref.owner]);if(!rowCount)throw new AppError('La imagen seleccionada ya no existe o no se puede publicar.');}
 }
 async order(c,ids){for(let i=0;i<ids.length;i++)await c.query('UPDATE banners SET display_order=$2,version=version+1 WHERE id=$1 AND display_order<>$2',[ids[i],i+1]);}
 async saveConfirmedDraft(input,{user,isCurrent,operationId}){
  return this.save(confirmedDraftInput(input),{
   createOnly:true,user,confirmedDraft:{isCurrent,operationId}
  });
 }
 async saveConfirmedImageDraft(input,image,{user,isCurrent,operationId}){
  const execution={user,isCurrent,operationId};
  const existing=await this.reconcileConfirmedImageDraft(input,execution);
  if(existing)return existing;
  const paths=[];
  let readyToCommit=false;
  try{
   return await this.tx(async client=>{
    await this.lock(client);
    await assertFarolActor(client,user.id,'admin',isCurrent);
    const item=await this.addMedia(input.title.filter(Boolean).join(' '),
     [{...image,variantId:image.variant,fieldname:'desktop',size:image.buffer.length}],user,
     {id:image.id,isCurrent,operationId,provenance:'farol/banner-upload:'+operationId},{client,paths});
    if(item.desktopImage!==input.desktopImage||item.id!==input.mediaId)throw new ConflictError('La imagen no coincide con la propuesta.');
    const banner=await this.save(confirmedDraftInput(input),{createOnly:true,user,confirmedDraft:{isCurrent,operationId},client});
    if(!isCurrent())throw new ConflictError('La confirmación ya no está vigente.');
    readyToCommit=true;
    return banner;
   });
  }catch(error){
   // Una desconexión durante COMMIT puede ocultar una escritura válida. El recibo decide la reconciliación.
   if(!readyToCommit)await Promise.allSettled(paths.map(file=>unlink(file)));
   throw error;
  }
 }
 async reconcileConfirmedImageDraft(input,execution){
  const saved=await this.reconcileConfirmedDraft(input,execution);
  if(!saved)return null;
  const {rows:[media]}=await this.pool.query(
   'SELECT v.id,v.storage_key FROM banner_media_variants v JOIN banner_media m ON m.id=v.media_id WHERE m.id=$1 AND m.created_by=$2 AND m.metadata->>\'provenance\'=$3 AND v.variant=\'desktop\'',
   [input.mediaId,execution.user.id,'farol/banner-upload:'+execution.operationId]);
  if(!media||mediaHref(media.id)!==input.desktopImage||!/^[a-f0-9]{32}\.(png|webp)$/.test(media.storage_key)){
   throw new ConflictError('La imagen del borrador no coincide con el recibo.');
  }
  await access(path.join(mediaDir,media.storage_key));
  return saved;
 }
 async reconcileConfirmedDraft(input,{user,isCurrent,operationId}){
  const {config}=validateBanner(confirmedDraftInput(input));
  return this.tx(async c=>{
   await this.lock(c);
   await assertFarolActor(c,user.id,'admin',isCurrent);
   const receipt=await c.query(`SELECT 1 FROM audit_logs
    WHERE entity_type='banner_studio' AND entity_id=$1 AND user_id=$2 AND action='save_draft' AND details=$3 LIMIT 1`,
   [config.id,user.id,operationId]);
   return receipt.rowCount ? this.verifyConfirmedDraft(c,config.id,user,config) : null;
  });
 }
 async ownAssistantDraft(id,userId){
  const {rows:[row]}=await this.pool.query(`
   SELECT b.id,b.version,b.active,b.display_order,d.configuration
   FROM banners b JOIN banner_revisions d ON d.banner_id=b.id AND d.kind='draft'
   WHERE b.id=$1 AND b.created_by=$2 AND NOT b.active AND b.id LIKE 'farol-ai-%'
   AND NOT EXISTS (SELECT 1 FROM banner_revisions p WHERE p.banner_id=b.id AND p.kind='published')`,[id,userId]);
  return row ? toBanner(row) : null;
 }
 async assistantPreviousRevision(id,userId){
  const {rows:[row]}=await this.pool.query(`
   SELECT before_state FROM audit_logs WHERE entity_id=$1 AND user_id=$2 AND action='alumni_ai_banner_revision'
   ORDER BY created_at DESC LIMIT 1`,[id,userId]);
  return row?.before_state ?? null;
 }
 async saveConfirmedRevision(input,{user,isCurrent,operationId}){
  const {config,refs}=validateBanner(input);
  return this.tx(async c=>{
   await this.lock(c);
   await assertFarolActor(c,user.id,'admin',isCurrent);
   const {rows:[old]}=await c.query(`
    SELECT b.version,b.created_by,b.active,d.configuration,
      EXISTS(SELECT 1 FROM banner_revisions p WHERE p.banner_id=b.id AND p.kind='published') AS published
    FROM banners b JOIN banner_revisions d ON d.banner_id=b.id AND d.kind='draft' WHERE b.id=$1 FOR UPDATE OF b`,[config.id]);
   if(!old||old.created_by!==user.id||old.active||old.published||!config.id.startsWith('farol-ai-'))throw missing();
   const receipt=await c.query(`
    SELECT 1 FROM audit_logs WHERE entity_id=$1 AND user_id=$2 AND action='alumni_ai_banner_revision' AND details=$3`,
    [config.id,user.id,operationId]);
   if(receipt.rowCount)return this.verifyConfirmedDraft(c,config.id,user,config);
   if(old.version!==input.version)throw new ConflictError('El borrador cambió. Prepara una revisión nueva.');
   await this.writeRevision(c,config.id,'draft',config,refs,user);
   await c.query('UPDATE banners SET version=version+1,updated_by=$2,updated_at=NOW() WHERE id=$1',[config.id,user.id]);
   const saved=await this.verifyConfirmedDraft(c,config.id,user,config);
   if(!isCurrent())throw new ConflictError('La confirmación ya no está vigente.');
   await this.audit.create({userId:user.id,userEmail:user.email,userRole:'admin',entityType:'banner_studio',
    entityId:config.id,action:'alumni_ai_banner_revision',details:operationId,beforeState:old.configuration},c);
   return saved;
  });
 }
 async verifyConfirmedDraft(c,id,user,config){
  const {rows:[row]}=await c.query(`
   SELECT b.id,b.version,b.active,b.created_by,d.configuration,
     EXISTS(SELECT 1 FROM banner_revisions p WHERE p.banner_id=b.id AND p.kind='published') AS published
   FROM banners b JOIN banner_revisions d ON d.banner_id=b.id AND d.kind='draft' WHERE b.id=$1`,[id]);
  if(!row||row.active||row.published||row.created_by!==user.id||!isDeepStrictEqual(row.configuration,config)){
   throw new ConflictError('El borrador no coincide con la operación confirmada.');
  }
  return {id:row.id,version:row.version,active:false};
 }
 async save(input,{createOnly=false,user,confirmedDraft,client}){
  const {config,refs}=validateBanner(input);const id=config.id;
  const run=async c=>{await this.lock(c);const {rows:[old]}=await c.query('SELECT * FROM banners WHERE id=$1 FOR UPDATE',[id]);
   if(confirmedDraft){
    await assertFarolActor(c,user.id,'admin',confirmedDraft.isCurrent);
    if(old)return this.verifyConfirmedDraft(c,id,user,config);
   }
   if(createOnly&&old)throw new ConflictError('Ya existe ese banner.');
   if(!createOnly&&!old)throw missing();
   if(old&&input.version!==old.version)throw new ConflictError('El banner cambió desde que lo abriste. Conserva el borrador y vuelve a cargar.');
   if(!old){const {rows:[{count}]}=await c.query('SELECT count(*)::int AS count FROM banners');if(count>=60)throw new AppError('Límite de 60 banners.');await c.query('INSERT INTO banners(id,active,display_order,created_by,updated_by) VALUES($1,FALSE,$2,$3,$3)',[id,count+1,user.id]);}
   await this.writeRevision(c,id,'draft',config,refs,user);
   if(input.active===true)await this.writeRevision(c,id,'published',config,refs,user);
   await c.query('UPDATE banners SET active=CASE WHEN $2 THEN TRUE ELSE active END,version=version+1,updated_by=$3,updated_at=NOW() WHERE id=$1',[id,input.active===true,user.id]);
   const {rows}=await c.query('SELECT id FROM banners WHERE id<>$1 ORDER BY display_order,id',[id]);let ids=rows.map(r=>r.id);ids.splice(Math.min(ids.length,Math.max(0,Math.trunc(input.order||ids.length+1)-1)),0,id);await this.order(c,ids);
   await this.log(c,user,input.active?'publish':'save_draft',id,confirmedDraft?.operationId);
   return confirmedDraft ? this.verifyConfirmedDraft(c,id,user,config) : {id};
  };
  return client?run(client):this.tx(run);
 }
 async toggle(id,active,version,user){if(!bannerId.test(id)||typeof active!=='boolean')throw new AppError('Estado inválido.');return this.tx(async c=>{await this.lock(c);const {rows:[r]}=await c.query("SELECT b.version,d.configuration FROM banners b JOIN banner_revisions d ON d.banner_id=b.id AND d.kind='draft' WHERE b.id=$1 FOR UPDATE OF b",[id]);if(!r)throw missing();if(version!==r.version)throw new ConflictError('El banner cambió. Actualiza la lista.');if(active){const {config,refs}=validateBanner({...r.configuration,id});await this.writeRevision(c,id,'published',config,refs,user);}await c.query('UPDATE banners SET active=$2,version=version+1,updated_by=$3,updated_at=NOW() WHERE id=$1',[id,active,user.id]);await this.log(c,user,active?'publish':'disable',id);return {id,active};});}
 async remove(id,version,user){if(!bannerId.test(id))throw missing();return this.tx(async c=>{await this.lock(c);const {rowCount}=await c.query('DELETE FROM banners WHERE id=$1 AND version=$2',[id,version]);if(!rowCount)throw new ConflictError('El banner ya no existe o cambió.');await this.log(c,user,'delete',id);return {id};});}
 async reorder(ids,versions,user){if(!Array.isArray(ids)||ids.length>60||ids.some(id=>!bannerId.test(id))||new Set(ids).size!==ids.length)throw new AppError('Orden inválido.');return this.tx(async c=>{await this.lock(c);const {rows}=await c.query('SELECT id,version FROM banners ORDER BY display_order,id');const valid=new Set(rows.map(r=>r.id));if(ids.length!==valid.size||ids.some(id=>!valid.has(id))||!versions||rows.some(r=>versions[r.id]!==r.version))throw new ConflictError('La lista cambió; actualízala.');await this.order(c,ids);await this.log(c,user,'reorder',null);return {ok:true};});}
 async saveSettings(input,user){const s=validateSettings(input);return this.tx(async c=>{await this.lock(c);const {rowCount}=await c.query('UPDATE banner_settings SET autoplay=$1,interval_ms=$2,configuration=$3,version=version+1,updated_by=$4,updated_at=NOW() WHERE id=1 AND version=$5',[s.autoplay,s.intervalMs,JSON.stringify({fadeDurationMs:s.fadeDurationMs,defaultAnimation:s.defaultAnimation,defaultOverlayOpacity:s.defaultOverlayOpacity}),user.id,input.version]);if(!rowCount)throw new ConflictError('La configuración cambió. Recarga antes de guardar.');await this.log(c,user,'settings',null);return s;});}
 async mediaList(client=this.pool){const {rows}=await client.query(`SELECT m.id,m.name,m.metadata,m.created_at,v.id AS variant_id,v.variant,v.mime_type,v.byte_size,v.width,v.height FROM banner_media m JOIN banner_media_variants v ON v.media_id=m.id ORDER BY m.created_at DESC,v.variant`);const items=new Map();for(const r of rows){const x=items.get(r.id)||{...r.metadata,id:r.id,name:r.name,createdAt:new Date(r.created_at).getTime()};x[r.variant+'Image']=mediaHref(r.variant_id);x[r.variant+'Width']=r.width;x[r.variant+'Height']=r.height;x[r.variant+'Size']=Number(r.byte_size);if(r.variant==='desktop')x.format=r.mime_type;items.set(r.id,x);}return [...items.values()];}
 async addMedia(name,files,user,confirmed,transaction){
  const id=confirmed?.id ?? randomUUID();
  const paths=transaction?.paths??[];
  await mkdir(mediaDir,{recursive:true});
  try {
   const run=async client=>{
    if(confirmed) await assertFarolActor(client,user.id,'admin',confirmed.isCurrent);
    await this.lock(client);
    if(confirmed){
     const found=await client.query('SELECT 1 FROM banner_media WHERE id=$1 AND created_by=$2 AND metadata->>\'provenance\'=$3',[id,user.id,confirmed.provenance]);
     if(found.rowCount){
      const item=(await this.mediaList(client)).find(entry=>entry.id===id);
      if(!item?.desktopImage)throw new ConflictError('Fondo sin variante verificable.');
      return item;
     }
    }
    const {rows:[count]}=await client.query('SELECT count(*)::int AS count FROM banner_media');
    if(count.count>=200)throw new AppError('Biblioteca llena (200 recursos).');
    const metadata={isResponsivePackage:files.length===3,...(confirmed?{provenance:confirmed.provenance}:{})};
    await client.query('INSERT INTO banner_media(id,name,metadata,created_by) VALUES($1,$2,$3,$4)',[id,name,metadata,user.id]);
    const item={id,name,...metadata,createdAt:Date.now()};
    for(const file of files){
     const variantId=file.variantId??randomUUID();
     const key=variantId.replaceAll('-','')+'.'+file.ext;
     const destination=path.join(mediaDir,key);
     await writeFile(destination,file.buffer,{flag:'wx'});
     paths.push(destination);
     await client.query(`INSERT INTO banner_media_variants(id,media_id,variant,storage_key,mime_type,byte_size,width,height,publishable)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,TRUE)`,[variantId,id,file.fieldname,key,file.mime,file.size,file.width,file.height]);
     const variant=file.fieldname;
     item[variant+'Image']=mediaHref(variantId);
     item[variant+'Width']=file.width;
     item[variant+'Height']=file.height;
     item[variant+'Size']=file.size;
     if(variant==='desktop')item.format=file.mime;
    }
    await this.log(client,user,'upload_media',id,confirmed?.operationId);
    return item;
   };
   return await (transaction?run(transaction.client):this.tx(run));
  }catch(error){
   if(!transaction)await Promise.allSettled(paths.map(file=>unlink(file)));
   throw error;
  }
 }
 async usage(id){if(!uuid.test(id))return [];const {rows}=await this.pool.query(`SELECT DISTINCT b.id,r.configuration->'title' AS title FROM banner_media_usage u JOIN banner_media_variants v ON v.id=u.variant_id JOIN banners b ON b.id=u.banner_id JOIN banner_revisions r ON r.banner_id=u.banner_id AND r.kind=u.revision_kind WHERE v.media_id=$1`,[id]);return rows.map(r=>Array.isArray(r.title)?r.title.join(' '):r.id);}
 async removeMedia(id,user){if(!uuid.test(id))throw new AppError('No se pueden eliminar los recursos institucionales.');const keys=await this.tx(async c=>{await this.lock(c);const {rows}=await c.query('SELECT storage_key FROM banner_media_variants WHERE media_id=$1 FOR UPDATE',[id]);if(!rows.length)throw new NotFoundError('Medio no encontrado.');const {rowCount}=await c.query('SELECT 1 FROM banner_media_usage u JOIN banner_media_variants v ON u.variant_id=v.id WHERE v.media_id=$1 LIMIT 1',[id]);if(rowCount)throw new ConflictError('El recurso está siendo utilizado por un banner o borrador.');await c.query('DELETE FROM banner_media WHERE id=$1',[id]);await this.log(c,user,'delete_media',id);return rows.map(r=>r.storage_key);});await Promise.allSettled(keys.map(k=>unlink(path.join(mediaDir,k))));return {id};}
 async mediaFile(id,admin){if(!uuid.test(id))throw new NotFoundError();const {rows:[r]}=await this.pool.query(`SELECT v.* FROM banner_media_variants v WHERE v.id=$1 AND ($2::boolean OR (v.publishable AND EXISTS(SELECT 1 FROM banner_media_usage u JOIN banners b ON b.id=u.banner_id WHERE u.variant_id=v.id AND u.revision_kind='published' AND b.active)))`,[id,admin]);if(!r)throw new NotFoundError('Recurso no disponible.');return r;}
}
