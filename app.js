const videoInput = document.getElementById('videoInput');
const srcVideo = document.getElementById('srcVideo');
const bgAudio = document.getElementById('bgAudio');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const canvasBox = document.getElementById('canvasBox');
const trimBox = document.getElementById('trimBox');
const trimSlider = document.getElementById('trimSlider');
const trimLabel = document.getElementById('trimLabel');
const cropHeader = document.getElementById('cropHeader');
const cropSlider = document.getElementById('cropSlider');
const cropLabel = document.getElementById('cropLabel');
const textInput = document.getElementById('textInput');
const charCount = document.getElementById('charCount');
const playBtn = document.getElementById('playBtn');
const exportBtn = document.getElementById('exportBtn');
const errorMsg = document.getElementById('errorMsg');
const statusMsg = document.getElementById('statusMsg');

const CLIP_LEN = 4.0;
const TARGET_RATIO = 16 / 9;
let trimStart = 0;
let trimEnd = 4.0;
let cropPercent = 50;
let blobUrl = null;
let isRecording = false;
let audioBuffer = null;

const logoImg = new Image();
logoImg.src = 'proportions.webp';
document.fonts.load('500 24px "Inter"');

fetch('c1r_ad_music.mp3')
  .then(r => r.arrayBuffer())
  .then(buf => {
    const tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
    return tmpCtx.decodeAudioData(buf);
  })
  .then(decoded => { audioBuffer = decoded; })
  .catch(() => {});

function drawFrame() {
  if (!srcVideo.videoWidth) return;
  const elapsed = Math.max(0, srcVideo.currentTime - trimStart);
  const remaining = Math.max(0, trimEnd - srcVideo.currentTime);

  let videoAlpha = 1;
  if (elapsed < 0.2) videoAlpha = Math.max(0, elapsed / 0.2);
  else if (remaining < 0.5) videoAlpha = Math.max(0, remaining / 0.5);

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const vw = srcVideo.videoWidth;
  const vh = srcVideo.videoHeight;
  const srcRatio = vw / vh;
  let sx = 0, sy = 0, sw = vw, sh = vh;

  if (srcRatio > TARGET_RATIO) {
    sw = vh * TARGET_RATIO;
    sx = (vw - sw) * (cropPercent / 100);
  } else if (srcRatio < TARGET_RATIO) {
    sh = vw / TARGET_RATIO;
    sy = (vh - sh) * (cropPercent / 100);
  }

  ctx.save();
  ctx.globalAlpha = videoAlpha;
  ctx.drawImage(srcVideo, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  if (logoImg.complete && logoImg.naturalWidth > 0) {
    try {
      ctx.drawImage(logoImg, 0, 0, canvas.width, canvas.height);
    } catch (e) {}
  }

  const txt = textInput.value.slice(0, 50);
  if (txt) {
    const p = Math.min(1, elapsed / 1.5);
    const ease = 1 - Math.pow(1 - p, 3);
    const fontSize = Math.max(15, Math.round(canvas.height * 0.038));
    ctx.font = `500 ${fontSize}px 'Inter', sans-serif`;
    ctx.textBaseline = 'middle';

    const targetX = canvas.width * 0.18;
    const y = canvas.height * 0.875;
    const w = ctx.measureText(txt).width;
    const axisX = targetX + w;
    const offset = (1 - ease) * w;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, axisX, canvas.height);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.fillText(txt, targetX + offset, y);
    ctx.restore();

    if (p < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(axisX, 0, canvas.width - axisX, canvas.height);
      ctx.clip();
      ctx.translate(axisX + w - offset, y);
      ctx.scale(-1, 1);
      ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - p)})`;
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
  }
}

function loop() {
  if (!isRecording && !srcVideo.paused && (srcVideo.currentTime < trimStart || srcVideo.currentTime >= trimEnd)) {
    srcVideo.currentTime = trimStart;
    bgAudio.currentTime = 0;
    bgAudio.play().catch(() => {});
  }
  drawFrame();
  requestAnimationFrame(loop);
}

function togglePlay() {
  if (!srcVideo.src || isRecording) return;
  if (srcVideo.paused) {
    if (srcVideo.currentTime < trimStart || srcVideo.currentTime >= trimEnd) {
      srcVideo.currentTime = trimStart;
    }
    bgAudio.currentTime = Math.max(0, srcVideo.currentTime - trimStart);
    srcVideo.play();
    bgAudio.play().catch(() => {});
    playBtn.textContent = 'Pauza';
  } else {
    srcVideo.pause();
    bgAudio.pause();
    playBtn.textContent = 'Odtwórz';
  }
}

playBtn.onclick = togglePlay;
canvasBox.onclick = togglePlay;

videoInput.onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 1073741824) {
    errorMsg.style.display = 'block';
    return;
  }
  errorMsg.style.display = 'none';
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(f);
  srcVideo.src = blobUrl;
  srcVideo.muted = true;

  srcVideo.onloadedmetadata = () => {
    const vw = srcVideo.videoWidth;
    const vh = srcVideo.videoHeight;
    const srcRatio = vw / vh;

    if (srcRatio >= TARGET_RATIO) {
      canvas.height = vh;
      canvas.width = Math.round(vh * TARGET_RATIO);
    } else {
      canvas.width = vw;
      canvas.height = Math.round(vw / TARGET_RATIO);
    }

    const needCrop = Math.abs(srcRatio - TARGET_RATIO) > 0.02;
    cropHeader.style.display = needCrop ? 'flex' : 'none';
    cropSlider.style.display = needCrop ? 'block' : 'none';
    cropPercent = 50;
    cropSlider.value = 50;
    cropLabel.textContent = '50%';

    const dur = srcVideo.duration;
    trimStart = 0;
    trimEnd = Math.min(dur, CLIP_LEN);
    trimSlider.max = Math.max(0, dur - CLIP_LEN).toFixed(1);
    trimSlider.value = 0;
    trimLabel.textContent = `${trimStart.toFixed(1)}s – ${trimEnd.toFixed(1)}s`;
    trimBox.style.display = 'flex';

    playBtn.disabled = false;
    exportBtn.disabled = false;
    playBtn.textContent = 'Odtwórz';
    srcVideo.pause();
    bgAudio.pause();
    srcVideo.currentTime = 0;
    bgAudio.currentTime = 0;
    requestAnimationFrame(loop);
  };
};

trimSlider.oninput = () => {
  trimStart = parseFloat(trimSlider.value);
  trimEnd = Math.min(srcVideo.duration, trimStart + CLIP_LEN);
  trimLabel.textContent = `${trimStart.toFixed(1)}s – ${trimEnd.toFixed(1)}s`;
  srcVideo.currentTime = trimStart;
  bgAudio.currentTime = 0;
};

cropSlider.oninput = () => {
  cropPercent = parseInt(cropSlider.value, 10);
  cropLabel.textContent = `${cropPercent}%`;
};

textInput.oninput = () => {
  charCount.textContent = textInput.value.slice(0, 50).length;
};

function resetExportUI() {
  isRecording = false;
  exportBtn.disabled = false;
  playBtn.disabled = false;
  statusMsg.style.display = 'none';
  playBtn.textContent = 'Odtwórz';
  srcVideo.currentTime = trimStart;
  bgAudio.currentTime = 0;
}

exportBtn.onclick = async () => {
  if (!srcVideo.src || isRecording) return;
  isRecording = true;
  exportBtn.disabled = true;
  playBtn.disabled = true;
  statusMsg.style.display = 'block';
  statusMsg.textContent = 'Przygotowywanie klatek...';

  try {
    srcVideo.pause();
    bgAudio.pause();
    srcVideo.currentTime = trimStart;

    // Czeka max 300ms na przewinięcie, nigdy nie wisi w nieskończoność
    await new Promise(resolve => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      srcVideo.onseeked = () => { srcVideo.onseeked = null; finish(); };
      setTimeout(finish, 300);
    });

    drawFrame();

    let stream;
    try {
      stream = canvas.captureStream(30);
    } catch (e) {
      alert('Przeglądarka zablokowała nagrywanie płótna (uruchom stronę przez hosting HTTPS lub Live Server, a nie bezpośrednio z pliku file://).');
      resetExportUI();
      return;
    }

    let recAudioCtx = null;
    let bufferSource = null;
    if (audioBuffer) {
      try {
        recAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
        bufferSource = recAudioCtx.createBufferSource();
        bufferSource.buffer = audioBuffer;
        const dest = recAudioCtx.createMediaStreamDestination();
        bufferSource.connect(dest);
        dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch (e) {}
    }

    const mimeTypes = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    const mime = mimeTypes.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const options = mime ? { mimeType: mime, videoBitsPerSecond: 5000000 } : { videoBitsPerSecond: 5000000 };

    const rec = new MediaRecorder(stream, options);
    const chunks = [];

    rec.ondataavailable = e => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    rec.onstop = () => {
      if (bufferSource) try { bufferSource.stop(); } catch (e) {}
      if (recAudioCtx) try { recAudioCtx.close(); } catch (e) {}

      const finalType = rec.mimeType || mime || 'video/webm';
      const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: finalType });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `template_16x9_4s.${ext}`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1000);

      resetExportUI();
    };

    statusMsg.textContent = 'Renderowanie wideo (4s)... Nie zamykaj karty.';
    rec.start(100);
    if (bufferSource) bufferSource.start(0, 0, trimEnd - trimStart);
    await srcVideo.play();

    const checkEnd = () => {
      drawFrame();
      if (srcVideo.currentTime >= trimEnd || srcVideo.ended) {
        srcVideo.pause();
        if (rec.state !== 'inactive') rec.stop();
      } else {
        requestAnimationFrame(checkEnd);
      }
    };
    requestAnimationFrame(checkEnd);

  } catch (err) {
    alert('Wystąpił błąd podczas renderowania: ' + err.message);
    resetExportUI();
  }
};
