// 30 секунд тестового тона для проверки воспроизведения, анализатора и перемотки.
const rate=8000, size=rate*30*2;
const wav=Buffer.alloc(44+size);
wav.write('RIFF');
wav.writeUInt32LE(size+36,4);
wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);
wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24);
wav.writeUInt32LE(rate*2,28);
wav.writeUInt16LE(2,32);
wav.writeUInt16LE(16,34);
wav.write('data',36);
wav.writeUInt32LE(size,40);
for(let i=0;i<size/2;i++)wav.writeInt16LE(8000*Math.sin(2*Math.PI*440*i/rate),44+i*2);
module.exports=wav;
