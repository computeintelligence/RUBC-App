import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabaseData } from "@/api/supabaseClient";

export const MAX_RECORDING_SECONDS = 600;

// Records a voice note in the browser, stores it privately and saves the Note.
export function useVoiceRecorder({ onSaved, title = "Voice note" } = {}) {
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const secRef = useRef(0);
  const savedRef = useRef(onSaved);
  savedRef.current = onSaved;

  const [recording, setRecording] = useState(false);
  const [sec, setSec] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(
    () => () => {
      clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  async function save() {
    const type = recorderRef.current?.mimeType || "audio/webm";
    const blob = new Blob(chunksRef.current, { type });
    if (blob.size < 900) {
      toast("That recording was too short — try again.");
      return;
    }
    setSaving(true);
    try {
      const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type });
      const { file_uri } = await supabaseData.integrations.Core.UploadPrivateFile({ file });
      const created = await supabaseData.entities.Note.create({
        title,
        type: "voice",
        audio_uri: file_uri,
        duration_s: secRef.current || 1,
      });
      toast("Voice note saved");
      savedRef.current?.(created);
    } catch {
      toast("Couldn’t save that recording. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function stop() {
    clearInterval(timerRef.current);
    setRecording(false);
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast("Recording isn’t supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = save;
      recorder.start();
      recorderRef.current = recorder;
      secRef.current = 0;
      setSec(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        secRef.current += 1;
        setSec(secRef.current);
        // Hard stop at the 10 minute limit; whatever was recorded is saved.
        if (secRef.current >= MAX_RECORDING_SECONDS) {
          toast("Voice notes are limited to 10 minutes — saving your recording.");
          stop();
        }
      }, 1000);
    } catch {
      toast("Microphone permission denied", {
        description: "Allow microphone access in your browser to record a voice note.",
      });
    }
  };

  return { recording, sec, saving, start, stop, toggle: () => (recording ? stop() : start()) };
}