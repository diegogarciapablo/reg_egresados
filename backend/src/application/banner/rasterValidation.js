import { AppError } from '../../shared/errors/AppError.js';
export const maxRasterBytes = 3*1024*1024;
const bad=()=>{throw new AppError('Imagen inválida. Solo PNG y WebP estáticos, hasta 3 MB por variante.');};
export function inspectRaster(b){
 if(!Buffer.isBuffer(b)||b.length<24||b.length>maxRasterBytes)bad();
 let width,height,mime,ext;
 if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){
  if(b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR'||b.length<45)bad();width=b.readUInt32BE(16);height=b.readUInt32BE(20);mime='image/png';ext='png';
  let end=false,data=false;for(let i=8;i+12<=b.length;){const n=b.readUInt32BE(i),type=b.toString('ascii',i+4,i+8);if(n>b.length-i-12||['acTL','fcTL','fdAT'].includes(type))bad();if(type==='IDAT')data=true;if(type==='IEND'){end=n===0&&i+12===b.length;break;}i+=n+12;}if(!end||!data)bad();
 }else if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'&&b.readUInt32LE(4)===b.length-8){
  mime='image/webp';ext='webp';let actual=false,canvas=null;let i=12;for(;i+8<=b.length;){const type=b.toString('ascii',i,i+4),n=b.readUInt32LE(i+4),p=i+8;if(n>b.length-p||['ANIM','ANMF'].includes(type))bad();if(type==='VP8X'){if(n!==10||(b[p]&2))bad();canvas=[b.readUIntLE(p+4,3)+1,b.readUIntLE(p+7,3)+1];}if(type==='VP8 '){if(actual||n<10||b[p+3]!==157||b[p+4]!==1||b[p+5]!==42)bad();width=b.readUInt16LE(p+6)&16383;height=b.readUInt16LE(p+8)&16383;actual=true;}if(type==='VP8L'){if(actual||n<5||b[p]!==47)bad();const bits=b.readUInt32LE(p+1);width=(bits&16383)+1;height=((bits>>>14)&16383)+1;actual=true;}i=p+n+(n%2);}if(!actual||i!==b.length||canvas&&(canvas[0]!==width||canvas[1]!==height))bad();
 }else bad();
 if(!width||!height||width>4096||height>4096||width*height>8000000)bad();return {width,height,mime,ext};
}
