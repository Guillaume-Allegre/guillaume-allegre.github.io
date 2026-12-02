/* Optional browser-only video export for the static website edition. */
window.BabaReportVideo=(()=>{
  function format(){
    if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)return null;
    for(const mime of ['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp8','video/webm']){
      if(MediaRecorder.isTypeSupported(mime))return {mime,extension:mime.startsWith('video/mp4')?'mp4':'webm'};
    }
    return null;
  }
  async function record(frames,playback,images,draw,options={}){
    const selected=format();if(!selected)throw new Error('This browser does not support canvas video recording. Replay JSON is available for offline video rendering.');
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=600;
    draw(canvas,frames[0],playback,images);
    const stream=canvas.captureStream(24),recorder=new MediaRecorder(stream,{mimeType:selected.mime,videoBitsPerSecond:3000000}),chunks=[];
    let recordingError=null;
    const stopped=new Promise(resolve=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=e=>{recordingError=e.error||new Error('Video recording failed.');resolve();};recorder.onstop=resolve;});
    const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
      recorder.start(250);
      await sleep(250);
      let videoFrame=0;
      for(let n=0;n<frames.length;n++){
        if(options.signal?.aborted)throw new DOMException('Video export cancelled.','AbortError');
        if(recordingError)throw recordingError;
        options.onProgress?.(n,frames.length-1);
        for(let tick=0;tick<4;tick++,videoFrame++){
          if(options.signal?.aborted)throw new DOMException('Video export cancelled.','AbortError');
          draw(canvas,frames[n],playback,images,Math.floor(videoFrame*7/24)%3);
          await sleep(1000/24);
        }
      }
      await sleep(750);recorder.stop();await stopped;
      if(recordingError)throw recordingError;
      const blob=new Blob(chunks,{type:selected.mime});if(!blob.size)throw new Error('The browser produced an empty recording.');
      return {blob,extension:selected.extension};
    }finally{
      if(recorder.state!=='inactive')recorder.stop();
      for(const track of stream.getTracks())track.stop();
    }
  }
  return {format,record};
})();
