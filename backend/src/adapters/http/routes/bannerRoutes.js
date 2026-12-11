import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { AppError } from '../../../shared/errors/AppError.js';
import { inspectRaster, maxRasterBytes } from '../../../application/banner/rasterValidation.js';
import { mediaDir } from '../../persistence/postgres/repositories/PgBannerRepository.js';
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:maxRasterBytes,files:3,fields:2,fieldSize:512,parts:5}}).fields(['desktop','tablet','mobile'].map(name=>({name,maxCount:1})));
function guardWrite(req,res,next){if(['GET','HEAD','OPTIONS'].includes(req.method))return next();if(req.get('X-Banner-Studio')!=='1'||(req.get('sec-fetch-site')&&!['same-origin','none'].includes(req.get('sec-fetch-site'))))return next(new AppError('Solicitud no autorizada.',403));if(req.get('origin')){try{if(new URL(req.get('origin')).hostname!==new URL(`http://${req.get('host')}`).hostname)return next(new AppError('Origen no autorizado.',403));}catch{return next(new AppError('Origen inválido.',403));}}next();}
let uploads=0;
function boundedUpload(req,res,next){if(uploads>=2)return next(new AppError('Hay otras cargas en curso. Intenta de nuevo.',429));uploads++;let done=false;const release=()=>{if(!done){done=true;uploads--;}};res.once('finish',release);res.once('close',release);upload(req,res,next);}
export function bannerRoutes(repo){const router=Router();router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
 router.get('/public',wrap(async(req,res)=>{const [banners,settings]=await Promise.all([repo.list(true),repo.settings()]);res.json({banners,settings});}));
 router.get('/media/:id',wrap(async(req,res)=>{const m=await repo.mediaFile(req.params.id,req.user?.role==='admin');if(!/^[a-f0-9]{32,64}\.(webp|png)$/.test(m.storage_key))throw new AppError('Recurso inválido.',404);res.type(m.mime_type);res.set('X-Content-Type-Options','nosniff');res.sendFile(path.join(mediaDir,m.storage_key));}));
 const admin=Router();admin.use(requireAuth,requireAdmin,guardWrite);admin.use(rateLimit({windowMs:60*1000,max:240,standardHeaders:true,legacyHeaders:false}));
 admin.get('/banners',wrap(async(req,res)=>res.json(await repo.list())));
 admin.post('/banners',wrap(async(req,res)=>res.status(201).json(await repo.save(req.body.banner,{createOnly:true,user:req.user}))));
 admin.put('/banners/:id',wrap(async(req,res)=>{if(req.params.id!==req.body.banner?.id)throw new AppError('ID inválido.');res.json(await repo.save(req.body.banner,{user:req.user}));}));
 admin.patch('/banners/:id/active',wrap(async(req,res)=>res.json(await repo.toggle(req.params.id,req.body.active,req.body.version,req.user))));
 admin.delete('/banners/:id',wrap(async(req,res)=>res.json(await repo.remove(req.params.id,req.body.version,req.user))));
 admin.put('/order',wrap(async(req,res)=>res.json(await repo.reorder(req.body.ids,req.body.versions,req.user))));
 admin.get('/settings',wrap(async(req,res)=>res.json(await repo.settings())));
 admin.put('/settings',wrap(async(req,res)=>res.json(await repo.saveSettings(req.body,req.user))));
 admin.get('/media',wrap(async(req,res)=>res.json(await repo.mediaList())));
 admin.post('/media',rateLimit({windowMs:60*1000,max:12,standardHeaders:true,legacyHeaders:false}),boundedUpload,wrap(async(req,res)=>{const name=req.body.name;if(typeof name!=='string'||!name.trim()||name.length>200||/[\u0000-\u001f<>]/.test(name))throw new AppError('Nombre inválido.');const files=Object.values(req.files||{}).flat();if(!files.some(f=>f.fieldname==='desktop'))throw new AppError('Falta la imagen principal.');res.status(201).json(await repo.addMedia(name,files.map(f=>({...f,...inspectRaster(f.buffer)})),req.user));}));
 admin.get('/media/:id/usage',wrap(async(req,res)=>res.json(await repo.usage(req.params.id))));
 admin.delete('/media/:id',wrap(async(req,res)=>res.json(await repo.removeMedia(req.params.id,req.user))));
 router.use('/admin',admin);return router;}
