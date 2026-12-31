const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const upload = document.getElementById("upload");
const zoomInput = document.getElementById("zoom");
const download = document.getElementById("download");
const status = document.getElementById("status");

const SIZE = canvas.width;
const CENTER = SIZE / 2;
// Both circular frames use a full half-canvas radius for their photo crop.
const CIRCLE_CROP_RADII = new Map([[3, 0.45], [4, 0.45]]);
const CIRCLE_FRAME_IDS = new Set([3, 4]);
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_DIMENSION = 12_000;
const isCircleFrame = (id = activeFrameId) => CIRCLE_FRAME_IDS.has(Number(id));
const getCircleCropRadius = (id = activeFrameId) => CIRCLE_CROP_RADII.get(Number(id)) || 0.42;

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

// Mobile detection
const isMobile = "ontouchstart" in window || navigator.maxTouchPoints > 0;
if (isMobile) zoomInput.step = 0.02;

// Draw square photo placeholder
function drawPlaceholder() {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  if (isCircleFrame()) {
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, SIZE * getCircleCropRadius(), 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.fillStyle = "#f7f5f2";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = "#e6ded7";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  if (isCircleFrame()) {
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, SIZE * getCircleCropRadius() - 12, 0, Math.PI * 2);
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
  const cropSize = SIZE * (isCircleFrame() ? getCircleCropRadius() * 2 : 1);
  return Math.max(cropSize / image.width, cropSize / image.height);
}

function drawFrameImage(context, targetFrame, outputSize) {
  const sourceSize = Math.min(targetFrame.naturalWidth, targetFrame.naturalHeight);
  const sourceX = (targetFrame.naturalWidth - sourceSize) / 2;
  const sourceY = (targetFrame.naturalHeight - sourceSize) / 2;
  context.drawImage(targetFrame, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outputSize, outputSize);
}

function clampPhotoOffset() {
  if (!img) return;
  const scale = baseScale * userScale;
  const cropSize = SIZE * (isCircleFrame() ? getCircleCropRadius() * 2 : 1);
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
    return;
  }

  ctx.clearRect(0, 0, SIZE, SIZE);
  const circleFrame = isCircleFrame();

  const scale = baseScale * userScale;
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  ctx.save();
  ctx.beginPath();
  if (circleFrame) {
    ctx.arc(CENTER, CENTER, SIZE * getCircleCropRadius(), 0, Math.PI * 2);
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
}

// Smart face centering
async function smartCenterFace(image) {
  if (!("FaceDetector" in window)) return;

  try {
    const detector = new FaceDetector({ fastMode: true });
    const faces = await detector.detect(image);
    if (!faces.length || img !== image) return;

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
    draw();
    await smartCenterFace(img);
    if (img === nextImage) draw();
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
  const format = document.querySelector('input[name="format"]:checked')?.value === "jpg" ? "jpg" : "png";
  const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
  download.disabled = true;
  download.querySelector("span").textContent = `Preparing ${format.toUpperCase()}…`;
  status.textContent = "";
  try {
    const size = 4096;
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Your browser could not create the export canvas.");

    const scale = baseScale * userScale * (size / SIZE);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const circleFrame = isCircleFrame();
    const cropSize = size * (circleFrame ? getCircleCropRadius() * 2 : 1);
    if (format === "jpg") {
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, size, size);
    }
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

    const blob = await new Promise((resolve, reject) => {
      out.toBlob(result => result ? resolve(result) : reject(new Error(`${format.toUpperCase()} encoding failed. Please try again.`)), mimeType, format === "jpg" ? 0.96 : undefined);
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `UIU Alumni Grand Reunion 2027.${format}`;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    status.textContent = `Your Frame ${activeFrameId} ${size}px square ${format.toUpperCase()} is ready.`;
  } catch (err) {
    console.error("Download error:", err);
    status.textContent = err?.message || `Could not create the ${format.toUpperCase()}. Try a smaller photo.`;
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
