'use strict';

const uploadedMusic = new Map();
function musicRow(item={}) {
  const row=document.createElement('fieldset');
  row.original=item;
  const title=control(row,'Название',item.title || '');
  title.required=true;
  title.maxLength=90;
  const station=control(row,'Раздел',item.section || 'Модем');
  station.className='station';
  station.setAttribute('list','music-sections');
  station.maxLength=36;
  station.required=true;
  const file=control(row,item.src?'Заменить аудиофайл':'Аудиофайл','');
  file.type='file';
  file.accept='.mp3,.ogg,.m4a,.wav';
  const path=document.createElement('input');
  path.type='hidden';
  path.value=item.src || '';
  const audio=document.createElement('audio');
  audio.controls=true;
  audio.preload='none';
  row.append(path);
  const copyright=control(row,'© Правообладатель',item.copyright || '');
  copyright.className='copyright';
  copyright.placeholder='Имя или название без знака ©';
  copyright.maxLength=100;
  row.append(audio);
  row.refreshAudio=()=>{
    releaseMedia(row);
    const local=file.files[0] || uploadedMusic.get(item.src);
    const src=local?URL.createObjectURL(local):item.src;
    audio.hidden=!src;
    if(src)audio.src=src;
    else audio.removeAttribute('src');
  };
  file.oninput=()=>{
    const chosen=file.files[0];
    if(chosen && !title.value.trim())title.value=chosen.name.replace(/\.[^.]+$/,'').slice(0,90);
    row.refreshAudio();
  };
  row.refreshAudio();
  rowActions(row);
  return row;
}

async function readMusic(tree,preview){
  const tracks=[];
  const pending=[];
  const rows=[...field('music').children];
  for(const [i,row] of rows.entries()){
    const title=row.querySelector('input').value.trim();
    const section=row.querySelector('.station').value.trim();
    const file=row.querySelector('[type=file]').files[0];
    let src=row.original.src;
    const ext=file?.name.split('.').pop().toLowerCase();
    const issue=!title || !section?'Заполните название и раздел.':
      !file && !src?'Добавьте аудиофайл.':
      file && !['mp3','ogg','m4a','wav'].includes(ext)?'Нужен MP3, WAV, M4A или OGG.':
      file && (!file.size || file.size>20*1024*1024)?'Выберите непустой файл до 20 МБ.':'';
    if(issue){
      if(preview)continue;
      refreshList('music',i);
      throw Error('Трек №'+(i+1)+'. '+issue);
    }
    if(file){
      src=preview?previewURL(file):'music/'+newPortalId()+'.'+ext;
      if(!preview)pending.push({file,src});
    }
    const copyright=row.querySelector('.copyright').value.trim().replace(/^(?:©\s*)+/,'');
    tracks.push({title,section,src,...(copyright?{copyright}:{})});
  }
  for(const {file,src} of pending){
    tree.push(await upload(file,src));
    uploadedMusic.set(src,file);
  }
  return tracks;
}
