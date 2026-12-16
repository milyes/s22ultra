// Web Audio + MediaRecorder + IndexedDB Blob persistence & HTMLAudioElement playback engine

const DB_NAME = 'audio_sync_hub_blobs';
const STORE_NAME = 'audio_blobs';

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(id: number, blob: Blob): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable in private browsing; ignore gracefully
  }
}

export async function getAudioBlob(id: number): Promise<Blob | null> {
  try {
    const db = await openBlobDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteAudioBlob(id: number): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export interface AudioInputDeviceInfo {
  deviceId: string;
  label: string;
}

export interface BrowserMicOptions {
  deviceId?: string;
  gain?: number;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
}

export interface LiveRecorderSession {
  stop: () => Promise<{ blob: Blob | null; mimeType: string }>;
  pause: () => void;
  resume: () => void;
  getAmplitude: () => number;
  setGain: (gain: number) => void;
  isRealHardware: boolean;
}

export interface MicMonitorSession {
  getAmplitude: () => number;
  setGain: (gain: number) => void;
  stop: () => void;
  isRealHardware: boolean;
}

export async function listAudioInputDevices(
  requestPermission = false
): Promise<AudioInputDeviceInfo[]> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== 'function'
  ) {
    return [];
  }

  try {
    let devices = await navigator.mediaDevices.enumerateDevices();
    const hasLabels = devices.some(
      (d) => d.kind === 'audioinput' && d.label && d.label.trim().length > 0
    );
    if (requestPermission && !hasLabels && navigator.mediaDevices.getUserMedia) {
      const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tempStream.getTracks().forEach((t) => t.stop());
      devices = await navigator.mediaDevices.enumerateDevices();
    }
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

function buildAudioConstraints(options?: BrowserMicOptions): MediaTrackConstraints {
  const constraints: MediaTrackConstraints = {
    echoCancellation: options?.echoCancellation ?? true,
    noiseSuppression: options?.noiseSuppression ?? true,
    autoGainControl: options?.autoGainControl ?? false,
  };
  if (options?.deviceId && options.deviceId !== 'default') {
    constraints.deviceId = { exact: options.deviceId };
  }
  return constraints;
}

export async function startMicMonitorSession(
  options?: BrowserMicOptions
): Promise<MicMonitorSession> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  ) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: buildAudioConstraints(options),
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const gainNode = audioCtx.createGain();
      gainNode.gain.value = options?.gain ?? 1.0;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(gainNode);
      gainNode.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      return {
        isRealHardware: true,
        getAmplitude: () => {
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          return Math.min(100, Math.max(2, Math.round(rms * 350)));
        },
        setGain: (g: number) => {
          gainNode.gain.value = Math.min(3.0, Math.max(0.2, g));
        },
        stop: () => {
          stream.getTracks().forEach((t) => t.stop());
          audioCtx.close().catch(() => {});
        },
      };
    } catch {
      // Fallback simulated meter if browser mic permission is denied
    }
  }

  return {
    isRealHardware: false,
    getAmplitude: () => Math.floor(14 + Math.random() * 54),
    setGain: () => {},
    stop: () => {},
  };
}

export async function startBrowserAudioRecording(
  options?: BrowserMicOptions
): Promise<LiveRecorderSession> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  ) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: buildAudioConstraints(options),
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const gainNode = audioCtx.createGain();
      gainNode.gain.value = options?.gain ?? 1.0;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const destination = audioCtx.createMediaStreamDestination();

      source.connect(gainNode);
      gainNode.connect(analyser);
      gainNode.connect(destination);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const mimeType =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

      const recorder = mimeType
        ? new MediaRecorder(destination.stream, { mimeType })
        : new MediaRecorder(destination.stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };
      recorder.start(250);

      return {
        isRealHardware: true,
        getAmplitude: () => {
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          return Math.min(100, Math.max(4, Math.round(rms * 350)));
        },
        setGain: (g: number) => {
          gainNode.gain.value = Math.min(3.0, Math.max(0.2, g));
        },
        pause: () => {
          if (recorder.state === 'recording') {
            recorder.pause();
          }
        },
        resume: () => {
          if (recorder.state === 'paused') {
            recorder.resume();
          }
        },
        stop: () =>
          new Promise((resolve) => {
            recorder.onstop = () => {
              stream.getTracks().forEach((t) => t.stop());
              audioCtx.close().catch(() => {});
              const finalType = recorder.mimeType || mimeType || 'audio/webm';
              const blob = chunks.length > 0 ? new Blob(chunks, { type: finalType }) : null;
              resolve({ blob, mimeType: finalType });
            };
            if (recorder.state !== 'inactive') {
              recorder.stop();
            } else {
              stream.getTracks().forEach((t) => t.stop());
              audioCtx.close().catch(() => {});
              resolve({ blob: null, mimeType: 'audio/webm' });
            }
          }),
      };
    } catch {
      // Fall through to simulated amplitude session if mic permission denied/unavailable
    }
  }

  let paused = false;
  return {
    isRealHardware: false,
    getAmplitude: () => {
      if (paused) return 5;
      return Math.floor(20 + Math.random() * 68);
    },
    setGain: () => {},
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
    },
    stop: async () => ({ blob: null, mimeType: 'audio/wav' }),
  };
}
