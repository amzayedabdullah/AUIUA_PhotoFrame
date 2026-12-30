const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const upload = document.getElementById("upload");
const zoomInput = document.getElementById("zoom");
const download = document.getElementById("download");
const status = document.getElementById("status");

const SIZE = canvas.width;
const CENTER = SIZE / 2;
// The current circular frame artwork has an inner opening radius of about 42%.
const CIRCLE_CROP_RADIUS = 0.42;
const CIRCLE_FRAME_IDS = new Set([3, 4]);
const PERSONALIZED_FRAME_ID = 3;
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_DIMENSION = 12_000;
const isCircleFrame = (id = activeFrameId) => CIRCLE_FRAME_IDS.has(Number(id));
const hasReunionBanner = (id = activeFrameId) => Number(id) === PERSONALIZED_FRAME_ID;
const bannerNameInput = document.getElementById("frame3Name");
const bannerControls = document.getElementById("frame3BannerControls");

let img = null;
let baseScale = 1;
let userScale = 1;
let offsetX = 0;
let offsetY = 0;
let dragging = false;
let startX, startY;
let activePointerId = null;
let imageObjectUrl = null;

// Frame images are loaded on demand so the browser only decodes frames people select.
const FRAME_SOURCES = {
  1: "assets/frames/frame-1.webp",
  2: "assets/frames/frame-2.webp",
  3: "assets/frames/frame-3.webp",
  4: "assets/frames/frame-4.webp"
};
const frameCache = new Map();
let frame = new Image();
let activeFrameId = 1;
let frameRequestId = 0;
frameCache.set(1, frame);
frame.decoding = "async";
frame.onload = draw;
frame.onerror = () => {
  status.textContent = "The selected frame could not be loaded. Check the optimized frame files and reload.";
};
frame.src = FRAME_SOURCES[1];

function setFrame(id) {
  id = Number(id);
  if (!FRAME_SOURCES[id]) return;
  const requestId = ++frameRequestId;
  const nextFrame = frameCache.get(id) || new Image();
  nextFrame.decoding = "async";
  frameCache.set(id, nextFrame);
  for (const [cachedId, cachedFrame] of frameCache) {
    if (cachedId !== id && cachedId !== activeFrameId && cachedFrame !== frame) {
      cachedFrame.src = "";
      frameCache.delete(cachedId);
    }
  }

  const select = () => {
    if (requestId !== frameRequestId) return;
    frame = nextFrame;
    if (activeFrameId !== id) {
      const previousFrame = frameCache.get(activeFrameId);
      if (previousFrame && previousFrame !== nextFrame) {
        previousFrame.onload = null;
        previousFrame.onerror = null;
        previousFrame.src = "";
      }
      frameCache.delete(activeFrameId);
    }
    activeFrameId = id;
    if (img) {
      baseScale = calculateCoverScale(img);
      clampPhotoOffset();
    }
    document.getElementById("cropMode").textContent = isCircleFrame(id) ? "Circle crop" : "Square crop";
    document.querySelector(".canvas-wrapper").classList.toggle("round-frame", isCircleFrame(id));
    bannerControls.hidden = !hasReunionBanner(id);
    document.querySelectorAll(".frame-choice").forEach(button => {
      const isActive = Number(button.dataset.frame) === id;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
    status.textContent = "";
    draw();
  };

  if (nextFrame.src && nextFrame.complete && nextFrame.naturalWidth) {
    select();
    return;
  }
  if (nextFrame.src && nextFrame.complete && !nextFrame.naturalWidth) {
    frameCache.delete(id);
    status.textContent = `Frame ${id} failed to load. Check that ${FRAME_SOURCES[id]} is in the project folder.`;
    return;
  }

  status.textContent = `Loading Frame ${id}…`;
  nextFrame.onload = select;
  nextFrame.onerror = () => {
    if (requestId === frameRequestId) status.textContent = `Frame ${id} failed to load. Check that ${FRAME_SOURCES[id]} is in the project folder.`;
    frameCache.delete(id);
  };
  if (!nextFrame.src) nextFrame.src = FRAME_SOURCES[id];
}

document.querySelectorAll(".frame-choice").forEach(button => {
  button.addEventListener("click", () => setFrame(button.dataset.frame));
});
bannerNameInput.addEventListener("input", draw);

// Mobile detection
const isMobile = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (isMobile) zoomInput.step = 0.02;

// Draw square photo placeholder
function drawPlaceholder() {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  if (isCircleFrame()) {
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, SIZE * CIRCLE_CROP_RADIUS, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.fillStyle = "#f7f5f2";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = "#e6ded7";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  if (isCircleFrame()) {
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, SIZE * CIRCLE_CROP_RADIUS - 12, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeRect(22, 22, SIZE - 44, SIZE - 44);
  }
  ctx.setLineDash([]);

  const cx = CENTER;
  const cy = CENTER - 18;
  ctx.strokeStyle = "#e87538";
  ctx.fillStyle = "#fff0e7";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(cx - 62, cy - 42, 124, 88, 16);
    ctx.fill();
    ctx.stroke();
  } else ctx.strokeRect(cx - 62, cy - 42, 124, 88);
  ctx.beginPath();
  ctx.arc(cx, cy + 2, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy - 44);
  ctx.lineTo(cx - 14, cy - 58);
  ctx.lineTo(cx + 12, cy - 58);
  ctx.lineTo(cx + 26, cy - 44);
  ctx.stroke();
  ctx.fillStyle = "#292522";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Your photo goes here", CENTER, CENTER + 112);
  ctx.fillStyle = "#7c8980";
  ctx.font = "400 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Upload an image to get started", CENTER, CENTER + 148);
  ctx.restore();
}

// Cover-scale (Convocation-style)
function calculateCoverScale(image) {
  const cropSize = SIZE * (isCircleFrame() ? CIRCLE_CROP_RADIUS * 2 : 1);
  return Math.max(cropSize / image.width, cropSize / image.height);
}

function drawFrameImage(context, targetFrame, outputSize) {
  const sourceSize = Math.min(targetFrame.naturalWidth, targetFrame.naturalHeight);
  const sourceX = (targetFrame.naturalWidth - sourceSize) / 2;
  const sourceY = (targetFrame.naturalHeight - sourceSize) / 2;
  context.drawImage(targetFrame, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outputSize, outputSize);
}

function drawReunionBanner(context, outputSize) {
  const s = outputSize;
  const width = s * 0.64;
  const height = s * 0.205;
  const left = (s - width) / 2;
  const top = s * 0.548;
  const radius = s * 0.018;
  const maxTextWidth = width - s * 0.045;
  const name = bannerNameInput.value.trim() || "YOUR NAME";

  context.save();
  context.shadowColor = "rgba(12, 14, 20, .28)";
  context.shadowBlur = s * 0.012;
  context.shadowOffsetY = s * 0.004;
  context.beginPath();
  if (typeof context.roundRect === "function") context.roundRect(left, top, width, height, radius);
  else context.rect(left, top, width, height);
  context.fillStyle = "#171b24";
  context.fill();
  context.shadowColor = "transparent";
  context.lineWidth = Math.max(2, s * 0.002);
  context.strokeStyle = "#ef6a24";
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#ff9b50";
  context.font = `800 ${s * 0.012}px Manrope, sans-serif`;
  context.fillText("I'M JOINING", s / 2, s * 0.574, maxTextWidth);

  let nameSize = s * 0.036;
  context.font = `800 ${nameSize}px Manrope, sans-serif`;
  while (context.measureText(name).width > maxTextWidth && nameSize > s * 0.018) {
    nameSize -= s * 0.001;
    context.font = `800 ${nameSize}px Manrope, sans-serif`;
  }
  context.fillStyle = name === "YOUR NAME" ? "#e7e9ee" : "#ffffff";
  context.fillText(name, s / 2, s * 0.613, maxTextWidth);

  context.fillStyle = "#ff8b32";
  context.font = `800 ${s * 0.018}px Manrope, sans-serif`;
  context.fillText("JOIN ME THERE!", s / 2, s * 0.652, maxTextWidth);

  context.fillStyle = "#ffffff";
  context.font = `700 ${s * 0.011}px Manrope, sans-serif`;
  context.fillText("GRAND ALUMNI REUNION 2027 · 30 JANUARY", s / 2, s * 0.689, maxTextWidth);
  context.fillStyle = "rgba(255,255,255,.78)";
  context.font = `500 ${s * 0.009}px DM Sans, sans-serif`;
  context.fillText("CHEF'S TABLE COURTSIDE · MADANI AVENUE", s / 2, s * 0.72, maxTextWidth);
  context.restore();
}

function clampPhotoOffset() {
  if (!img) return;
  const scale = baseScale * userScale;
  const cropSize = SIZE * (isCircleFrame() ? CIRCLE_CROP_RADIUS * 2 : 1);
  const maxX = Math.max(0, (img.width * scale - cropSize) / 2);
  const maxY = Math.max(0, (img.height * scale - cropSize) / 2);
  offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
  offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
}

// Draw canvas
function draw() {
  if (!img) {
    drawPlaceholder();
    if (frame.complete && frame.naturalWidth) drawFrameImage(ctx, frame, SIZE);
    if (hasReunionBanner()) drawReunionBanner(ctx, SIZE);
    return;
  }

  ctx.clearRect(0, 0, SIZE, SIZE);
  const circleFrame = isCircleFrame();
  const bannerFrame = hasReunionBanner();

  const scale = baseScale * userScale;
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  ctx.save();
  ctx.beginPath();
  if (circleFrame) {
    ctx.arc(CENTER, CENTER, SIZE * CIRCLE_CROP_RADIUS, 0, Math.PI * 2);
  } else {
    ctx.rect(0, 0, SIZE, SIZE);
  }
  ctx.clip();

  ctx.drawImage(
    img,
    CENTER + offsetX - drawW / 2,
    CENTER + offsetY - drawH / 2,
    drawW,
    drawH
  );

  ctx.restore();

  if (frame.complete && frame.naturalWidth) drawFrameImage(ctx, frame, SIZE);
  if (bannerFrame) drawReunionBanner(ctx, SIZE);
}

// Smart face centering
async function smartCenterFace(image) {
  if (!("FaceDetector" in window)) return;

  try {
    const detector = new FaceDetector({ fastMode: true });
    const faces = await detector.detect(image);
    if (!faces.length) return;

    const face = faces[0].boundingBox;
    const faceCenterX = face.x + face.width / 2;
    const faceCenterY = face.y + face.height / 2;

    offsetX = -(faceCenterX - image.width / 2) * baseScale;
    offsetY = -(faceCenterY - image.height / 2) * baseScale;
    clampPhotoOffset();
  } catch {}
}

// Upload
upload.addEventListener("change", e => {
  const selectedFile = e.target.files?.[0];
  if (!selectedFile) return;
  status.textContent = "";
  if (!selectedFile.type.startsWith("image/")) {
    status.textContent = "Choose an image file to continue.";
    upload.value = "";
    return;
  }
  if (selectedFile.size > 20 * 1024 * 1024) {
    status.textContent = "That image is over 20 MB. Choose a smaller file.";
    upload.value = "";
    return;
  }

  const nextImage = new Image();
  const nextUrl = URL.createObjectURL(selectedFile);
  document.getElementById("uploadLabel").textContent = selectedFile.name;
  nextImage.onload = async () => {
    if (nextImage.width > MAX_IMAGE_DIMENSION || nextImage.height > MAX_IMAGE_DIMENSION || nextImage.width * nextImage.height > MAX_IMAGE_PIXELS) {
      URL.revokeObjectURL(nextUrl);
      status.textContent = "That image is too large to safely process. Choose an image under 12,000 px and 40 megapixels.";
      document.getElementById("uploadLabel").textContent = "Choose your photo";
      upload.value = "";
      return;
    }
    if (imageObjectUrl) URL.revokeObjectURL(imageObjectUrl);
    imageObjectUrl = nextUrl;
    img = nextImage;
    baseScale = calculateCoverScale(img);
    userScale = 1;
    zoomInput.value = 1;
    offsetX = 0;
    offsetY = 0;
    await smartCenterFace(img);
    draw();
  };
  nextImage.onerror = () => {
    URL.revokeObjectURL(nextUrl);
    status.textContent = "This image could not be opened. Try another JPG or PNG.";
    document.getElementById("uploadLabel").textContent = "Choose your photo";
    upload.value = "";
  };
  nextImage.src = nextUrl;
});

// Zoom
zoomInput.addEventListener("input", () => {
  userScale = parseFloat(zoomInput.value);
  clampPhotoOffset();
  document.getElementById("zoomValue").textContent = `${Math.round(userScale * 100)}%`;
  draw();
});

// Pointer drag works for mouse, pen, and touch.
canvas.addEventListener("pointerdown", e => {
  if (!img || e.button !== 0) return;
  dragging = true;
  activePointerId = e.pointerId;
  startX = e.clientX;
  startY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});

canvas.addEventListener("pointerup", e => {
  if (activePointerId !== e.pointerId) return;
  dragging = false;
  activePointerId = null;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
});

canvas.addEventListener("pointercancel", () => {
  dragging = false;
  activePointerId = null;
});

canvas.addEventListener("pointermove", e => {
  if (!dragging || !img || activePointerId !== e.pointerId) return;
  const bounds = canvas.getBoundingClientRect();
  offsetX += (e.clientX - startX) * (SIZE / bounds.width);
  offsetY += (e.clientY - startY) * (SIZE / bounds.height);
  clampPhotoOffset();
  startX = e.clientX;
  startY = e.clientY;
  draw();
});

// Export (HD / Ultra HD)
download.addEventListener("click", async () => {
  if (!img) {
    status.textContent = "Upload a photo before downloading.";
    return;
  }
  if (!frame.complete || !frame.naturalWidth) {
    status.textContent = "The photo frame is still loading. Try again in a moment.";
    return;
  }

  const originalLabel = download.querySelector("span").textContent;
  download.disabled = true;
  download.querySelector("span").textContent = "Preparing PNG…";
  status.textContent = "";
  try {
    const qualityInput = document.querySelector('input[name="quality"]:checked');
    const size = Number(qualityInput?.value || 1200);
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Your browser could not create the export canvas.");

    const scale = baseScale * userScale * (size / SIZE);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const circleFrame = isCircleFrame();
    const bannerFrame = hasReunionBanner();
    const cropSize = size * (circleFrame ? CIRCLE_CROP_RADIUS * 2 : 1);
    octx.save();
    octx.beginPath();
    if (circleFrame) {
      octx.arc(size / 2, size / 2, cropSize / 2, 0, Math.PI * 2);
    } else {
      octx.rect(0, 0, size, size);
    }
    octx.clip();
    octx.drawImage(
      img,
      size / 2 + offsetX * (size / SIZE) - drawW / 2,
      size / 2 + offsetY * (size / SIZE) - drawH / 2,
      drawW,
      drawH
    );
    octx.restore();
    drawFrameImage(octx, frame, size);
    if (bannerFrame) drawReunionBanner(octx, size);

    const blob = await new Promise((resolve, reject) => {
      out.toBlob(result => result ? resolve(result) : reject(new Error("PNG encoding failed. Try HD quality.")), "image/png");
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `UIU Alumni Grand Reunion 2027 - Frame ${activeFrameId} - ${size}px.png`;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    status.textContent = `Your Frame ${activeFrameId} ${size}px square PNG is ready.`;
  } catch (err) {
    console.error("Download error:", err);
    status.textContent = err?.message || "Could not create the PNG. Try a smaller photo or HD quality.";
  } finally {
    download.disabled = false;
    download.querySelector("span").textContent = originalLabel;
  }
});

// Initial draw
draw();
if (document.fonts) document.fonts.ready.then(draw);

window.addEventListener("pagehide", () => {
  if (imageObjectUrl) URL.revokeObjectURL(imageObjectUrl);
}, { once: true });
