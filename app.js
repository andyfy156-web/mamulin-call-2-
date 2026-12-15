if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

function showToast(text) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function playNotifySound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
  } catch (e) {}
}

let wakeLock = null;
async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator) {
      wakeLock = await navigator.wakeLock.request("screen");
    }
  } catch (e) {}
}

let deferredPrompt = null;
const installBtn = document.getElementById("installBtn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (installBtn) installBtn.classList.remove("hidden");
});

if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.classList.add("hidden");
  });
}

const brandAvatar = document.getElementById("brandAvatar");
const avatarRing = document.getElementById("avatarRing");
const aboutBtn = document.getElementById("aboutBtn");
const devicesBtn = document.getElementById("devicesBtn");
let avatarClicks = 0;
let clickTimer = null;

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("hidden");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("hidden");
  if (id === "connectModal") stopQrScanner();
}

document.querySelectorAll(".close-modal").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

if (aboutBtn) aboutBtn.addEventListener("click", () => openModal("aboutModal"));
if (devicesBtn) {
  devicesBtn.addEventListener("click", async () => {
    await populateDevices();
    openModal("devicesModal");
  });
}

if (brandAvatar) {
  brandAvatar.addEventListener("click", () => {
    avatarClicks++;
    clearTimeout(clickTimer);
    if (avatarClicks >= 5) {
      avatarClicks = 0;
      playNotifySound();
      openModal("aboutModal");
    } else {
      clickTimer = setTimeout(() => {
        avatarClicks = 0;
      }, 1200);
    }
  });
}

const connectModalBtn = document.getElementById("connectModalBtn");
const createOfferBtn = document.getElementById("createOfferBtn");
const copySignalBtn = document.getElementById("copySignalBtn");
const copyLinkBtn = document.getElementById("copyLinkBtn");
const localSignalText = document.getElementById("localSignalText");
const remoteSignalText = document.getElementById("remoteSignalText");
const applySignalBtn = document.getElementById("applySignalBtn");
const qrCanvas = document.getElementById("qrCanvas");
const useStunToggle = document.getElementById("useStunToggle");

const remoteVideo = document.getElementById("remoteVideo");
const localVideo = document.getElementById("localVideo");
const mainVideoCard = document.getElementById("mainVideoCard");
const pipCard = document.getElementById("pipCard");
const laserPointer = document.getElementById("laserPointer");
const reactionLayer = document.getElementById("reactionLayer");
const remoteVolumeSlider = document.getElementById("remoteVolumeSlider");
const screenshotBtn = document.getElementById("screenshotBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const pipToggleBtn = document.getElementById("pipToggleBtn");
const emptyStageHint = document.getElementById("emptyStageHint");
const connStatus = document.getElementById("connStatus");
const dcStatus = document.getElementById("dcStatus");

const statsBar = document.getElementById("statsBar");
const statCodec = document.getElementById("statCodec");
const statRes = document.getElementById("statRes");
const statFps = document.getElementById("statFps");
const statBitrate = document.getElementById("statBitrate");
const statPing = document.getElementById("statPing");

const toggleMicBtn = document.getElementById("toggleMicBtn");
const toggleCamBtn = document.getElementById("toggleCamBtn");
const shareScreenBtn = document.getElementById("shareScreenBtn");
const mirrorBtn = document.getElementById("mirrorBtn");
const hangupBtn = document.getElementById("hangupBtn");

const micSelect = document.getElementById("micSelect");
const camSelect = document.getElementById("camSelect");
const bitrateSelect = document.getElementById("bitrateSelect");
const micMeterFill = document.getElementById("micMeterFill");

const chatPanel = document.getElementById("chatPanel");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const attachFileBtn = document.getElementById("attachFileBtn");
const fileInput = document.getElementById("fileInput");

let pc = null;
let dataChannel = null;
let localStream = new MediaStream();
let micEnabled = true;
let camEnabled = false;
let screenSharing = false;
let videoSender = null;
let statsInterval = null;
let lastBytesSent = 0;
let lastStatsTime = 0;
let audioMeterAnim = null;
let remoteGainNode = null;

if (connectModalBtn) {
  connectModalBtn.addEventListener("click", () => openModal("connectModal"));
}

let isDraggingPip = false;
let pipOffsetX = 0;
let pipOffsetY = 0;

if (pipCard) {
  pipCard.addEventListener("pointerdown", (e) => {
    isDraggingPip = true;
    const rect = pipCard.getBoundingClientRect();
    pipOffsetX = e.clientX - rect.left;
    pipOffsetY = e.clientY - rect.top;
    pipCard.setPointerCapture(e.pointerId);
  });

  pipCard.addEventListener("pointermove", (e) => {
    if (!isDraggingPip) return;
    const parentRect = document.getElementById("videoGrid").getBoundingClientRect();
    let newLeft = e.clientX - parentRect.left - pipOffsetX;
    let newTop = e.clientY - parentRect.top - pipOffsetY;
    newLeft = Math.max(8, Math.min(parentRect.width - pipCard.offsetWidth - 8, newLeft));
    newTop = Math.max(8, Math.min(parentRect.height - pipCard.offsetHeight - 8, newTop));
    pipCard.style.left = newLeft + "px";
    pipCard.style.top = newTop + "px";
    pipCard.style.right = "auto";
    pipCard.style.bottom = "auto";
  });

  pipCard.addEventListener("pointerup", () => {
    isDraggingPip = false;
  });
}

function attachRemoteAudioBooster(stream) {
  try {
    if (!stream || stream.getAudioTracks().length === 0) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    remoteGainNode = ctx.createGain();
    remoteGainNode.gain.value = parseFloat(remoteVolumeSlider.value);
    src.connect(remoteGainNode);
    remoteGainNode.connect(ctx.destination);
    remoteVideo.muted = true;
  } catch (e) {}
}

if (remoteVolumeSlider) {
  remoteVolumeSlider.addEventListener("input", () => {
    if (remoteGainNode) {
      remoteGainNode.gain.value = parseFloat(remoteVolumeSlider.value);
    } else {
      remoteVideo.volume = Math.min(1, parseFloat(remoteVolumeSlider.value));
    }
  });
}

if (screenshotBtn) {
  screenshotBtn.addEventListener("click", () => {
    if (!remoteVideo.videoWidth) return showToast("Нет активного видео для скриншота");
    const canvas = document.createElement("canvas");
    canvas.width = remoteVideo.videoWidth;
    canvas.height = remoteVideo.videoHeight;
    canvas.getContext("2d").drawImage(remoteVideo, 0, 0);
    const link = document.createElement("a");
    link.download = "mamulin-screen-" + Date.now() + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Скриншот " + canvas.width + "x" + canvas.height + " сохранён!");
  });
}

async function populateDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    micSelect.innerHTML = "";
    camSelect.innerHTML = "";
    devices.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d.deviceId;
      if (d.kind === "audioinput") {
        opt.textContent = d.label || "Микрофон " + (micSelect.length + 1);
        micSelect.appendChild(opt);
      } else if (d.kind === "videoinput") {
        opt.textContent = d.label || "Камера " + (camSelect.length + 1);
        camSelect.appendChild(opt);
      }
    });
  } catch (e) {}
}

function startMicVisualizer(stream) {
  if (audioMeterAnim) cancelAnimationFrame(audioMeterAnim);
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioCtx();
    const src = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const loop = () => {
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / data.length;
      const pct = Math.min(100, Math.round((avg / 90) * 100));
      if (micMeterFill) micMeterFill.style.width = micEnabled ? pct + "%" : "0%";
      if (avatarRing) avatarRing.classList.toggle("speaking", micEnabled && pct > 18);
Используйте код с осторожностью.
audioMeterAnim = requestAnimationFrame(loop);
};
loop();
} catch (e) {}
}
if (fullscreenBtn) {
fullscreenBtn.addEventListener("click", () => {
if (!document.fullscreenElement) {
mainVideoCard.requestFullscreen().catch(() => {});
} else {
document.exitFullscreen().catch(() => {});
}
});
}
if (pipToggleBtn) {
pipToggleBtn.addEventListener("click", async () => {
try {
if (document.pictureInPictureElement) {
await document.exitPictureInPicture();
} else if (remoteVideo.srcObject) {
await remoteVideo.requestPictureInPicture();
}
} catch (e) {
showToast("PiP недоступен для этого потока");
}
});
}
if (mirrorBtn) {
mirrorBtn.addEventListener("click", () => {
localVideo.classList.toggle("mirrored");
showToast("Отражение камеры переключено");
});
}
let laserHideTimeout = null;
if (mainVideoCard) {
mainVideoCard.addEventListener("click", (e) => {
if (!dataChannel || dataChannel.readyState !== "open" || !remoteVideo.srcObject) return;
const rect = mainVideoCard.getBoundingClientRect();
const x = ((e.clientX - rect.left) / rect.width).toFixed(4);
const y = ((e.clientY - rect.top) / rect.height).toFixed(4);
dataChannel.send(JSON.stringify({ type: "laser", x: x, y: y }));
});
}
function showRemoteLaser(xNorm, yNorm) {
laserPointer.style.left = (xNorm * 100) + "%";
laserPointer.style.top = (yNorm * 100) + "%";
laserPointer.classList.remove("hidden");
clearTimeout(laserHideTimeout);
laserHideTimeout = setTimeout(() => laserPointer.classList.add("hidden"), 2200);
}
function spawnFloatingReaction(emoji) {
const el = document.createElement("div");
el.className = "floating-emoji";
el.textContent = emoji;
el.style.left = (15 + Math.random() * 70) + "%";
reactionLayer.appendChild(el);
setTimeout(() => el.remove(), 2200);
}
document.querySelectorAll(".react-btn").forEach((btn) => {
btn.addEventListener("click", () => {
const emoji = btn.dataset.emoji;
spawnFloatingReaction(emoji);
if (dataChannel && dataChannel.readyState === "open") {
dataChannel.send(JSON.stringify({ type: "reaction", emoji: emoji }));
}
});
});
function encodeSignal(desc) {
const raw = JSON.stringify({ t: desc.type === "offer" ? "o" : "a", s: desc.sdp });
if (window.pako) {
const compressed = pako.deflate(raw, { level: 9 });
let binary = "";
for (let i = 0; i < compressed.length; i++) {
binary += String.fromCharCode(compressed[i]);
}
return "MC4_" + btoa(binary).split("+").join("-").split("/").join("_").replace(/=+$/, "");
}
return btoa(unescape(encodeURIComponent(raw)));
}
function decodeSignal(str) {
const clean = str.trim();
if (clean.startsWith("MC4_") && window.pako) {
let b64 = clean.slice(4).split("-").join("+").split("_").join("/");
while (b64.length % 4) b64 += "=";
const binary = atob(b64);
const bytes = new Uint8Array(binary.length);
for (let i = 0; i < binary.length; i++) {
bytes[i] = binary.charCodeAt(i);
}
const inflated = pako.inflate(bytes, { to: "string" });
const parsed = JSON.parse(inflated);
return {
type: parsed.t === "o" ? "offer" : "answer",
sdp: parsed.s
};
}
const json = decodeURIComponent(escape(atob(clean)));
return JSON.parse(json);
}
function renderLocalSignal(desc) {
const code = encodeSignal(desc);
localSignalText.value = code;
copySignalBtn.disabled = false;
copyLinkBtn.disabled = false;
if (window.QRCode) {
QRCode.toCanvas(qrCanvas, code, {
width: 170,
margin: 1,
errorCorrectionLevel: "L",
color: { dark: "#0e1621", light: "#ffffff" }
});
}
}
async function ensureLocalMedia(withVideo) {
try {
if (localStream.getAudioTracks().length === 0) {
const audioConstraints = {
echoCancellation: true,
noiseSuppression: true,
autoGainControl: false
};
if (micSelect && micSelect.value) audioConstraints.deviceId = { exact: micSelect.value };
const audioStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
audioStream.getAudioTracks().forEach((track) => localStream.addTrack(track));
startMicVisualizer(audioStream);
}
if (withVideo && localStream.getVideoTracks().length === 0) {
const videoConstraints = {
width: { ideal: 1920 },
height: { ideal: 1080 },
frameRate: { ideal: 60 }
};
if (camSelect && camSelect.value) videoConstraints.deviceId = { exact: camSelect.value };
const camStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints });
const tracks = camStream.getVideoTracks();
if (tracks.length > 0) {
tracks.at(0).contentHint = "motion";
localStream.addTrack(tracks.at(0));
}
}
localVideo.srcObject = localStream;
} catch (err) {
appendChatMsg("Ошибка доступа к микрофону/камере: " + err.message, "system");
}
}
function preferModernCodecs(transceiver) {
if (!transceiver || !RTCRtpSender.getCapabilities) return;
try {
const codecs = RTCRtpSender.getCapabilities("video").codecs;
const preferred = codecs.filter(
(c) => c.mimeType.toLowerCase().includes("av1") || c.mimeType.toLowerCase().includes("vp9")
);
const others = codecs.filter(
(c) => !c.mimeType.toLowerCase().includes("av1") && !c.mimeType.toLowerCase().includes("vp9")
);
if (preferred.length > 0 && transceiver.setCodecPreferences) {
transceiver.setCodecPreferences([...preferred, ...others]);
}
} catch (e) {}
}
async function boostVideoQuality(sender) {
if (!sender || !sender.getParameters) return;
try {
const params = sender.getParameters();
if (!params.encodings || params.encodings.length === 0) {
params.encodings = [{}];
}
const enc = params.encodings.at(0);
enc.maxBitrate = parseInt(bitrateSelect.value, 10) || 16000000;
enc.maxFramerate = 60;
params.degradationPreference = "maintain-resolution";
await sender.setParameters(params);
} catch (e) {}
}
if (bitrateSelect) {
bitrateSelect.addEventListener("change", () => {
if (videoSender) {
boostVideoQuality(videoSender);
showToast("Битрейт обновлён: " + Math.round(bitrateSelect.value / 1e6) + " Мбит/с");
}
});
}
let incomingFileMeta = null;
let incomingFileBuffers = new Array();
let incomingBytes = 0;
function setupDataChannel(channel) {
dataChannel = channel;
dataChannel.binaryType = "arraybuffer";
dataChannel.bufferedAmountLowThreshold = 65536;
dataChannel.onopen = () => {
dcStatus.textContent = "Канал открыт";
dcStatus.classList.add("open");
chatInput.disabled = false;
chatSendBtn.disabled = false;
attachFileBtn.disabled = false;
appendChatMsg("P2P-чат, лазерная указка и передача файлов активны!", "system");
playNotifySound();
};
dataChannel.onclose = () => {
dcStatus.textContent = "Канал закрыт";
dcStatus.classList.remove("open");
chatInput.disabled = true;
chatSendBtn.disabled = true;
attachFileBtn.disabled = true;
};
dataChannel.onmessage = (e) => {
if (typeof e.data === "string") {
try {
const packet = JSON.parse(e.data);
if (packet.type === "laser") {
showRemoteLaser(parseFloat(packet.x), parseFloat(packet.y));
return;
}
if (packet.type === "reaction") {
spawnFloatingReaction(packet.emoji);
return;
}
if (packet.type === "file-meta") {
incomingFileMeta = packet;
incomingFileBuffers = new Array();
incomingBytes = 0;
appendChatMsg("Приём файла: " + packet.name + " (" + (packet.size / 1024).toFixed(1) + " КБ)...", "system");
return;
}
} catch (err) {}
appendChatMsg(e.data, "peer");
playNotifySound();
} else if (e.data instanceof ArrayBuffer && incomingFileMeta) {
incomingFileBuffers.push(e.data);
incomingBytes += e.data.byteLength;
if (incomingBytes >= incomingFileMeta.size) {
const blob = new Blob(incomingFileBuffers, { type: incomingFileMeta.mime });
const url = URL.createObjectURL(blob);
appendFileMsg(incomingFileMeta.name, incomingFileMeta.mime, url, "peer");
incomingFileMeta = null;
incomingFileBuffers = new Array();
playNotifySound();
}
}
};
}
function startTelemetry() {
stopTelemetry();
statsBar.classList.remove("hidden");
lastBytesSent = 0;
lastStatsTime = performance.now();
statsInterval = setInterval(async () => {
if (!pc) return;
try {
const stats = await pc.getStats();
stats.forEach((report) => {
if (report.type === "codec" && report.mimeType && report.mimeType.startsWith("video/")) {
statCodec.textContent = report.mimeType.split("/").at(1).toUpperCase();
}
if (report.type === "outbound-rtp" && report.kind === "video") {
const now = performance.now();
const dt = (now - lastStatsTime) / 1000;
if (dt > 0 && lastBytesSent > 0) {
const mbps = (((report.bytesSent - lastBytesSent) * 8) / dt / 1e6).toFixed(1);
statBitrate.textContent = mbps + " Мбит/с";
}
lastBytesSent = report.bytesSent;
lastStatsTime = now;
if (report.frameWidth && report.frameHeight) {
statRes.textContent = report.frameWidth + "x" + report.frameHeight;
}
if (report.framesPerSecond) {
statFps.textContent = Math.round(report.framesPerSecond) + " FPS";
}
}
if (report.type === "candidate-pair" && report.state === "succeeded" && report.currentRoundTripTime) {
statPing.textContent = Math.round(report.currentRoundTripTime * 1000) + " мс";
}
});
} catch (e) {}
}, 1500);
}
function stopTelemetry() {
if (statsInterval) clearInterval(statsInterval);
statsInterval = null;
if (statsBar) statsBar.classList.add("hidden");
}
function createPeerConnection() {
if (pc) pc.close();
const iceServers = new Array();
if (useStunToggle && useStunToggle.checked) {
iceServers.push({ urls: "stun:google.com" });
}
pc = new RTCPeerConnection({ iceServers: iceServers });
localStream.getTracks().forEach((track) => {
const sender = pc.addTrack(track, localStream);
if (track.kind === "video") videoSender = sender;
});
pc.getTransceivers().forEach((tr) => {
if (tr.receiver && tr.receiver.track && tr.receiver.track.kind === "video") {
preferModernCodecs(tr);
}
});
pc.ontrack = (event) => {
const stream = event.streams.at(0);
remoteVideo.srcObject = stream;
emptyStageHint.classList.add("hidden");
attachRemoteAudioBooster(stream);
};
pc.ondatachannel = (event) => {
setupDataChannel(event.channel);
};
pc.onconnectionstatechange = () => {
const state = pc.connectionState;
if (state === "connected") {
connStatus.textContent = "Онлайн • P2P Активно";
connStatus.classList.remove("offline");
connStatus.classList.add("online");
closeModal("connectModal");
showToast("P2P соединение установлено!");
requestWakeLock();
if (videoSender) boostVideoQuality(videoSender);
startTelemetry();
} else if (state === "disconnected" || state === "failed" || state === "closed") {
connStatus.textContent = "Офлайн • Связь завершена";
connStatus.classList.remove("online");
connStatus.classList.add("offline");
stopTelemetry();
}
};
}
function waitForIceGathering(peer) {
return new Promise((resolve) => {
if (peer.iceGatheringState === "complete") {
resolve();
} else {
const check = () => {
if (peer.iceGatheringState === "complete") {
peer.removeEventListener("icegatheringstatechange", check);
resolve();
}
};
peer.addEventListener("icegatheringstatechange", check);
setTimeout(resolve, 2500);
}
});
}
if (createOfferBtn) {
createOfferBtn.addEventListener("click", async () => {
createOfferBtn.disabled = true;
createOfferBtn.textContent = "Генерация...";
await ensureLocalMedia(false);
createPeerConnection();
const channel = pc.createDataChannel("mamulin-chat", { ordered: true });
setupDataChannel(channel);
const offer = await pc.createOffer({
offerToReceiveAudio: true,
offerToReceiveVideo: true
});
await pc.setLocalDescription(offer);
await waitForIceGathering(pc);
renderLocalSignal(pc.localDescription);
createOfferBtn.disabled = false;
createOfferBtn.textContent = "✨ Создать приглашение";
showToast("Приглашение готово! Покажите QR или отправьте ссылку.");
});
}
if (copySignalBtn) {
copySignalBtn.addEventListener("click", async () => {
if (!localSignalText.value) return;
await navigator.clipboard.writeText(localSignalText.value);
showToast("Код скопирован в буфер обмена");
});
}
if (copyLinkBtn) {
copyLinkBtn.addEventListener("click", async () => {
if (!localSignalText.value) return;
const shareUrl = window.location.origin + window.location.pathname + "#signal=" + encodeURIComponent(localSignalText.value);
await navigator.clipboard.writeText(shareUrl);
showToast("Ссылка-приглашение скопирована!");
});
}
window.addEventListener("load", () => {
const hash = window.location.hash;
if (hash && hash.startsWith("#signal=")) {
const code = decodeURIComponent(hash.slice(8));
history.replaceState(null, "", window.location.pathname);
openModal("connectModal");
remoteSignalText.value = code;
applySignalBtn.click();
}
});
if (applySignalBtn) {
applySignalBtn.addEventListener("click", async () => {
const raw = remoteSignalText.value;
if (!raw) return;
try {
const signal = decodeSignal(raw);
if (signal.type === "offer") {
await ensureLocalMedia(false);
createPeerConnection();
await pc.setRemoteDescription(new RTCSessionDescription(signal));
const answer = await pc.createAnswer();
await pc.setLocalDescription(answer);
await waitForIceGathering(pc);
renderLocalSignal(pc.localDescription);
showToast("Ответ (Answer) создан! Отправьте его инициатору.");
} else if (signal.type === "answer") {
if (!pc) return showToast("Сначала нажмите «Создать приглашение»!");
await pc.setRemoteDescription(new RTCSessionDescription(signal));
}
} catch (err) {
showToast("Неверный формат кода!");
}
});
}
const startScanBtn = document.getElementById("startScanBtn");
const stopScanBtn = document.getElementById("stopScanBtn");
const scanImageBtn = document.getElementById("scanImageBtn");
const qrImageInput = document.getElementById("qrImageInput");
const scannerContainer = document.getElementById("scannerContainer");
const scannerVideo = document.getElementById("scannerVideo");
const scannerCanvas = document.getElementById("scannerCanvas");
let scanStream = null;
let scanAnimId = null;
function stopQrScanner() {
if (scanAnimId) cancelAnimationFrame(scanAnimId);
if (scanStream) {
scanStream.getTracks().forEach((t) => t.stop());
scanStream = null;
}
if (scannerContainer) scannerContainer.classList.add("hidden");
if (stopScanBtn) stopScanBtn.classList.add("hidden");
if (startScanBtn) startScanBtn.classList.remove("hidden");
}
if (startScanBtn) {
startScanBtn.addEventListener("click", async () => {
try {
scanStream = await navigator.mediaDevices.getUserMedia({
video: { facingMode: "environment" }
});
scannerVideo.srcObject = scanStream;
await scannerVideo.play();
scannerContainer.classList.remove("hidden");
startScanBtn.classList.add("hidden");
stopScanBtn.classList.remove("hidden");
const ctx = scannerCanvas.getContext("2d");
const tick = () => {
if (scannerVideo.readyState === scannerVideo.HAVE_ENOUGH_DATA) {
scannerCanvas.width = scannerVideo.videoWidth;
scannerCanvas.height = scannerVideo.videoHeight;
ctx.drawImage(scannerVideo, 0, 0, scannerCanvas.width, scannerCanvas.height);
const imgData = ctx.getImageData(0, 0, scannerCanvas.width, scannerCanvas.height);
const code = window.jsQR && jsQR(imgData.data, imgData.width, imgData.height);
if (code && code.data) {
remoteSignalText.value = code.data;
stopQrScanner();
applySignalBtn.click();
return;
}
}
scanAnimId = requestAnimationFrame(tick);
};
scanAnimId = requestAnimationFrame(tick);
} catch (err) {
showToast("Камера недоступна: " + err.message);
}
});
}
if (stopScanBtn) stopScanBtn.addEventListener("click", stopQrScanner);
if (scanImageBtn && qrImageInput) {
scanImageBtn.addEventListener("click", () => qrImageInput.click());
qrImageInput.addEventListener("change", () => {
const file = qrImageInput.files.item(0);
if (!file) return;
const img = new Image();
img.onload = () => {
scannerCanvas.width = img.width;
scannerCanvas.height = img.height;
const ctx = scannerCanvas.getContext("2d");
ctx.drawImage(img, 0, 0);
const imgData = ctx.getImageData(0, 0, img.width, img.height);
const code = window.jsQR && jsQR(imgData.data, imgData.width, imgData.height);
if (code && code.data) {
remoteSignalText.value = code.data;
showToast("QR распознан со скриншота!");
applySignalBtn.click();
} else {
showToast("QR-код на картинке не найден");
}
qrImageInput.value = "";
};
img.src = URL.createObjectURL(file);
});
}
if (toggleMicBtn) {
toggleMicBtn.addEventListener("click", async () => {
await ensureLocalMedia(false);
micEnabled = !micEnabled;
localStream.getAudioTracks().forEach((t) => { t.enabled = micEnabled; });
toggleMicBtn.classList.toggle("active", micEnabled);
toggleMicBtn.textContent = micEnabled ? "🎤 Микрофон" : "🔇 Микр. выкл";
});
}
if (toggleCamBtn) {
toggleCamBtn.addEventListener("click", async () => {
if (!camEnabled) {
try {
const videoConstraints = {
width: { ideal: 1920 },
height: { ideal: 1080 },
frameRate: { ideal: 60 }
};
if (camSelect && camSelect.value) videoConstraints.deviceId = { exact: camSelect.value };
const camStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints });
const tracks = camStream.getVideoTracks();
if (tracks.length === 0) return;
const newTrack = tracks.at(0);
newTrack.contentHint = "motion";
replaceVideoTrack(newTrack);
camEnabled = true;
screenSharing = false;
toggleCamBtn.classList.add("active");
shareScreenBtn.classList.remove("active");
} catch (err) {
showToast("Камера недоступна: " + err.message);
}
} else {
localStream.getVideoTracks().forEach((t) => t.stop());
camEnabled = false;
toggleCamBtn.classList.remove("active");
}
});
}
if (shareScreenBtn) {
shareScreenBtn.addEventListener("click", async () => {
try {
const displayStream = await navigator.mediaDevices.getDisplayMedia({
video: {
width: { ideal: 2560, max: 2560 },
height: { ideal: 1440, max: 1440 },
frameRate: { ideal: 60, max: 60 }
},
audio: true
});
const tracks = displayStream.getVideoTracks();
if (tracks.length === 0) return;
const screenTrack = tracks.at(0);
if ("contentHint" in screenTrack) {
screenTrack.contentHint = "detail";
}
screenTrack.onended = () => {
screenSharing = false;
shareScreenBtn.classList.remove("active");
};
replaceVideoTrack(screenTrack);
screenSharing = true;
camEnabled = false;
localVideo.classList.remove("mirrored");
shareScreenBtn.classList.add("active");
toggleCamBtn.classList.remove("active");
showToast("Демонстрация экрана 1440p/60 запущена!");
} catch (err) {
showToast("Демонстрация экрана отменена");
}
});
}
function replaceVideoTrack(newTrack) {
localStream.getVideoTracks().forEach((t) => {
localStream.removeTrack(t);
t.stop();
});
localStream.addTrack(newTrack);
localVideo.srcObject = localStream;
if (pc) {
if (videoSender) {
videoSender.replaceTrack(newTrack);
boostVideoQuality(videoSender);
} else {
videoSender = pc.addTrack(newTrack, localStream);
boostVideoQuality(videoSender);
}
}
}
if (hangupBtn) {
hangupBtn.addEventListener("click", () => {
if (pc) {
pc.close();
pc = null;
}
stopTelemetry();
if (wakeLock) {
wakeLock.release().catch(() => {});
wakeLock = null;
}
localStream.getTracks().forEach((t) => t.stop());
localStream = new MediaStream();
localVideo.srcObject = null;
remoteVideo.srcObject = null;
emptyStageHint.classList.remove("hidden");
connStatus.textContent = "Офлайн • Готов к P2P";
connStatus.classList.remove("online");
connStatus.classList.add("offline");
dcStatus.textContent = "Канал закрыт";
dcStatus.classList.remove("open");
chatInput.disabled = true;
chatSendBtn.disabled = true;
attachFileBtn.disabled = true;
showToast("Соединение сброшено");
});
}
document.addEventListener("keydown", (e) => {
if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
const key = e.key.toLowerCase();
if (key === "m" || key === "ь") toggleMicBtn.click();
if (key === "v" || key === "м") toggleCamBtn.click();
if (key === "s" || key === "ы") shareScreenBtn.click();
});
function appendChatMsg(text, type) {
const div = document.createElement("div");
div.className = "msg " + type;
const urlRegex = /(https?://[^\s]+)/g;
const parts = text.split(urlRegex);
parts.forEach((part) => {
if (part.match(urlRegex)) {
const a = document.createElement("a");
a.href = part;
a.target = "_blank";
a.rel = "noopener noreferrer";
a.textContent = part;
div.appendChild(a);
} else {
div.appendChild(document.createTextNode(part));
}
});
chatMessages.appendChild(div);
chatMessages.scrollTop = chatMessages.scrollHeight;
}
function appendFileMsg(fileName, mime, url, type) {
const div = document.createElement("div");
div.className = "msg " + type;
const title = document.createElement("div");
title.textContent = "Файл: " + fileName;
div.appendChild(title);
if (mime && mime.startsWith("image/")) {
const img = document.createElement("img");
img.src = url;
img.alt = fileName;
img.className = "chat-img-preview";
div.appendChild(img);
}
const link = document.createElement("a");
link.href = url;
link.download = fileName;
link.className = "file-link";
link.textContent = "Скачать файл";
div.appendChild(link);
chatMessages.appendChild(div);
chatMessages.scrollTop = chatMessages.scrollHeight;
}
if (chatForm) {
chatForm.addEventListener("submit", (e) => {
e.preventDefault();
const text = chatInput.value.trim();
if (!text || !dataChannel || dataChannel.readyState !== "open") return;
dataChannel.send(text);
appendChatMsg(text, "me");
chatInput.value = "";
});
}
async function sendFileP2P(file) {
if (!file || !dataChannel || dataChannel.readyState !== "open") {
showToast("Сначала установите P2P-соединение!");
return;
}
dataChannel.send(
JSON.stringify({
type: "file-meta",
name: file.name,
size: file.size,
mime: file.type || "application/octet-stream"
})
);
const chunkSize = 16384;
const buffer = await file.arrayBuffer();
let offset = 0;
const sendNextChunk = () => {
while (offset < buffer.byteLength) {
if (dataChannel.bufferedAmount > 262144) {
setTimeout(sendNextChunk, 20);
return;
}
dataChannel.send(buffer.slice(offset, offset + chunkSize));
offset += chunkSize;
}
const localUrl = URL.createObjectURL(file);
appendFileMsg(file.name, file.type, localUrl, "me");
};
sendNextChunk();
}
if (attachFileBtn && fileInput) {
attachFileBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
if (fileInput.files.length > 0) {
sendFileP2P(fileInput.files.item(0));
fileInput.value = "";
}
});
}
if (chatPanel) {
chatPanel.addEventListener("dragover", (e) => {
e.preventDefault();
chatPanel.classList.add("drag-over");
});
chatPanel.addEventListener("dragleave", () => {
chatPanel.classList.remove("drag-over");
});
chatPanel.addEventListener("drop", (e) => {
e.preventDefault();
chatPanel.classList.remove("drag-over");
if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
sendFileP2P(e.dataTransfer.files.item(0));
}
});
}
