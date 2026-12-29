import { cropFor, type Region } from "@/lib/game-preview";

/** Browser-only fallback for games whose canvas cannot be read: captures the shared tab and crops it to the stage. */
export type CaptureFailure = "unsupported" | "denied";

async function open(audio: boolean): Promise<MediaStream | CaptureFailure> {
  const media = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
  if (!media || typeof media.getDisplayMedia !== "function") return "unsupported";
  try { return await media.getDisplayMedia({ video: true, audio, preferCurrentTab: true } as DisplayMediaStreamOptions); } catch { return "denied"; }
}
async function player(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.srcObject = stream;
  await video.play();
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  return video;
}
function painter(video: HTMLVideoElement, stream: MediaStream, region: () => Region) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const surface = (stream.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined)?.displaySurface;
  const paint = () => {
    const crop = cropFor(region(), { width: window.innerWidth, height: window.innerHeight }, { width: video.videoWidth, height: video.videoHeight }, surface);
    if (canvas.width !== crop.width) canvas.width = crop.width;
    if (canvas.height !== crop.height) canvas.height = crop.height;
    context?.drawImage(video, crop.left, crop.top, crop.width, crop.height, 0, 0, crop.width, crop.height);
  };
  return { canvas, paint };
}
const stop = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop());

export async function snapshotDisplay(region: () => Region): Promise<Blob | CaptureFailure> {
  const stream = await open(false);
  if (typeof stream === "string") return stream;
  try {
    const video = await player(stream);
    const { canvas, paint } = painter(video, stream, region);
    paint();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    return blob ?? "denied";
  } catch { return "denied"; } finally { stop(stream); }
}

export async function recordDisplay(region: () => Region, onDone: (clip: Blob | null) => void): Promise<{ stop: () => void } | CaptureFailure> {
  if (typeof MediaRecorder === "undefined") return "unsupported";
  const stream = await open(true);
  if (typeof stream === "string") return stream;
  try {
    const video = await player(stream);
    const { canvas, paint } = painter(video, stream, region);
    let frame = 0;
    const loop = () => { paint(); frame = requestAnimationFrame(loop); };
    loop();
    const output = canvas.captureStream(30);
    stream.getAudioTracks().forEach(track => output.addTrack(track));
    const recorder = new MediaRecorder(output);
    const parts: Blob[] = [];
    recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
    recorder.onstop = () => { cancelAnimationFrame(frame); stop(stream); onDone(parts.length ? new Blob(parts, { type: recorder.mimeType || "video/webm" }) : null); };
    const end = () => { if (recorder.state !== "inactive") recorder.stop(); };
    stream.getVideoTracks()[0]?.addEventListener("ended", end);
    recorder.start(1000);
    return { stop: end };
  } catch { stop(stream); return "denied"; }
}
