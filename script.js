const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const upload = document.getElementById("upload");
const zoomInput = document.getElementById("zoom");
const download = document.getElementById("download");
const status = document.getElementById("status");

let SIZE = canvas.width;
let HEIGHT = canvas.height;
// Both circular frames use a full half-canvas radius for their photo crop.
const CIRCLE_CROP_RADII = new Map([[3, 0.45], [4, 0.45]]);
const CIRCLE_FRAME_IDS = new Set([3, 4]);
const isPortraitFrame = (id = activeFrameId) => Number(id) === 5;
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
  4: "assets/frames/frame-4.webp",
  5: "assets/frames/frame-5.webp"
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
    const canvasHeight = isPortraitFrame(id) ? 1500 : 1200;
    if (canvas.width !== 1200 || canvas.height !== canvasHeight) {
      canvas.width = 1200;
      canvas.height = canvasHeight;
      SIZE = canvas.width;
      HEIGHT = canvas.height;
    }
    if (img) {
      baseScale = calculateCoverScale(img);
      clampPhotoOffset();
    }
    document.getElementById("cropMode").textContent = isCircleFrame(id) ? "Circle crop" : isPortraitFrame(id) ? "Portrait photo" : "Square crop";
    document.getElementById("aspectRatio").textContent = isPortraitFrame(id) ? "4 : 5" : "1 : 1";
    canvas.setAttribute("aria-label", isPortraitFrame(id) ? "Portrait photo frame preview" : "Square photo frame preview");
    document.querySelector(".canvas-wrapper").classList.toggle("round-frame", isCircleFrame(id));
    document.querySelector(".canvas-wrapper").classList.toggle("portrait-frame", isPortraitFrame(id));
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

function getPhotoBox(width = SIZE, height = HEIGHT, id = activeFrameId) {
  if (isPortraitFrame(id)) {
    return { x: width * 0.22, y: height * 0.13, width: width * 0.54, height: height * 0.42 };
  }
  if (isCircleFrame(id)) {
    const diameter = width * getCircleCropRadius(id) * 2;
    return { x: (width - diameter) / 2, y: (height - diameter) / 2, width: diameter, height: diameter };
  }
  return { x: 0, y: 0, width, height };
}

function clipToPhotoBox(context, width, height, id = activeFrameId) {
  context.beginPath();
  if (isCircleFrame(id)) {
    context.arc(width / 2, height / 2, width * getCircleCropRadius(id), 0, Math.PI * 2);
  } else {
    const box = getPhotoBox(width, height, id);
    context.rect(box.x, box.y, box.width, box.height);
  }
  context.clip();
}

// Draw the initial photo placeholder inside the selected frame's photo area.
function drawPlaceholder() {
  ctx.clearRect(0, 0, SIZE, HEIGHT);
  const box = getPhotoBox();
  ctx.save();
  clipToPhotoBox(ctx, SIZE, HEIGHT);
  ctx.fillStyle = isPortraitFrame() ? "#f8f0e7" : "#f7f5f2";
  ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.strokeStyle = "#e6ded7";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  if (isCircleFrame()) ctx.stroke();
  else ctx.strokeRect(box.x + 12, box.y + 12, box.width - 24, box.height - 24);
  ctx.setLineDash([]);

  const cx = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const cy = centerY - 18;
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
  ctx.fillText("Your photo goes here", cx, centerY + 112);
  ctx.fillStyle = "#7c8980";
  ctx.font = "400 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Upload an image to get started", cx, centerY + 148);
  ctx.restore();
}

// Cover-scale (Convocation-style)
function calculateCoverScale(image) {
  const box = getPhotoBox();
  return Math.max(box.width / image.width, box.height / image.height);
}

function drawFrameImage(context, targetFrame, outputWidth, outputHeight = outputWidth) {
  if (isPortraitFrame()) {
    context.drawImage(targetFrame, 0, 0, outputWidth, outputHeight);
    return;
  }
  const sourceSize = Math.min(targetFrame.naturalWidth, targetFrame.naturalHeight);
  const sourceX = (targetFrame.naturalWidth - sourceSize) / 2;
  const sourceY = (targetFrame.naturalHeight - sourceSize) / 2;
  context.drawImage(targetFrame, sourceX, sourceY, sourceSize, sourceSize, 0, 0, outputWidth, outputHeight);
}

function clampPhotoOffset() {
  if (!img) return;
  const scale = baseScale * userScale;
  const box = getPhotoBox();
  const maxX = Math.max(0, (img.width * scale - box.width) / 2);
  const maxY = Math.max(0, (img.height * scale - box.height) / 2);
  offsetX = Math.max(-maxX, Math.min(maxX, offsetX));
  offsetY = Math.max(-maxY, Math.min(maxY, offsetY));
}

// Draw canvas
function draw() {
  if (!img) {
    drawPlaceholder();
    if (frame.complete && frame.naturalWidth) drawFrameImage(ctx, frame, SIZE, HEIGHT);
    return;
  }

  ctx.clearRect(0, 0, SIZE, HEIGHT);
  const photoBox = getPhotoBox();

  const scale = baseScale * userScale;
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  ctx.save();
  clipToPhotoBox(ctx, SIZE, HEIGHT);

  ctx.drawImage(
    img,
    photoBox.x + photoBox.width / 2 + offsetX - drawW / 2,
    photoBox.y + photoBox.height / 2 + offsetY - drawH / 2,
    drawW,
    drawH
  );

  ctx.restore();

  if (frame.complete && frame.naturalWidth) drawFrameImage(ctx, frame, SIZE, HEIGHT);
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
  offsetY += (e.clientY - startY) * (HEIGHT / bounds.height);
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
    const outputHeight = isPortraitFrame() ? 5120 : size;
    const out = document.createElement("canvas");
    out.width = size;
    out.height = outputHeight;
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Your browser could not create the export canvas.");

    const outputScale = size / SIZE;
    const scale = baseScale * userScale * outputScale;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const outputBox = getPhotoBox(size, outputHeight);
    if (format === "jpg") {
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, size, outputHeight);
    }
    octx.save();
    clipToPhotoBox(octx, size, outputHeight);
    octx.drawImage(
      img,
      outputBox.x + outputBox.width / 2 + offsetX * outputScale - drawW / 2,
      outputBox.y + outputBox.height / 2 + offsetY * outputScale - drawH / 2,
      drawW,
      drawH
    );
    octx.restore();
    drawFrameImage(octx, frame, size, outputHeight);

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
    status.textContent = isPortraitFrame()
      ? `Your Frame ${activeFrameId} ${size} × ${outputHeight}px ${format.toUpperCase()} is ready.`
      : `Your Frame ${activeFrameId} ${size}px square ${format.toUpperCase()} is ready.`;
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
